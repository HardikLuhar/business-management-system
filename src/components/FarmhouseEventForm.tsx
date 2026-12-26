"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  AlertTriangle,
  CheckCircle2,
  User,
  Home,
  IndianRupee,
  Shield,
  Loader2,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useUnsavedChanges } from "@/components/UnsavedChangesContext";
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

interface FacilityOption {
  id: number;
  name: string;
  isAvailable: boolean;
  extraCharge: number;
  underMaintenance: boolean;
}

interface PropertyOption {
  id: number;
  name: string;
  pricePerDay: number;
  isActive: boolean;
  facilities: FacilityOption[];
}

interface ConflictItem {
  type: "event" | "blocked";
  id: number;
  label: string;
  startDate: string;
  endDate: string;
  statusOrReason: string;
}

interface FarmhouseEventFormProps {
  mode: "create" | "edit";
  eventId?: string;
  quotationId?: string;
}

export function FarmhouseEventForm({ mode, eventId, quotationId }: FarmhouseEventFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { setDirty } = useUnsavedChanges();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirtyFlag, setDirtyFlag] = useState(false);

  const [properties, setProperties] = useState<PropertyOption[]>([]);
  const [propertyId, setPropertyId] = useState("");
  const [eventNumber, setEventNumber] = useState("");
  const [linkedQuotationId, setLinkedQuotationId] = useState<number | null>(null);
  const [linkedQuotationNumber, setLinkedQuotationNumber] = useState("");
  const [status, setStatus] = useState("Tentative");

  // Client
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [clientName, setClientName] = useState("");
  const [clientContact, setClientContact] = useState("");
  const [clientSuggestions, setClientSuggestions] = useState<ClientOption[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [clientConflict, setClientConflict] = useState<CustomerConflictState | null>(null);

  const [checkInDate, setCheckInDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [checkInTime, setCheckInTime] = useState("12:00");
  const [checkOutDate, setCheckOutDate] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [checkOutTime, setCheckOutTime] = useState("10:00");
  const [guests, setGuests] = useState("20");
  const [pricePerDay, setPricePerDay] = useState("0");
  const [selectedFacilities, setSelectedFacilities] = useState<Record<string, number>>({});
  const [discountAmount, setDiscountAmount] = useState("0");
  const [taxPercent, setTaxPercent] = useState("0");
  const [terms, setTerms] = useState("");
  const [notes, setNotes] = useState("");

  // Advance & deposit (on create / edit)
  const [advanceAmount, setAdvanceAmount] = useState("0");
  const [advanceDate, setAdvanceDate] = useState("");
  const [advanceMethod, setAdvanceMethod] = useState("Cash");
  const [advanceRef, setAdvanceRef] = useState("");

  const [securityDepositAmount, setSecurityDepositAmount] = useState("0");
  const [securityDepositMethod, setSecurityDepositMethod] = useState("Cash");
  const [securityDepositRef, setSecurityDepositRef] = useState("");

  const [conflicts, setConflicts] = useState<ConflictItem[]>([]);
  const markDirty = useCallback(() => setDirtyFlag(true), []);

  useEffect(() => {
    setDirty("fh-event-form", !loading && dirtyFlag);
    return () => setDirty("fh-event-form", false);
  }, [loading, dirtyFlag, setDirty]);

  useEffect(() => {
    let active = true;
    const loads: Promise<unknown>[] = [
      fetch("/api/farmhouse/properties").then((r) => (r.ok ? r.json() : { properties: [] })),
    ];
    if (mode === "edit" && eventId) {
      loads.push(fetch(`/api/farmhouse/events/${eventId}`).then((r) => (r.ok ? r.json() : null)));
    } else if (mode === "create" && quotationId) {
      loads.push(fetch(`/api/farmhouse/quotations/${quotationId}`).then((r) => (r.ok ? r.json() : null)));
    }

    Promise.all(loads)
      .then(([propsData, otherData]) => {
        if (!active) return;
        const propList: PropertyOption[] = Array.isArray(
          (propsData as { properties?: PropertyOption[] })?.properties
        )
          ? (propsData as { properties: PropertyOption[] }).properties
          : [];
        setProperties(propList);

        if (mode === "edit" && (otherData as { event?: Record<string, unknown> })?.event) {
          const ev = (otherData as {
            event: {
              eventNumber: string;
              status: string;
              farmhouseQuotationId: number | null;
              farmhouseQuotation?: { quotationNumber: string } | null;
              propertyId: number;
              clientId: number;
              client: ClientOption;
              checkInDate: string;
              checkInTime: string;
              checkOutDate: string;
              checkOutTime: string;
              guests: number;
              pricePerDay: number;
              facilities: { name: string; charge: number }[];
              discountAmount: number;
              taxPercent: number;
              advanceAmount: number;
              advanceDate: string;
              advanceMethod: string;
              advanceRef: string;
              terms: string;
              notes: string;
            };
          }).event;
          setEventNumber(ev.eventNumber);
          setStatus(ev.status);
          setLinkedQuotationId(ev.farmhouseQuotationId);
          setLinkedQuotationNumber(ev.farmhouseQuotation?.quotationNumber || "");
          setPropertyId(String(ev.propertyId));
          setSelectedClientId(ev.clientId);
          setClientName(ev.client?.name || "");
          setClientContact(ev.client?.contact || "");
          setCheckInDate(ev.checkInDate);
          setCheckInTime(ev.checkInTime || "12:00");
          setCheckOutDate(ev.checkOutDate);
          setCheckOutTime(ev.checkOutTime || "10:00");
          setGuests(String(ev.guests ?? 0));
          setPricePerDay(String(ev.pricePerDay ?? 0));
          const map: Record<string, number> = {};
          (ev.facilities || []).forEach((f) => {
            map[f.name] = Number(f.charge) || 0;
          });
          setSelectedFacilities(map);
          setDiscountAmount(String(ev.discountAmount ?? 0));
          setTaxPercent(String(ev.taxPercent ?? 0));
          setAdvanceAmount(String(ev.advanceAmount ?? 0));
          setAdvanceDate(ev.advanceDate || "");
          setAdvanceMethod(ev.advanceMethod || "Cash");
          setAdvanceRef(ev.advanceRef || "");
          setTerms(ev.terms || "");
          setNotes(ev.notes || "");
        } else if (
          mode === "create" &&
          quotationId &&
          (otherData as { quotation?: Record<string, unknown> })?.quotation
        ) {
          const q = (otherData as {
            quotation: {
              id: number;
              quotationNumber: string;
              status: string;
              propertyId: number;
              clientId: number;
              client: ClientOption;
              checkInDate: string;
              checkInTime: string;
              checkOutDate: string;
              checkOutTime: string;
              guests: number;
              pricePerDay: number;
              facilities: { name: string; charge: number }[];
              discountAmount: number;
              taxPercent: number;
              terms: string;
              notes: string;
            };
          }).quotation;
          setLinkedQuotationId(q.id);
          setLinkedQuotationNumber(q.quotationNumber);
          setStatus(q.status === "Accepted" ? "Confirmed" : "Tentative");
          setPropertyId(String(q.propertyId));
          setSelectedClientId(q.clientId);
          setClientName(q.client?.name || "");
          setClientContact(q.client?.contact || "");
          setCheckInDate(q.checkInDate);
          setCheckInTime(q.checkInTime || "12:00");
          setCheckOutDate(q.checkOutDate);
          setCheckOutTime(q.checkOutTime || "10:00");
          setGuests(String(q.guests ?? 0));
          setPricePerDay(String(q.pricePerDay ?? 0));
          const map: Record<string, number> = {};
          (q.facilities || []).forEach((f) => {
            map[f.name] = Number(f.charge) || 0;
          });
          setSelectedFacilities(map);
          setDiscountAmount(String(q.discountAmount ?? 0));
          setTaxPercent(String(q.taxPercent ?? 0));
          setTerms(q.terms || "");
          setNotes(q.notes || "");
          setDirtyFlag(true);
        } else if (propList.length > 0) {
          const first = propList.find((p) => p.isActive) || propList[0];
          setPropertyId(String(first.id));
          setPricePerDay(String(first.pricePerDay || 0));
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, eventId, quotationId]);

  const selectedProperty = useMemo(
    () => properties.find((p) => String(p.id) === propertyId) || null,
    [properties, propertyId]
  );

  // Live availability check
  useEffect(() => {
    if (!propertyId || !checkInDate || !checkOutDate || checkOutDate < checkInDate) return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ propertyId, checkInDate, checkOutDate });
      if (mode === "edit" && eventId) params.set("excludeEventId", eventId);
      fetch(`/api/farmhouse/availability-check?${params.toString()}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.conflicts)) setConflicts(data.conflicts);
        });
    }, 250);
    return () => clearTimeout(timer);
  }, [propertyId, checkInDate, checkOutDate, mode, eventId]);

  const daysCount = useMemo(() => {
    if (!checkInDate || !checkOutDate || checkOutDate <= checkInDate) return 1;
    return Math.max(
      1,
      Math.round(
        (new Date(checkOutDate + "T00:00:00Z").getTime() -
          new Date(checkInDate + "T00:00:00Z").getTime()) /
          86400000
      )
    );
  }, [checkInDate, checkOutDate]);

  const rentAmount = daysCount * Math.max(0, Number(pricePerDay) || 0);
  const facilitiesAmount = Object.values(selectedFacilities).reduce((s, c) => s + (Number(c) || 0), 0);
  const gross = rentAmount + facilitiesAmount;
  const discount = Math.min(gross, Math.max(0, Number(discountAmount) || 0));
  const taxable = Math.max(0, gross - discount);
  const taxPct = Math.max(0, Number(taxPercent) || 0);
  const totalAmount = Math.round((taxable + taxable * (taxPct / 100)) * 100) / 100;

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

  const submitEvent = async (
    clientResolution?: "use_existing" | "update_name" | "create_new"
  ) => {
    if (!propertyId) {
      showToast("Please select a property", "error");
      return;
    }
    if (mode === "create" && !clientName.trim()) {
      showToast("Customer name is required", "error");
      return;
    }
    if (status !== "Cancelled" && conflicts.length > 0) {
      showToast("Dates overlap with another booking or blocked range.", "error");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        eventNumber: eventNumber.trim(),
        propertyId: Number(propertyId),
        clientId: selectedClientId,
        clientName: clientName.trim(),
        clientContact: clientContact.trim(),
        clientResolution: clientResolution || null,
        farmhouseQuotationId: linkedQuotationId,
        checkInDate,
        checkInTime,
        checkOutDate,
        checkOutTime,
        guests: Number(guests) || 0,
        pricePerDay: Number(pricePerDay) || 0,
        facilities: Object.entries(selectedFacilities).map(([name, charge]) => ({ name, charge })),
        discountAmount: discount,
        taxPercent: taxPct,
        advanceAmount: Math.max(0, Number(advanceAmount) || 0),
        advanceDate,
        advanceMethod,
        advanceRef,
        ...(mode === "create"
          ? {
              securityDepositAmount: Math.max(0, Number(securityDepositAmount) || 0),
              securityDepositMethod,
              securityDepositRef,
            }
          : {}),
        status,
        terms,
        notes,
      };

      const url = mode === "edit" ? `/api/farmhouse/events/${eventId}` : "/api/farmhouse/events";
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
      if (!res.ok) throw new Error(data.error || "Failed to save event");

      setClientConflict(null);
      setDirtyFlag(false);
      setDirty("fh-event-form", false);
      showToast(mode === "edit" ? "Booking updated!" : "Farmhouse event created!");
      router.push(`/farmhouse/events/${data.event.id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save event", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center text-ink-secondary">
        <Loader2 size={20} className="animate-spin mr-2" />
        Loading...
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <Link
            href={mode === "edit" && eventId ? `/farmhouse/events/${eventId}` : "/farmhouse/events"}
            className="btn-icon"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-ink">
              {mode === "edit"
                ? `Edit Farmhouse Event ${eventNumber}`
                : linkedQuotationNumber
                ? `New Event from ${linkedQuotationNumber}`
                : "New Farmhouse Event"}
            </h1>
            <p className="text-sm text-ink-secondary">
              Booking, availability check, advance, and refundable security deposit.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => submitEvent()}
          disabled={saving || (status !== "Cancelled" && conflicts.length > 0)}
          className="btn-primary"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          {mode === "edit" ? "Save Changes" : "Create Event"}
        </button>
      </div>

      {/* Customer */}
      <div className="card space-y-3 p-5">
        <div className="flex items-center gap-2 text-ink font-semibold">
          <User size={18} className="text-forest" /> Customer
        </div>
        {mode === "edit" || linkedQuotationId ? (
          <div className="rounded-xl bg-subtle/50 border border-line p-3 text-sm">
            <span className="font-semibold text-ink">{clientName}</span>
            {clientContact && <span className="text-ink-secondary ml-3">{clientContact}</span>}
            {linkedQuotationNumber && (
              <span className="ml-3 px-2 py-0.5 rounded bg-forest-soft text-forest text-xs font-mono">
                From {linkedQuotationNumber}
              </span>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative">
              <label className="form-label">Customer Name *</label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => {
                  markDirty();
                  setClientName(e.target.value);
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
                        setClientName(c.name);
                        setClientContact(c.contact || "");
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
                value={clientContact}
                onChange={(e) => {
                  markDirty();
                  setClientContact(e.target.value);
                }}
                className="form-input"
              />
            </div>
          </div>
        )}
      </div>

      {/* Property & Stay */}
      <div className="card space-y-4 p-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-ink font-semibold">
            <Home size={18} className="text-forest" /> Property & Stay Dates
          </div>
          {status !== "Cancelled" && propertyId && checkInDate && (
            conflicts.length === 0 ? (
              <span className="inline-flex items-center gap-1 text-xs text-success-fg">
                <CheckCircle2 size={13} /> Available ({daysCount} day{daysCount === 1 ? "" : "s"})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs text-danger-fg font-medium">
                <AlertTriangle size={13} /> Conflict detected
              </span>
            )
          )}
        </div>

        {status !== "Cancelled" && conflicts.length > 0 && (
          <div className="rounded-xl border border-danger-border bg-danger-bg p-3 text-xs text-danger-fg space-y-1">
            {conflicts.map((c) => (
              <div key={`${c.type}-${c.id}`}>• {c.label} ({c.startDate} to {c.endDate}) — {c.statusOrReason}</div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="form-label">Event Number</label>
            <input
              type="text"
              value={eventNumber}
              onChange={(e) => {
                markDirty();
                setEventNumber(e.target.value);
              }}
              className="form-input"
              placeholder="Enter event number"
            />
          </div>
          <div className="md:col-span-2">
            <label className="form-label">Property *</label>
            <select
              value={propertyId}
              onChange={(e) => {
                markDirty();
                setPropertyId(e.target.value);
                const p = properties.find((x) => String(x.id) === e.target.value);
                if (p) setPricePerDay(String(p.pricePerDay || 0));
              }}
              className="form-input"
            >
              <option value="">Select property...</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>{p.name} (₹{p.pricePerDay}/day)</option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label">Status</label>
            <select value={status} onChange={(e) => { markDirty(); setStatus(e.target.value); }} className="form-input">
              <option value="Tentative">Tentative</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Checked-in">Checked-in</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          <div>
            <label className="form-label text-xs">Check-in Date</label>
            <input type="date" value={checkInDate} onChange={(e) => { markDirty(); setCheckInDate(e.target.value); if (checkOutDate < e.target.value) setCheckOutDate(e.target.value); }} className="form-input" />
          </div>
          <div>
            <label className="form-label text-xs">Time</label>
            <input type="time" value={checkInTime} onChange={(e) => { markDirty(); setCheckInTime(e.target.value); }} className="form-input" />
          </div>
          <div>
            <label className="form-label text-xs">Check-out Date</label>
            <input type="date" value={checkOutDate} min={checkInDate} onChange={(e) => { markDirty(); setCheckOutDate(e.target.value); }} className="form-input" />
          </div>
          <div>
            <label className="form-label text-xs">Time</label>
            <input type="time" value={checkOutTime} onChange={(e) => { markDirty(); setCheckOutTime(e.target.value); }} className="form-input" />
          </div>
          <div>
            <label className="form-label text-xs">Guests</label>
            <input type="number" min="0" value={guests} onChange={(e) => { markDirty(); setGuests(e.target.value); }} className="form-input" />
          </div>
          <div>
            <label className="form-label text-xs">Rent / Day (₹)</label>
            <input type="number" min="0" value={pricePerDay} onChange={(e) => { markDirty(); setPricePerDay(e.target.value); }} className="form-input" />
          </div>
        </div>

        {selectedProperty && selectedProperty.facilities.length > 0 && (
          <div className="pt-2 flex flex-wrap gap-2">
            {selectedProperty.facilities.map((f) => {
              const checked = f.name in selectedFacilities;
              return (
                <label
                  key={f.id}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                    checked ? "bg-forest-soft border-forest/40 text-forest font-medium" : "bg-card border-line text-ink-secondary"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!f.isAvailable}
                    onChange={() => {
                      markDirty();
                      setSelectedFacilities((prev) => {
                        const next = { ...prev };
                        if (f.name in next) delete next[f.name];
                        else next[f.name] = Number(f.extraCharge) || 0;
                        return next;
                      });
                    }}
                  />
                  {f.name}
                  {f.extraCharge > 0 ? ` (+₹${f.extraCharge})` : ""}
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* Advance */}
      <div className="card space-y-3 p-5">
        <div className="flex items-center gap-2 text-ink font-semibold">
          <IndianRupee size={18} className="text-success-fg" /> Booking Advance
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="form-label text-xs">Advance Amount (₹)</label>
            <input type="number" min="0" value={advanceAmount} onChange={(e) => { markDirty(); setAdvanceAmount(e.target.value); }} className="form-input" />
          </div>
          <div>
            <label className="form-label text-xs">Advance Date</label>
            <input type="date" value={advanceDate} onChange={(e) => { markDirty(); setAdvanceDate(e.target.value); }} className="form-input" />
          </div>
          <div>
            <label className="form-label text-xs">Method</label>
            <select value={advanceMethod} onChange={(e) => { markDirty(); setAdvanceMethod(e.target.value); }} className="form-input">
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cheque">Cheque</option>
            </select>
          </div>
          <div>
            <label className="form-label text-xs">Reference</label>
            <input type="text" value={advanceRef} onChange={(e) => { markDirty(); setAdvanceRef(e.target.value); }} className="form-input" />
          </div>
        </div>
      </div>

      {/* Security Deposit (Create only — managed on detail page afterwards) */}
      {mode === "create" && (
        <div className="card space-y-3 border-[#bddcd7] p-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 text-ink font-semibold">
              <Shield size={18} className="text-farmhouse" /> Refundable Security Deposit
            </div>
            <span className="text-xs text-farmhouse">Kept strictly separate from rent / income.</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="form-label text-xs">Deposit Amount (₹)</label>
              <input type="number" min="0" value={securityDepositAmount} onChange={(e) => { markDirty(); setSecurityDepositAmount(e.target.value); }} className="form-input" />
            </div>
            <div>
              <label className="form-label text-xs">Method</label>
              <select value={securityDepositMethod} onChange={(e) => { markDirty(); setSecurityDepositMethod(e.target.value); }} className="form-input">
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cheque">Cheque</option>
              </select>
            </div>
            <div>
              <label className="form-label text-xs">Reference</label>
              <input type="text" value={securityDepositRef} onChange={(e) => { markDirty(); setSecurityDepositRef(e.target.value); }} className="form-input" />
            </div>
          </div>
        </div>
      )}

      {/* Discount / Tax / Notes & Footer */}
      <div className="card space-y-4 p-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="form-label text-xs">Discount (₹)</label>
            <input type="number" min="0" value={discountAmount} onChange={(e) => { markDirty(); setDiscountAmount(e.target.value); }} className="form-input" />
          </div>
          <div>
            <label className="form-label text-xs">Tax / GST (%)</label>
            <input type="number" min="0" max="100" step="0.5" value={taxPercent} onChange={(e) => { markDirty(); setTaxPercent(e.target.value); }} className="form-input" />
          </div>
          <div>
            <label className="form-label text-xs">Notes</label>
            <input type="text" value={notes} onChange={(e) => { markDirty(); setNotes(e.target.value); }} className="form-input" />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-line">
          <div className="text-sm">
            <span className="text-ink-muted">Booking Total (excl. refundable deposit): </span>
            <span className="text-xl font-bold text-ink">₹{totalAmount.toLocaleString("en-IN")}</span>
          </div>
          <button
            type="button"
            onClick={() => submitEvent()}
            disabled={saving || (status !== "Cancelled" && conflicts.length > 0)}
            className="btn-primary"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {mode === "edit" ? "Save Changes" : "Create Event"}
          </button>
        </div>
      </div>

      {clientConflict && (
        <CustomerConflictModal
          conflict={clientConflict}
          submitting={saving}
          onResolve={(action) => submitEvent(action)}
          onCancel={() => setClientConflict(null)}
        />
      )}
    </div>
  );
}
