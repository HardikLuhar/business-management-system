"use client";

import { useEffect, useState, use, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  PenLine,
  Receipt,
  Trash2,
  Shield,
  LogIn,
  LogOut,
  Loader2,
  Plus,
  X,
  Home,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/components/AuthContext";
import { useBusiness } from "@/components/BusinessContext";
import { useConfirm, StatusBadge } from "@/components/ui";

interface SecurityDepositRow {
  id: number;
  depositAmount: number;
  receivedDate: string;
  paymentMethod: string;
  referenceNumber: string;
  deductionAmount: number;
  deductionReason: string;
  refundedAmount: number;
  refundDate: string;
  refundMethod: string;
  refundRef: string;
  status: string;
}

interface FHEventDetail {
  id: number;
  eventNumber: string;
  status: string;
  checkInDate: string;
  checkInTime: string;
  checkOutDate: string;
  checkOutTime: string;
  guests: number;
  actualGuests: number | null;
  actualCheckInTime: string;
  actualCheckOutTime: string;
  daysCount: number;
  pricePerDay: number;
  rentAmount: number;
  facilities: { name: string; charge: number }[];
  facilitiesAmount: number;
  extraCharges: number;
  extraChargesNote: string;
  damageDeduction: number;
  discountAmount: number;
  taxPercent: number;
  taxAmount: number;
  totalAmount: number;
  advanceAmount: number;
  advanceDate: string;
  advanceMethod: string;
  advanceRef: string;
  notes: string;
  client: { id: number; name: string; contact: string };
  property: { id: number; name: string; address: string };
  farmhouseQuotation: { id: number; quotationNumber: string } | null;
  securityDeposits: SecurityDepositRow[];
  bills: { id: number; billNumber: string; finalAmount: number }[];
}

export default function FarmhouseEventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const { canWrite, canDelete } = useAuth();
  const { forceSetBusinessId } = useBusiness();

  const [event, setEvent] = useState<FHEventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [converting, setConverting] = useState(false);

  // Check-in / check-out form state
  const [actualGuests, setActualGuests] = useState("");
  const [actualCheckInTime, setActualCheckInTime] = useState("");
  const [actualCheckOutTime, setActualCheckOutTime] = useState("");
  const [extraCharges, setExtraCharges] = useState("0");
  const [extraChargesNote, setExtraChargesNote] = useState("");
  const [damageDeduction, setDamageDeduction] = useState("0");

  // Deposit modal
  const [depositModal, setDepositModal] = useState<{ mode: "new" | "settle"; deposit?: SecurityDepositRow } | null>(null);
  const [depAmount, setDepAmount] = useState("");
  const [depMethod, setDepMethod] = useState("Cash");
  const [depRef, setDepRef] = useState("");
  const [deductionAmt, setDeductionAmt] = useState("0");
  const [deductionReason, setDeductionReason] = useState("");
  const [refundAmt, setRefundAmt] = useState("0");
  const [refundMethod, setRefundMethod] = useState("Cash");
  const [refundRef, setRefundRef] = useState("");

  const applyEvent = (ev: FHEventDetail) => {
    setEvent(ev);
    setActualGuests(ev.actualGuests !== null ? String(ev.actualGuests) : String(ev.guests || ""));
    setActualCheckInTime(ev.actualCheckInTime || ev.checkInTime || "");
    setActualCheckOutTime(ev.actualCheckOutTime || ev.checkOutTime || "");
    setExtraCharges(String(ev.extraCharges || 0));
    setExtraChargesNote(ev.extraChargesNote || "");
    setDamageDeduction(String(ev.damageDeduction || 0));
  };

  const reload = useCallback(async () => {
    const res = await fetch(`/api/farmhouse/events/${id}`);
    if (res.ok) {
      const data = await res.json();
      if (data.event) applyEvent(data.event);
    }
  }, [id]);

  useEffect(() => {
    forceSetBusinessId(2);
    let active = true;
    fetch(`/api/farmhouse/events/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.event) applyEvent(data.event);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, forceSetBusinessId]);

  const updateEvent = async (patch: Record<string, unknown>, msg: string) => {
    if (!event) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/farmhouse/events/${event.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      applyEvent(data.event);
      showToast(msg);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event || !depositModal) return;
    setSaving(true);
    try {
      if (depositModal.mode === "new") {
        const res = await fetch("/api/farmhouse/deposits", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            farmhouseEventId: event.id,
            depositAmount: Number(depAmount) || 0,
            paymentMethod: depMethod,
            referenceNumber: depRef,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to record deposit");
        showToast("Security deposit recorded!");
      } else if (depositModal.deposit) {
        const res = await fetch(`/api/farmhouse/deposits/${depositModal.deposit.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            deductionAmount: Number(deductionAmt) || 0,
            deductionReason,
            refundedAmount: Number(refundAmt) || 0,
            refundDate: new Date().toISOString().slice(0, 10),
            refundMethod,
            refundRef,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update deposit");
        showToast("Deposit deduction/refund saved!");
      }
      setDepositModal(null);
      await reload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save deposit", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateBill = async () => {
    if (!event || converting) return;
    setConverting(true);
    router.push(`/farmhouse/bills/new?eventId=${event.id}`);
  };

  const handleDelete = async () => {
    if (!event) return;
    const ok = await confirm({
      title: "Delete farmhouse event",
      message: `Delete ${event.eventNumber}?`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    const res = await fetch(`/api/farmhouse/events/${event.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Event deleted");
      router.push("/farmhouse/events");
    } else {
      showToast("Failed to delete event", "error");
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center text-ink-secondary">
        <Loader2 size={20} className="animate-spin mr-2" /> Loading event...
      </div>
    );
  }
  if (!event) {
    return (
      <div className="p-8 text-center space-y-3">
        <h2 className="text-xl text-ink">Event not found</h2>
        <Link href="/farmhouse/events" className="btn-primary inline-flex">Back to Events</Link>
      </div>
    );
  }

  const totalCollected = event.securityDeposits.reduce((s, d) => s + d.depositAmount, 0);
  const totalDeducted = event.securityDeposits.reduce((s, d) => s + d.deductionAmount, 0);
  const totalRefunded = event.securityDeposits.reduce((s, d) => s + d.refundedAmount, 0);

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <Link href="/farmhouse/events" className="btn-icon"><ArrowLeft size={18} /></Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-semibold text-ink font-mono">{event.eventNumber}</h1>
              <StatusBadge status={event.status} />
            </div>
            <p className="text-xs text-ink-muted flex items-center gap-1.5 mt-0.5">
              <Home size={13} className="text-farmhouse" /> {event.property.name} ·{" "}
              <Link href={`/clients/${event.client.id}`} className="hover:underline text-ink font-medium">{event.client.name}</Link>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {canWrite && (
            <select
              value={event.status}
              disabled={saving}
              onChange={(e) => updateEvent({ status: e.target.value }, `Status updated to ${e.target.value}`)}
              className="form-input w-auto text-sm"
            >
              <option value="Tentative">Tentative</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Checked-in">Checked-in</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          )}
          {event.bills.length > 0 ? (
            <Link href={`/farmhouse/bills/${event.bills[0].id}`} className="btn-primary">
              <Receipt size={15} /> View Bill
            </Link>
          ) : canWrite && event.status !== "Cancelled" ? (
            <button type="button" onClick={handleCreateBill} disabled={converting} className="btn-primary">
              {converting ? <Loader2 size={15} className="animate-spin" /> : <Receipt size={15} />} Create Final Bill
            </button>
          ) : null}
          {canWrite && (
            <Link href={`/farmhouse/events/${event.id}/edit`} className="btn-secondary">
              <PenLine size={15} /> Edit
            </Link>
          )}
          {canDelete && (
            <button type="button" onClick={handleDelete} className="btn-secondary text-danger-fg border-danger-border">
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="card p-5">
          <div className="text-xs text-ink-muted">Booking Total</div>
          <div className="text-xl font-bold text-ink mt-1">₹{event.totalAmount.toLocaleString("en-IN")}</div>
          <div className="text-[11px] text-ink-muted">{event.checkInDate} → {event.checkOutDate}</div>
        </div>
        <div className="card p-5">
          <div className="text-xs text-ink-muted">Advance Paid</div>
          <div className="text-xl font-bold text-success-fg mt-1">₹{event.advanceAmount.toLocaleString("en-IN")}</div>
          <div className="text-[11px] text-ink-muted">{event.advanceMethod}</div>
        </div>
        <div className="card p-5">
          <div className="text-xs text-ink-muted">Est. Balance Due</div>
          <div className="text-xl font-bold text-forest mt-1">
            ₹{Math.max(0, event.totalAmount - event.advanceAmount).toLocaleString("en-IN")}
          </div>
          <div className="text-[11px] text-ink-muted">Excl. security deposit</div>
        </div>
        <div className="card border-[#bddcd7] p-5">
          <div className="text-xs text-farmhouse flex items-center gap-1"><Shield size={12} /> Security Deposit</div>
          <div className="text-xl font-bold text-farmhouse mt-1">₹{totalCollected.toLocaleString("en-IN")}</div>
          <div className="text-[11px] text-ink-muted">
            Ded: ₹{totalDeducted} · Ref: ₹{totalRefunded}
          </div>
        </div>
      </div>

      {/* Check-in & Check-out Panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card space-y-3 p-5">
          <h2 className="text-ink font-semibold flex items-center gap-2">
            <LogIn size={16} className="text-farmhouse" /> Check-in Details
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="form-label text-xs">Actual Guests</label>
              <input type="number" min="0" value={actualGuests} disabled={!canWrite} onChange={(e) => setActualGuests(e.target.value)} className="form-input" />
            </div>
            <div>
              <label className="form-label text-xs">Actual Check-in Time</label>
              <input type="time" value={actualCheckInTime} disabled={!canWrite} onChange={(e) => setActualCheckInTime(e.target.value)} className="form-input" />
            </div>
          </div>
          {canWrite && (
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                updateEvent(
                  {
                    status: event.status === "Confirmed" || event.status === "Tentative" ? "Checked-in" : event.status,
                    actualGuests: actualGuests ? Number(actualGuests) : null,
                    actualCheckInTime,
                  },
                  "Check-in recorded!"
                )
              }
              className="btn-secondary w-full justify-center"
            >
              Record Check-in
            </button>
          )}
        </div>

        <div className="card space-y-3 p-5">
          <h2 className="text-ink font-semibold flex items-center gap-2">
            <LogOut size={16} className="text-info-fg" /> Check-out Details
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="form-label text-xs">Check-out Time</label>
              <input type="time" value={actualCheckOutTime} disabled={!canWrite} onChange={(e) => setActualCheckOutTime(e.target.value)} className="form-input" />
            </div>
            <div>
              <label className="form-label text-xs">Extra Charges (₹)</label>
              <input type="number" min="0" value={extraCharges} disabled={!canWrite} onChange={(e) => setExtraCharges(e.target.value)} className="form-input" />
            </div>
            <div>
              <label className="form-label text-xs">Extra Charges Note</label>
              <input type="text" value={extraChargesNote} disabled={!canWrite} onChange={(e) => setExtraChargesNote(e.target.value)} className="form-input" placeholder="Late checkout, AC, etc." />
            </div>
            <div>
              <label className="form-label text-xs">Damage Deduction (₹)</label>
              <input type="number" min="0" value={damageDeduction} disabled={!canWrite} onChange={(e) => setDamageDeduction(e.target.value)} className="form-input" />
            </div>
          </div>
          {canWrite && (
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                updateEvent(
                  {
                    status: event.status === "Checked-in" ? "Completed" : event.status,
                    actualCheckOutTime,
                    extraCharges: Number(extraCharges) || 0,
                    extraChargesNote,
                    damageDeduction: Number(damageDeduction) || 0,
                  },
                  "Check-out details saved!"
                )
              }
              className="btn-secondary w-full justify-center"
            >
              Record Check-out
            </button>
          )}
        </div>
      </div>

      {/* Separate Refundable Security Deposit Section */}
      <div className="card border-[#bddcd7] space-y-3 p-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-ink font-semibold flex items-center gap-2">
              <Shield size={18} className="text-farmhouse" /> Refundable Security Deposits
            </h2>
            <p className="text-xs text-farmhouse/90">
              Kept strictly separate from rent/income. Record any damage deduction and refund here.
            </p>
          </div>
          {canWrite && (
            <button
              type="button"
              onClick={() => {
                setDepAmount("");
                setDepMethod("Cash");
                setDepRef("");
                setDepositModal({ mode: "new" });
              }}
              className="btn-secondary text-sm"
            >
              <Plus size={14} /> Add Deposit
            </button>
          )}
        </div>

        {event.securityDeposits.length === 0 ? (
          <p className="text-sm text-ink-muted">No security deposit recorded for this booking.</p>
        ) : (
          <div className="space-y-2">
            {event.securityDeposits.map((d) => (
              <div key={d.id} className="rounded-xl bg-sidebar border border-line p-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink">₹{d.depositAmount.toLocaleString("en-IN")}</span>
                    <span className="px-2 py-0.5 rounded-full bg-farmhouse-soft text-farmhouse text-xs">{d.status}</span>
                    <span className="text-xs text-ink-muted">{d.paymentMethod} · {d.receivedDate}</span>
                  </div>
                  <div className="text-xs text-ink-muted">
                    Deduction: ₹{d.deductionAmount.toLocaleString("en-IN")}
                    {d.deductionReason ? ` (${d.deductionReason})` : ""} · Refunded: ₹{d.refundedAmount.toLocaleString("en-IN")}
                  </div>
                </div>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeductionAmt(String(d.deductionAmount || event.damageDeduction || 0));
                      setDeductionReason(d.deductionReason || "");
                      const defaultRefund = Math.max(0, d.depositAmount - (d.deductionAmount || event.damageDeduction || 0));
                      setRefundAmt(String(d.refundedAmount || defaultRefund));
                      setRefundMethod(d.refundMethod || "Cash");
                      setRefundRef(d.refundRef || "");
                      setDepositModal({ mode: "settle", deposit: d });
                    }}
                    className="btn-secondary text-xs"
                  >
                    Record Refund / Deduction
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Deposit Modal */}
      {depositModal && (
        <div className="modal-overlay" onClick={() => setDepositModal(null)}>
          <div className="modal-content max-w-md space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-ink font-semibold">
                {depositModal.mode === "new" ? "Record Security Deposit" : "Settle Security Deposit"}
              </h3>
              <button type="button" onClick={() => setDepositModal(null)} className="btn-icon !p-1"><X size={16} /></button>
            </div>
            <form onSubmit={handleSaveDeposit} className="space-y-3">
              {depositModal.mode === "new" ? (
                <>
                  <div>
                    <label className="form-label text-xs">Deposit Amount (₹) *</label>
                    <input type="number" min="1" required value={depAmount} onChange={(e) => setDepAmount(e.target.value)} className="form-input" />
                  </div>
                  <div>
                    <label className="form-label text-xs">Method</label>
                    <select value={depMethod} onChange={(e) => setDepMethod(e.target.value)} className="form-input">
                      <option value="Cash">Cash</option><option value="UPI">UPI</option><option value="Bank Transfer">Bank Transfer</option><option value="Cheque">Cheque</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label text-xs">Reference</label>
                    <input type="text" value={depRef} onChange={(e) => setDepRef(e.target.value)} className="form-input" />
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xs text-ink-muted">
                    Collected deposit: <strong className="text-ink">₹{depositModal.deposit?.depositAmount.toLocaleString("en-IN")}</strong>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="form-label text-xs">Damage Deduction (₹)</label>
                      <input type="number" min="0" value={deductionAmt} onChange={(e) => setDeductionAmt(e.target.value)} className="form-input" />
                    </div>
                    <div>
                      <label className="form-label text-xs">Refunded Amount (₹)</label>
                      <input type="number" min="0" value={refundAmt} onChange={(e) => setRefundAmt(e.target.value)} className="form-input" />
                    </div>
                  </div>
                  <div>
                    <label className="form-label text-xs">Deduction Reason</label>
                    <input type="text" value={deductionReason} onChange={(e) => setDeductionReason(e.target.value)} className="form-input" placeholder="e.g. Broken glass" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="form-label text-xs">Refund Method</label>
                      <select value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)} className="form-input">
                        <option value="Cash">Cash</option><option value="UPI">UPI</option><option value="Bank Transfer">Bank Transfer</option>
                      </select>
                    </div>
                    <div>
                      <label className="form-label text-xs">Refund Ref</label>
                      <input type="text" value={refundRef} onChange={(e) => setRefundRef(e.target.value)} className="form-input" />
                    </div>
                  </div>
                </>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setDepositModal(null)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
