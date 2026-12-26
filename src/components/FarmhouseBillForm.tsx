"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  User,
  Receipt,
  Loader2,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useBusiness } from "@/components/BusinessContext";
import { useUnsavedChanges } from "@/components/UnsavedChangesContext";
import { calculateBillAmounts } from "@/lib/billCalculations";
import { numberToWords } from "@/lib/amountInWords";
import {
  CustomerConflictModal,
  type CustomerConflictState,
} from "@/components/CustomerConflictModal";

interface ClientOption {
  id: number;
  name: string;
  contact: string;
  address: string;
}

interface BillItemRow {
  description: string;
  quantity: number;
  rate: number;
}

interface FarmhouseEventOption {
  id: number;
  eventNumber: string;
  checkInDate: string;
  checkOutDate: string;
  daysCount: number;
  pricePerDay: number;
  rentAmount: number;
  facilities: { name: string; charge: number }[];
  extraCharges: number;
  extraChargesNote: string;
  discountAmount: number;
  taxPercent: number;
  advanceAmount: number;
  notes: string;
  client: ClientOption;
  property: { name: string; address: string };
}

interface FarmhouseBillFormProps {
  mode: "create" | "edit";
  billId?: string;
  eventId?: string;
}

export function FarmhouseBillForm({ mode, billId, eventId }: FarmhouseBillFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { forceSetBusinessId } = useBusiness();
  const { setDirty } = useUnsavedChanges();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirtyFlag, setDirtyFlag] = useState(false);

  const [billNumber, setBillNumber] = useState("");
  const [billDate, setBillDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [linkedEventId, setLinkedEventId] = useState<string>("");
  const [events, setEvents] = useState<FarmhouseEventOption[]>([]);

  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerContact, setCustomerContact] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [clientSuggestions, setClientSuggestions] = useState<ClientOption[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [clientConflict, setClientConflict] = useState<CustomerConflictState | null>(null);

  const [items, setItems] = useState<BillItemRow[]>([
    { description: "Property Rent", quantity: 1, rate: 0 },
  ]);
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstPercent, setGstPercent] = useState("18");
  const [lessAdvance, setLessAdvance] = useState("0");
  const [notes, setNotes] = useState("");

  const markDirty = useCallback(() => setDirtyFlag(true), []);

  useEffect(() => {
    setDirty("fh-bill-form", !loading && dirtyFlag);
    return () => setDirty("fh-bill-form", false);
  }, [loading, dirtyFlag, setDirty]);

  useEffect(() => {
    forceSetBusinessId(2);
    let active = true;
    const loads: Promise<unknown>[] = [
      fetch("/api/farmhouse/events").then((r) => (r.ok ? r.json() : { events: [] })),
    ];
    if (mode === "edit" && billId) {
      loads.push(fetch(`/api/bills/${billId}`).then((r) => (r.ok ? r.json() : null)));
    }
    Promise.all(loads)
      .then(([evData, billData]) => {
        if (!active) return;
        const evList = Array.isArray((evData as { events?: FarmhouseEventOption[] })?.events)
          ? (evData as { events: FarmhouseEventOption[] }).events
          : [];
        setEvents(evList);

        if (mode === "create" && eventId) {
          const ev = evList.find((e) => String(e.id) === eventId);
          if (ev) {
            setLinkedEventId(String(ev.id));
            setSelectedClientId(ev.client?.id ?? null);
            setCustomerName(ev.client?.name || "");
            setCustomerContact(ev.client?.contact || "");
            setCustomerAddress(ev.client?.address || ev.property?.address || "");
            const rows: BillItemRow[] = [
              {
                description: `Property Rent — ${ev.property?.name || "Farmhouse"} (${ev.checkInDate} to ${ev.checkOutDate})`,
                quantity: ev.daysCount || 1,
                rate: ev.pricePerDay || 0,
              },
            ];
            for (const f of ev.facilities || []) {
              if (f.charge > 0) {
                rows.push({ description: `Facility: ${f.name}`, quantity: 1, rate: f.charge });
              }
            }
            if (ev.extraCharges > 0) {
              rows.push({
                description: ev.extraChargesNote || "Extra Charges",
                quantity: 1,
                rate: ev.extraCharges,
              });
            }
            if (ev.discountAmount > 0) {
              rows.push({ description: "Discount", quantity: 1, rate: -ev.discountAmount });
            }
            setItems(rows);
            setGstEnabled(ev.taxPercent > 0);
            setGstPercent(String(ev.taxPercent || 0));
            setLessAdvance(String(ev.advanceAmount || 0));
            if (ev.notes) setNotes(ev.notes);
          }
        }

        if (mode === "edit" && billData) {
          const b = billData as {
            billNumber: string;
            billDate: string;
            clientId: number | null;
            client?: { contact?: string } | null;
            customerName: string;
            customerAddress: string;
            farmhouseEventId?: number | null;
            gstEnabled: boolean;
            gstPercent: number;
            lessAdvance: number;
            notes: string;
            items: BillItemRow[];
          };
          setBillNumber(b.billNumber || "");
          setBillDate(b.billDate || "");
          setSelectedClientId(b.clientId ?? null);
          setCustomerName(b.customerName || "");
          setCustomerContact(b.client?.contact || "");
          setCustomerAddress(b.customerAddress || "");
          setLinkedEventId(b.farmhouseEventId ? String(b.farmhouseEventId) : "");
          setGstEnabled(Boolean(b.gstEnabled));
          setGstPercent(String(b.gstPercent || 0));
          setLessAdvance(String(b.lessAdvance || 0));
          setNotes(b.notes || "");
          setItems(
            Array.isArray(b.items) && b.items.length > 0
              ? b.items.map((it) => ({
                  description: it.description,
                  quantity: Number(it.quantity) || 1,
                  rate: Number(it.rate) || 0,
                }))
              : [{ description: "", quantity: 1, rate: 0 }]
          );
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, billId, eventId, forceSetBusinessId]);

  const applyEventPrefill = (eventIdStr: string) => {
    markDirty();
    setLinkedEventId(eventIdStr);
    const ev = events.find((e) => String(e.id) === eventIdStr);
    if (!ev) return;

    setSelectedClientId(ev.client?.id ?? null);
    setCustomerName(ev.client?.name || "");
    setCustomerContact(ev.client?.contact || "");
    setCustomerAddress(ev.client?.address || ev.property?.address || "");

    const rows: BillItemRow[] = [
      {
        description: `Property Rent — ${ev.property?.name || "Farmhouse"} (${ev.checkInDate} to ${ev.checkOutDate})`,
        quantity: ev.daysCount || 1,
        rate: ev.pricePerDay || 0,
      },
    ];
    for (const f of ev.facilities || []) {
      if (f.charge > 0) {
        rows.push({ description: `Facility: ${f.name}`, quantity: 1, rate: f.charge });
      }
    }
    if (ev.extraCharges > 0) {
      rows.push({
        description: ev.extraChargesNote || "Extra Charges",
        quantity: 1,
        rate: ev.extraCharges,
      });
    }
    if (ev.discountAmount > 0) {
      rows.push({ description: "Discount", quantity: 1, rate: -ev.discountAmount });
    }
    setItems(rows);
    setGstEnabled(ev.taxPercent > 0);
    setGstPercent(String(ev.taxPercent || 0));
    setLessAdvance(String(ev.advanceAmount || 0));
    if (ev.notes) setNotes(ev.notes);
  };

  const searchClients = (q: string) => {
    if (!q.trim()) {
      setClientSuggestions([]);
      return;
    }
    fetch(`/api/clients?search=${encodeURIComponent(q.trim())}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => setClientSuggestions(Array.isArray(list) ? list : []))
      .catch(() => {});
  };

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, it) => sum + Math.round((Number(it.quantity) || 0) * (Number(it.rate) || 0) * 100) / 100,
        0
      ),
    [items]
  );

  const amounts = useMemo(
    () =>
      calculateBillAmounts({
        totalAmount: Math.max(0, subtotal),
        gstEnabled,
        gstPercent: Number(gstPercent) || 0,
        lessAdvance: Math.max(0, Number(lessAdvance) || 0),
      }),
    [subtotal, gstEnabled, gstPercent, lessAdvance]
  );

  const updateItem = (idx: number, patch: Partial<BillItemRow>) => {
    markDirty();
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const addItem = () => {
    markDirty();
    setItems((prev) => [...prev, { description: "", quantity: 1, rate: 0 }]);
  };

  const removeItem = (idx: number) => {
    markDirty();
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const submitBill = async (
    clientResolution?: "use_existing" | "update_name" | "create_new"
  ) => {
    if (!customerName.trim()) {
      showToast("Customer name is required", "error");
      return;
    }
    const validItems = items.filter((it) => it.description.trim());
    if (validItems.length === 0) {
      showToast("Add at least one line item", "error");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        businessId: 2,
        billNumber: billNumber.trim(),
        billDate,
        clientId: selectedClientId,
        customerName: customerName.trim(),
        customerContact: customerContact.trim(),
        customerAddress: customerAddress.trim(),
        clientResolution: clientResolution || null,
        farmhouseEventId: linkedEventId ? Number(linkedEventId) : null,
        gstEnabled,
        gstPercent: gstEnabled ? Number(gstPercent) || 0 : 0,
        lessAdvance: Math.max(0, Number(lessAdvance) || 0),
        notes,
        items: validItems.map((it, idx) => ({
          description: it.description.trim(),
          quantity: Number(it.quantity) || 0,
          rate: Number(it.rate) || 0,
          orderIndex: idx,
        })),
      };

      const url = mode === "edit" && billId ? `/api/bills/${billId}` : "/api/bills";
      const method = mode === "edit" ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (res.status === 409 && data.code === "PHONE_NAME_CONFLICT") {
        setClientConflict({
          message: data.error,
          existingClient: data.existingClient,
          incoming: data.incoming,
        });
        setSaving(false);
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || "Failed to save farmhouse bill");
      }

      setClientConflict(null);
      setDirtyFlag(false);
      setDirty("fh-bill-form", false);
      showToast(mode === "edit" ? "Farmhouse bill updated!" : "Farmhouse bill created!");
      router.push(`/farmhouse/bills/${data.id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save bill", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center text-ink-secondary">
        <Loader2 size={20} className="animate-spin mr-2" /> Loading...
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <Link
            href={mode === "edit" && billId ? `/farmhouse/bills/${billId}` : "/farmhouse/bills"}
            className="btn-icon"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-ink flex items-center gap-2">
              <Receipt size={22} className="text-forest" />
              {mode === "edit" ? `Edit Farmhouse Bill` : "New Farmhouse Bill"}
            </h1>
            <p className="text-sm text-ink-secondary">
              Create a standalone bill or optionally prefill from a Farmhouse Event.
            </p>
          </div>
        </div>
        <button type="button" onClick={() => submitBill()} disabled={saving} className="btn-primary">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          {mode === "edit" ? "Save Changes" : "Create Bill"}
        </button>
      </div>

      {/* Bill Info */}
      <div className="card grid grid-cols-1 md:grid-cols-3 gap-4 p-5">
        <div>
          <label className="form-label">Bill Number</label>
          <input
            type="text"
            value={billNumber}
            onChange={(e) => {
              markDirty();
              setBillNumber(e.target.value);
            }}
            className="form-input"
            placeholder="Enter bill number"
          />
        </div>
        <div>
          <label className="form-label">Bill Date</label>
          <input
            type="date"
            value={billDate}
            onChange={(e) => {
              markDirty();
              setBillDate(e.target.value);
            }}
            className="form-input"
          />
        </div>
        {mode === "create" && (
          <div>
            <label className="form-label">Prefill from Event (optional)</label>
            <select
              value={linkedEventId}
              onChange={(e) => applyEventPrefill(e.target.value)}
              className="form-input"
            >
              <option value="">Standalone (no event)</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.eventNumber} — {ev.client.name} ({ev.property.name})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Customer */}
      <div className="card space-y-4 p-5">
        <div className="flex items-center gap-2 text-ink font-semibold">
          <User size={18} className="text-forest" /> Customer
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <label className="form-label">Customer Name *</label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => {
                markDirty();
                setCustomerName(e.target.value);
                setSelectedClientId(null);
                setShowSuggestions(true);
                searchClients(e.target.value);
              }}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
              className="form-input"
              placeholder="Search or enter name"
            />
            {showSuggestions && clientSuggestions.length > 0 && (
              <div className="absolute z-20 left-0 right-0 mt-1 rounded-xl bg-card border border-line shadow-xl max-h-56 overflow-y-auto">
                {clientSuggestions.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onMouseDown={() => {
                      markDirty();
                      setSelectedClientId(c.id);
                      setCustomerName(c.name);
                      setCustomerContact(c.contact || "");
                      setCustomerAddress(c.address || "");
                      setShowSuggestions(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-card border-b border-line last:border-0"
                  >
                    <div className="text-sm font-medium text-ink">{c.name}</div>
                    <div className="text-xs text-ink-muted">{c.contact || "No phone"}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="form-label">Phone</label>
            <input
              type="text"
              value={customerContact}
              onChange={(e) => {
                markDirty();
                setCustomerContact(e.target.value);
              }}
              className="form-input"
              placeholder="For customer matching"
            />
          </div>
          <div>
            <label className="form-label">Address (printed on bill)</label>
            <input
              type="text"
              value={customerAddress}
              onChange={(e) => {
                markDirty();
                setCustomerAddress(e.target.value);
              }}
              className="form-input"
            />
          </div>
        </div>
      </div>

      {/* Line Items */}
      <div className="card space-y-3 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-ink font-semibold">Bill Items</h2>
          <button type="button" onClick={addItem} className="btn-secondary text-sm">
            <Plus size={15} /> Add Item
          </button>
        </div>
        <div className="space-y-2">
          {items.map((it, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-center">
              <input
                type="text"
                value={it.description}
                onChange={(e) => updateItem(idx, { description: e.target.value })}
                className="form-input col-span-6 text-sm"
                placeholder="Description (e.g. Property Rent, Pool, Discount)"
              />
              <input
                type="number"
                value={it.quantity}
                onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) || 0 })}
                className="form-input col-span-2 text-sm text-right"
                placeholder="Qty"
              />
              <input
                type="number"
                value={it.rate}
                onChange={(e) => updateItem(idx, { rate: Number(e.target.value) || 0 })}
                className="form-input col-span-2 text-sm text-right"
                placeholder="Rate"
              />
              <div className="col-span-1 text-right text-sm font-semibold text-ink">
                ₹{((Number(it.quantity) || 0) * (Number(it.rate) || 0)).toLocaleString("en-IN")}
              </div>
              <div className="col-span-1 flex justify-end">
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="btn-icon text-danger-fg hover:text-danger-fg"
                    title="Remove item"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-ink-muted">
          Tip: To include a discount, enter a negative rate (e.g. <code>-1000</code>). Security deposits are refundable and should be recorded under <strong>Security Deposits</strong>, not as rent items.
        </p>
      </div>

      {/* Totals & Notes */}
      <div className="card grid grid-cols-1 md:grid-cols-2 gap-6 p-5">
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm text-ink-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={gstEnabled}
              onChange={(e) => {
                markDirty();
                setGstEnabled(e.target.checked);
              }}
            />
            Apply GST / Tax
          </label>
          {gstEnabled && (
            <div className="max-w-[180px]">
              <label className="form-label text-xs">GST / Tax (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={gstPercent}
                onChange={(e) => {
                  markDirty();
                  setGstPercent(e.target.value);
                }}
                className="form-input"
              />
            </div>
          )}
          <div className="max-w-[220px]">
            <label className="form-label text-xs">Less Advance (₹)</label>
            <input
              type="number"
              min="0"
              value={lessAdvance}
              onChange={(e) => {
                markDirty();
                setLessAdvance(e.target.value);
              }}
              className="form-input"
            />
          </div>
          <div>
            <label className="form-label text-xs">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => {
                markDirty();
                setNotes(e.target.value);
              }}
              className="form-input"
            />
          </div>
        </div>

        <div className="rounded-xl bg-subtle/50 border border-line p-4 space-y-2 text-sm">
          <div className="flex justify-between text-ink-secondary">
            <span>Subtotal</span>
            <span className="font-semibold text-ink">₹{amounts.totalAmount.toLocaleString("en-IN")}</span>
          </div>
          {gstEnabled && (
            <div className="flex justify-between text-ink-secondary">
              <span>GST ({amounts.gstPercent}%)</span>
              <span className="font-semibold text-ink">₹{amounts.gstAmount.toLocaleString("en-IN")}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-bold text-ink border-t border-line pt-2">
            <span>Final Amount</span>
            <span>₹{amounts.finalAmount.toLocaleString("en-IN")}</span>
          </div>
          <div className="flex justify-between text-success-fg">
            <span>Less Advance</span>
            <span>-₹{amounts.lessAdvance.toLocaleString("en-IN")}</span>
          </div>
          <div className="flex justify-between text-lg font-bold text-forest border-t border-line pt-2">
            <span>Balance Due</span>
            <span>₹{amounts.balanceAmount.toLocaleString("en-IN")}</span>
          </div>
          <p className="text-[11px] text-ink-muted italic pt-1">
            {numberToWords(Math.round(amounts.finalAmount))}
          </p>
        </div>
      </div>

      {clientConflict && (
        <CustomerConflictModal
          conflict={clientConflict}
          submitting={saving}
          onResolve={(action) => submitBill(action)}
          onCancel={() => setClientConflict(null)}
        />
      )}
    </div>
  );
}
