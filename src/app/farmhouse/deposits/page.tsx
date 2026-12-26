"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Shield } from "lucide-react";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/components/AuthContext";
import { useBusiness } from "@/components/BusinessContext";
import {
  PageHeader,
  StatusBadge,
  Select,
  Input,
  FormField,
  Button,
  Drawer,
  AlertBanner,
  EmptyState,
  Skeleton,
} from "@/components/ui";

interface DepositRow {
  id: number;
  depositAmount: number;
  receivedDate: string;
  paymentMethod: string;
  deductionAmount: number;
  deductionReason: string;
  refundedAmount: number;
  refundDate: string;
  refundMethod: string;
  refundRef: string;
  status: string;
  client: { id: number; name: string; contact: string };
  property: { id: number; name: string };
  farmhouseEvent: { id: number; eventNumber: string; checkInDate: string; checkOutDate: string };
}

interface Summary {
  totalCollected: number;
  totalDeducted: number;
  totalRefunded: number;
  currentlyHeld: number;
}

export default function FarmhouseDepositsPage() {
  const { showToast } = useToast();
  const { canWrite } = useAuth();
  const { forceSetBusinessId } = useBusiness();

  const [deposits, setDeposits] = useState<DepositRow[]>([]);
  const [summary, setSummary] = useState<Summary>({
    totalCollected: 0,
    totalDeducted: 0,
    totalRefunded: 0,
    currentlyHeld: 0,
  });
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState<DepositRow | null>(null);
  const [dedAmt, setDedAmt] = useState("0");
  const [dedReason, setDedReason] = useState("");
  const [refAmt, setRefAmt] = useState("0");
  const [refMethod, setRefMethod] = useState("Cash");
  const [refRef, setRefRef] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (st: string) => {
    const res = await fetch(`/api/farmhouse/deposits${st ? `?status=${encodeURIComponent(st)}` : ""}`);
    if (res.ok) {
      const data = await res.json();
      setDeposits(Array.isArray(data.deposits) ? data.deposits : []);
      if (data.summary) setSummary(data.summary);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    forceSetBusinessId(2);
    let active = true;
    fetch(`/api/farmhouse/deposits${statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : ""}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data) {
          setDeposits(Array.isArray(data.deposits) ? data.deposits : []);
          if (data.summary) setSummary(data.summary);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [forceSetBusinessId, statusFilter]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/farmhouse/deposits/${editing.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deductionAmount: Number(dedAmt) || 0,
          deductionReason: dedReason,
          refundedAmount: Number(refAmt) || 0,
          refundDate: new Date().toISOString().slice(0, 10),
          refundMethod: refMethod,
          refundRef: refRef,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update");
      showToast("Deposit updated");
      setEditing(null);
      await load(statusFilter);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update deposit", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Security Deposits"
        description="Separate refundable deposit ledger for farmhouse bookings."
        actions={
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="!w-auto min-w-[170px] !py-1.5 text-xs"
          >
            <option value="">All Statuses</option>
            <option value="Held">Held</option>
            <option value="Partially Refunded">Partially Refunded</option>
            <option value="Refunded">Refunded</option>
            <option value="Forfeited">Forfeited</option>
          </Select>
        }
      />

      <AlertBanner tone="info">
        Refundable security deposits are tracked separately and are never counted as rent or business income in Reports.
      </AlertBanner>

      {/* Summary Strip */}
      <div className="card overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4">
          <div className="px-5 py-4 border-b border-line lg:border-b-0">
            <div className="text-xs font-medium text-ink-muted">Total Collected</div>
            <div className="text-xl font-semibold text-ink tabular-nums mt-1">
              ₹{summary.totalCollected.toLocaleString("en-IN")}
            </div>
          </div>
          <div className="px-5 py-4 border-l border-b border-line lg:border-b-0">
            <div className="text-xs font-medium text-farmhouse">Currently Held</div>
            <div className="text-xl font-semibold text-farmhouse tabular-nums mt-1">
              ₹{summary.currentlyHeld.toLocaleString("en-IN")}
            </div>
          </div>
          <div className="px-5 py-4 lg:border-l lg:border-line">
            <div className="text-xs font-medium text-ink-muted">Total Deducted</div>
            <div className="text-xl font-semibold text-warning-fg tabular-nums mt-1">
              ₹{summary.totalDeducted.toLocaleString("en-IN")}
            </div>
          </div>
          <div className="px-5 py-4 border-l border-line">
            <div className="text-xs font-medium text-ink-muted">Total Refunded</div>
            <div className="text-xl font-semibold text-success-fg tabular-nums mt-1">
              ₹{summary.totalRefunded.toLocaleString("en-IN")}
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card p-5 space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : deposits.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Shield size={20} />}
            title="No security deposits yet"
            description="Deposits appear here when recorded on confirmed farmhouse bookings."
          />
        </div>
      ) : (
        <div className="card overflow-hidden divide-y divide-line">
          {deposits.map((d) => (
            <div
              key={d.id}
              className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-subtle/35 transition-colors"
            >
              <div className="space-y-1 min-w-[240px]">
                <div className="flex items-center gap-2 flex-wrap">
                  <Link
                    href={`/farmhouse/events/${d.farmhouseEvent.id}`}
                    className="font-mono text-sm font-semibold text-farmhouse hover:underline"
                  >
                    {d.farmhouseEvent.eventNumber}
                  </Link>
                  <StatusBadge status={d.status} />
                  <span className="text-xs text-ink-muted">{d.property.name}</span>
                </div>
                <div className="text-sm font-semibold text-ink">{d.client.name}</div>
                <div className="text-xs text-ink-muted tabular-nums">
                  Collected ₹{d.depositAmount.toLocaleString("en-IN")} ({d.paymentMethod} · {d.receivedDate})
                  {" · "}Deduction: ₹{d.deductionAmount.toLocaleString("en-IN")}
                  {d.deductionReason ? ` (${d.deductionReason})` : ""}
                  {" · "}Refunded: ₹{d.refundedAmount.toLocaleString("en-IN")}
                </div>
              </div>
              {canWrite && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEditing(d);
                    setDedAmt(String(d.deductionAmount || 0));
                    setDedReason(d.deductionReason || "");
                    setRefAmt(
                      String(
                        d.refundedAmount ||
                          Math.max(0, d.depositAmount - (d.deductionAmount || 0))
                      )
                    );
                    setRefMethod(d.refundMethod || "Cash");
                    setRefRef(d.refundRef || "");
                  }}
                >
                  Update / Refund
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      <Drawer
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Settle Deposit — ${editing.farmhouseEvent.eventNumber}` : "Settle Deposit"}
        description={editing ? `${editing.client.name} · ${editing.property.name}` : undefined}
        widthClass="max-w-md"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="settle-deposit-form" variant="primary" size="sm" loading={saving}>
              Save Settlement
            </Button>
          </>
        }
      >
        {editing && (
          <form id="settle-deposit-form" onSubmit={handleSave} className="space-y-4">
            <div className="rounded-lg bg-farmhouse-soft/60 border border-[#bddcd7] px-3.5 py-2.5 text-sm flex justify-between">
              <span className="text-ink-secondary">Deposit Collected</span>
              <span className="font-semibold text-farmhouse tabular-nums">
                ₹{editing.depositAmount.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Deduction (₹)">
                <Input
                  type="number"
                  min="0"
                  className="tabular-nums"
                  value={dedAmt}
                  onChange={(e) => setDedAmt(e.target.value)}
                />
              </FormField>
              <FormField label="Refunded (₹)">
                <Input
                  type="number"
                  min="0"
                  className="tabular-nums"
                  value={refAmt}
                  onChange={(e) => setRefAmt(e.target.value)}
                />
              </FormField>
            </div>
            <FormField label="Deduction Reason">
              <Input
                value={dedReason}
                onChange={(e) => setDedReason(e.target.value)}
                placeholder="e.g. Damage or cleaning charge"
              />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Refund Method">
                <Select value={refMethod} onChange={(e) => setRefMethod(e.target.value)}>
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </Select>
              </FormField>
              <FormField label="Refund Reference">
                <Input value={refRef} onChange={(e) => setRefRef(e.target.value)} placeholder="Optional" />
              </FormField>
            </div>
          </form>
        )}
      </Drawer>
    </div>
  );
}
