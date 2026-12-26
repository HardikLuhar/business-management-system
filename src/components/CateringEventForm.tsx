"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  AlertTriangle,
  Search,
  User,
  Calendar,
  Clock,
  IndianRupee,
  UtensilsCrossed,
  Loader2,
  X,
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

interface FoodItemOption {
  id: number;
  gujaratiName: string;
  englishName: string | null;
  category?: { name: string };
}

interface SessionItemForm {
  foodItemId: number | null;
  customName: string | null;
  customCategoryName: string | null;
  label: string;
  orderIndex: number;
}

interface SessionForm {
  time: string;
  guests: number;
  ratePerPerson: number;
  items: SessionItemForm[];
}

interface DayForm {
  date: string;
  sessions: SessionForm[];
}

interface CapacityWarning {
  date: string;
  existingCount: number;
  limit: number;
}

interface CateringEventFormProps {
  mode: "create" | "edit";
  eventId?: string;
  quotationId?: string;
}

const STATUS_OPTIONS = ["Tentative", "Confirmed", "Completed", "Cancelled"] as const;
const ADVANCE_METHODS = ["Cash", "UPI", "Bank Transfer", "Cheque", "Other"] as const;
const SESSION_PRESETS = ["Morning", "Lunch", "Evening", "Dinner"];

export function CateringEventForm({ mode, eventId, quotationId }: CateringEventFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { setDirty } = useUnsavedChanges();

  const [loading, setLoading] = useState(mode === "edit" || Boolean(quotationId));
  const [saving, setSaving] = useState(false);
  const [dirtyFlag, setDirtyFlag] = useState(false);

  // Client fields
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [clientName, setClientName] = useState("");
  const [clientContact, setClientContact] = useState("");
  const [clientSuggestions, setClientSuggestions] = useState<ClientOption[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [clientConflict, setClientConflict] = useState<CustomerConflictState | null>(null);

  // Event header fields
  const [eventNumber, setEventNumber] = useState("");
  const [linkedQuotationId, setLinkedQuotationId] = useState<number | null>(null);
  const [linkedQuotationNumber, setLinkedQuotationNumber] = useState<string>("");
  const [venue, setVenue] = useState("");
  const [eventAddress, setEventAddress] = useState("");
  const [eventType, setEventType] = useState("");
  const [status, setStatus] = useState<string>("Tentative");
  const [notes, setNotes] = useState("");

  // Advance fields
  const [advanceAmount, setAdvanceAmount] = useState<string>("0");
  const [advanceDate, setAdvanceDate] = useState<string>("");
  const [advanceMethod, setAdvanceMethod] = useState<string>("Cash");
  const [advanceRef, setAdvanceRef] = useState<string>("");

  // Charges
  const [decorationCharge, setDecorationCharge] = useState<string>("0");
  const [liveCounterCharge, setLiveCounterCharge] = useState<string>("0");
  const [otherCharges, setOtherCharges] = useState<string>("0");
  const [otherChargesNote, setOtherChargesNote] = useState<string>("");

  // Days / Sessions
  const [days, setDays] = useState<DayForm[]>([
    {
      date: new Date().toISOString().slice(0, 10),
      sessions: [{ time: "Lunch", guests: 100, ratePerPerson: 0, items: [] }],
    },
  ]);

  // Menu items catalog (optional if catering_menu is enabled)
  const [foodCatalog, setFoodCatalog] = useState<FoodItemOption[]>([]);
  const [foodMenuAvailable, setFoodMenuAvailable] = useState(true);
  const [pickerTarget, setPickerTarget] = useState<{ dayIdx: number; sessionIdx: number } | null>(null);
  const [foodSearch, setFoodSearch] = useState("");
  const [customItemName, setCustomItemName] = useState("");

  // Capacity warnings
  const [capacityWarnings, setCapacityWarnings] = useState<CapacityWarning[]>([]);
  const [capacityLimit, setCapacityLimit] = useState<number>(3);

  const markDirty = useCallback(() => setDirtyFlag(true), []);

  useEffect(() => {
    setDirty("catering-event-form", !loading && dirtyFlag);
    return () => setDirty("catering-event-form", false);
  }, [loading, dirtyFlag, setDirty]);

  // Load food catalog (gracefully ignore if menu module disabled)
  useEffect(() => {
    let active = true;
    fetch("/api/food-items?activeOnly=true")
      .then((res) => {
        if (!res.ok) {
          if (active && res.status === 403) setFoodMenuAvailable(false);
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (active && Array.isArray(data)) {
          setFoodCatalog(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load existing event (edit mode) or quotation prefill (create mode with ?quotationId=)
  useEffect(() => {
    if (mode === "edit" && eventId) {
      let active = true;
      fetch(`/api/catering-events/${eventId}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!active) return;
          if (!data?.event) {
            showToast("Event not found", "error");
            router.push("/catering-events");
            return;
          }
          const ev = data.event;
          setEventNumber(ev.eventNumber || "");
          setLinkedQuotationId(ev.quotationId || null);
          setLinkedQuotationNumber(ev.quotation?.quotationNumber || "");
          setSelectedClientId(ev.clientId);
          setClientName(ev.client?.name || "");
          setClientContact(ev.client?.contact || "");
          setVenue(ev.venue || "");
          setEventAddress(ev.eventAddress || "");
          setEventType(ev.eventType || "");
          setStatus(ev.status || "Tentative");
          setNotes(ev.notes || "");
          setAdvanceAmount(String(ev.advanceAmount ?? 0));
          setAdvanceDate(ev.advanceDate || "");
          setAdvanceMethod(ev.advanceMethod || "Cash");
          setAdvanceRef(ev.advanceRef || "");
          setDecorationCharge(String(ev.decorationCharge ?? 0));
          setLiveCounterCharge(String(ev.liveCounterCharge ?? 0));
          setOtherCharges(String(ev.otherCharges ?? 0));
          setOtherChargesNote(ev.otherChargesNote || "");
          if (Array.isArray(ev.days) && ev.days.length > 0) {
            setDays(
              ev.days.map(
                (d: {
                  date: string;
                  sessions: {
                    time: string;
                    guests: number;
                    ratePerPerson: number;
                    items: {
                      foodItemId: number | null;
                      customName: string | null;
                      customCategoryName: string | null;
                      orderIndex: number;
                      foodItem?: { gujaratiName: string; englishName: string | null } | null;
                    }[];
                  }[];
                }) => ({
                  date: d.date,
                  sessions: (d.sessions || []).map((s) => ({
                    time: s.time,
                    guests: s.guests || 0,
                    ratePerPerson: s.ratePerPerson || 0,
                    items: (s.items || []).map((it, idx) => ({
                      foodItemId: it.foodItemId,
                      customName: it.customName,
                      customCategoryName: it.customCategoryName,
                      label:
                        it.foodItem?.gujaratiName ||
                        it.foodItem?.englishName ||
                        it.customName ||
                        "Item",
                      orderIndex: it.orderIndex ?? idx,
                    })),
                  })),
                })
              )
            );
          }
          if (Array.isArray(data.capacityWarnings)) setCapacityWarnings(data.capacityWarnings);
          if (typeof data.maxCateringEventsPerDay === "number") {
            setCapacityLimit(data.maxCateringEventsPerDay);
          }
          setLoading(false);
        })
        .catch(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    if (mode === "create" && quotationId) {
      let active = true;
      fetch(`/api/quotations/${quotationId}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((q) => {
          if (!active) return;
          if (!q?.id) {
            showToast("Quotation not found", "error");
            setLoading(false);
            return;
          }
          setLinkedQuotationId(q.id);
          setLinkedQuotationNumber(q.quotationNumber || "");
          setSelectedClientId(q.client?.id || null);
          setClientName(q.client?.name || "");
          setClientContact(q.client?.contact || "");
          setVenue(q.venue || "");
          setEventAddress(q.eventAddress || "");
          setEventType(q.eventType || "");
          setNotes(q.notes || "");
          setDecorationCharge(String(q.decorationCharge ?? 0));
          setLiveCounterCharge(String(q.liveCounterCharge ?? 0));
          setOtherCharges(String(q.otherCharges ?? 0));
          setOtherChargesNote(q.otherChargesNote || "");
          setStatus(q.status === "Accepted" ? "Confirmed" : "Tentative");
          if (Array.isArray(q.days) && q.days.length > 0) {
            setDays(
              q.days.map(
                (d: {
                  date: string;
                  sessions: {
                    time: string;
                    guests: number;
                    ratePerPerson: number;
                    items: {
                      foodItemId: number | null;
                      customName: string | null;
                      customCategoryName: string | null;
                      orderIndex: number;
                      foodItem?: { gujaratiName: string; englishName: string | null } | null;
                    }[];
                  }[];
                }) => ({
                  date: d.date,
                  sessions: (d.sessions || []).map((s) => ({
                    time: s.time,
                    guests: s.guests || 0,
                    ratePerPerson: s.ratePerPerson || 0,
                    items: (s.items || []).map((it, idx) => ({
                      foodItemId: it.foodItemId,
                      customName: it.customName,
                      customCategoryName: it.customCategoryName,
                      label:
                        it.foodItem?.gujaratiName ||
                        it.foodItem?.englishName ||
                        it.customName ||
                        "Item",
                      orderIndex: it.orderIndex ?? idx,
                    })),
                  })),
                })
              )
            );
          }
          setDirtyFlag(true);
          setLoading(false);
        })
        .catch(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }
  }, [mode, eventId, quotationId, router, showToast]);

  // Live capacity check whenever dates change
  const dateKey = useMemo(
    () =>
      Array.from(new Set(days.map((d) => d.date).filter(Boolean)))
        .sort()
        .join(","),
    [days]
  );

  useEffect(() => {
    if (!dateKey || status === "Cancelled") {
      return;
    }
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ checkDates: dateKey });
      if (mode === "edit" && eventId) params.set("excludeId", eventId);
      fetch(`/api/catering-events?${params.toString()}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data) return;
          if (typeof data.limit === "number") setCapacityLimit(data.limit);
          setCapacityWarnings(Array.isArray(data.warnings) ? data.warnings : []);
        })
        .catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [dateKey, status, mode, eventId]);

  const searchClients = (query: string) => {
    if (!query.trim()) {
      setClientSuggestions([]);
      return;
    }
    fetch(`/api/clients?search=${encodeURIComponent(query.trim())}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        setClientSuggestions(Array.isArray(list) ? list : []);
      })
      .catch(() => {});
  };

  const estimatedTotal = useMemo(() => {
    let sum = 0;
    for (const d of days) {
      for (const s of d.sessions) {
        sum += (Number(s.guests) || 0) * (Number(s.ratePerPerson) || 0);
      }
    }
    sum += Number(decorationCharge) || 0;
    sum += Number(liveCounterCharge) || 0;
    sum += Number(otherCharges) || 0;
    return sum;
  }, [days, decorationCharge, liveCounterCharge, otherCharges]);

  const numericAdvance = Math.max(0, Number(advanceAmount) || 0);

  // Day/session helpers
  const addDay = () => {
    markDirty();
    setDays((prev) => [
      ...prev,
      {
        date: "",
        sessions: [{ time: "Lunch", guests: 100, ratePerPerson: 0, items: [] }],
      },
    ]);
  };

  const removeDay = (dayIdx: number) => {
    markDirty();
    setDays((prev) => prev.filter((_, i) => i !== dayIdx));
  };

  const updateDayDate = (dayIdx: number, date: string) => {
    markDirty();
    setDays((prev) => prev.map((d, i) => (i === dayIdx ? { ...d, date } : d)));
  };

  const addSession = (dayIdx: number) => {
    markDirty();
    setDays((prev) =>
      prev.map((d, i) =>
        i === dayIdx
          ? {
              ...d,
              sessions: [...d.sessions, { time: "Dinner", guests: 100, ratePerPerson: 0, items: [] }],
            }
          : d
      )
    );
  };

  const removeSession = (dayIdx: number, sessionIdx: number) => {
    markDirty();
    setDays((prev) =>
      prev.map((d, i) =>
        i === dayIdx ? { ...d, sessions: d.sessions.filter((_, si) => si !== sessionIdx) } : d
      )
    );
  };

  const updateSession = (
    dayIdx: number,
    sessionIdx: number,
    patch: Partial<SessionForm>
  ) => {
    markDirty();
    setDays((prev) =>
      prev.map((d, i) =>
        i === dayIdx
          ? {
              ...d,
              sessions: d.sessions.map((s, si) => (si === sessionIdx ? { ...s, ...patch } : s)),
            }
          : d
      )
    );
  };

  const addCatalogItemToSession = (item: FoodItemOption) => {
    if (!pickerTarget) return;
    const { dayIdx, sessionIdx } = pickerTarget;
    markDirty();
    setDays((prev) =>
      prev.map((d, di) =>
        di !== dayIdx
          ? d
          : {
              ...d,
              sessions: d.sessions.map((s, si) => {
                if (si !== sessionIdx) return s;
                if (s.items.some((x) => x.foodItemId === item.id)) return s;
                return {
                  ...s,
                  items: [
                    ...s.items,
                    {
                      foodItemId: item.id,
                      customName: null,
                      customCategoryName: null,
                      label: item.gujaratiName || item.englishName || "Item",
                      orderIndex: s.items.length,
                    },
                  ],
                };
              }),
            }
      )
    );
  };

  const addCustomItemToSession = () => {
    if (!pickerTarget || !customItemName.trim()) return;
    const { dayIdx, sessionIdx } = pickerTarget;
    const name = customItemName.trim();
    markDirty();
    setDays((prev) =>
      prev.map((d, di) =>
        di !== dayIdx
          ? d
          : {
              ...d,
              sessions: d.sessions.map((s, si) =>
                si !== sessionIdx
                  ? s
                  : {
                      ...s,
                      items: [
                        ...s.items,
                        {
                          foodItemId: null,
                          customName: name,
                          customCategoryName: "Custom",
                          label: name,
                          orderIndex: s.items.length,
                        },
                      ],
                    }
              ),
            }
      )
    );
    setCustomItemName("");
  };

  const removeSessionItem = (dayIdx: number, sessionIdx: number, itemIdx: number) => {
    markDirty();
    setDays((prev) =>
      prev.map((d, di) =>
        di !== dayIdx
          ? d
          : {
              ...d,
              sessions: d.sessions.map((s, si) =>
                si !== sessionIdx
                  ? s
                  : { ...s, items: s.items.filter((_, ii) => ii !== itemIdx) }
              ),
            }
      )
    );
  };

  const filteredCatalog = useMemo(() => {
    const q = foodSearch.trim().toLowerCase();
    if (!q) return foodCatalog.slice(0, 60);
    return foodCatalog
      .filter(
        (f) =>
          f.gujaratiName.toLowerCase().includes(q) ||
          (f.englishName || "").toLowerCase().includes(q) ||
          (f.category?.name || "").toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [foodCatalog, foodSearch]);

  const submitEvent = async (
    clientResolution?: "use_existing" | "update_name" | "create_new"
  ) => {
    if (mode === "create" && !clientName.trim()) {
      showToast("Customer name is required", "error");
      return;
    }
    const validDays = days.filter((d) => Boolean(d.date));
    if (validDays.length === 0) {
      showToast("Add at least one event date", "error");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        eventNumber: eventNumber.trim(),
        clientId: selectedClientId,
        clientName: clientName.trim(),
        clientContact: clientContact.trim(),
        clientResolution: clientResolution || null,
        quotationId: linkedQuotationId,
        venue: venue.trim(),
        eventAddress: eventAddress.trim(),
        eventType: eventType.trim(),
        status,
        advanceAmount: numericAdvance,
        advanceDate: advanceDate || (numericAdvance > 0 ? new Date().toISOString().slice(0, 10) : ""),
        advanceMethod,
        advanceRef: advanceRef.trim(),
        decorationCharge: Math.max(0, Number(decorationCharge) || 0),
        liveCounterCharge: Math.max(0, Number(liveCounterCharge) || 0),
        otherCharges: Math.max(0, Number(otherCharges) || 0),
        otherChargesNote: otherChargesNote.trim(),
        notes: notes.trim(),
        days: validDays.map((d) => ({
          date: d.date,
          sessions: d.sessions.map((s) => ({
            time: s.time.trim() || "Event",
            guests: Number(s.guests) || 0,
            ratePerPerson: Number(s.ratePerPerson) || 0,
            items: s.items.map((it, idx) => ({
              foodItemId: it.foodItemId,
              customName: it.customName,
              customCategoryName: it.customCategoryName,
              orderIndex: idx,
            })),
          })),
        })),
      };

      const url = mode === "edit" ? `/api/catering-events/${eventId}` : "/api/catering-events";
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
        throw new Error(data.error || "Failed to save catering event");
      }

      setClientConflict(null);
      setDirtyFlag(false);
      setDirty("catering-event-form", false);

      if (Array.isArray(data.capacityWarnings) && data.capacityWarnings.length > 0) {
        showToast(
          `Event saved (Warning: ${data.capacityWarnings[0].date} exceeds daily limit of ${data.capacityWarnings[0].limit})`
        );
      } else {
        showToast(mode === "edit" ? "Catering event updated!" : "Catering event created!");
      }
      router.push(`/catering-events/${data.event.id}`);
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
        Loading catering event...
      </div>
    );
  }

  const activeWarnings = status === "Cancelled" ? [] : capacityWarnings;

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <Link
            href={mode === "edit" && eventId ? `/catering-events/${eventId}` : "/catering-events"}
            className="btn-icon"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-ink">
              {mode === "edit"
                ? `Edit Event ${eventNumber}`
                : linkedQuotationNumber
                ? `New Event from ${linkedQuotationNumber}`
                : "New Catering Event"}
            </h1>
            <p className="text-sm text-ink-secondary">
              Manage dates, sessions, guest counts, menu, status and advance.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => submitEvent()}
          disabled={saving}
          className="btn-primary"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          {saving ? "Saving..." : mode === "edit" ? "Save Changes" : "Create Event"}
        </button>
      </div>

      {/* Daily Capacity Warning */}
      {activeWarnings.length > 0 && (
        <div className="rounded-xl border border-warning-border bg-warning-bg p-4 flex items-start gap-3">
          <AlertTriangle size={20} className="text-warning-fg shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-warning-fg">Daily Catering Capacity Warning</p>
            <p className="text-warning-fg mt-1">
              Your configured limit is <strong>{capacityLimit}</strong> events per day (editable in Settings).{" "}
              {activeWarnings
                .map(
                  (w) =>
                    `${w.date} already has ${w.existingCount} active event${w.existingCount === 1 ? "" : "s"}`
                )
                .join(" · ")}
              . You can still save if you wish to proceed.
            </p>
          </div>
        </div>
      )}

      {/* Customer */}
      <div className="card space-y-4 p-5">
        <div className="flex items-center gap-2 text-ink font-semibold">
          <User size={18} className="text-forest" />
          Customer
        </div>
        {mode === "edit" || linkedQuotationId ? (
          <div className="rounded-xl bg-subtle/50 border border-line p-3 text-sm flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-ink">{clientName}</span>
              {clientContact && <span className="text-ink-secondary ml-3">{clientContact}</span>}
              {linkedQuotationNumber && (
                <span className="ml-3 px-2 py-0.5 rounded bg-forest-soft text-forest text-xs font-mono">
                  From {linkedQuotationNumber}
                </span>
              )}
            </div>
            {selectedClientId && (
              <Link href={`/clients/${selectedClientId}`} className="text-xs text-forest hover:underline">
                View Profile
              </Link>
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
                onFocus={() => {
                  if (clientSuggestions.length > 0) setShowSuggestions(true);
                }}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                className="form-input"
                placeholder="Search or enter customer name"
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
                        if (c.address && !eventAddress) setEventAddress(c.address);
                        setShowSuggestions(false);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-card border-b border-line last:border-0"
                    >
                      <div className="text-sm font-medium text-ink">{c.name}</div>
                      <div className="text-xs text-ink-muted">
                        {c.contact || "No phone"}
                        {c.address ? ` · ${c.address}` : ""}
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {selectedClientId && (
                <p className="text-xs text-success-fg mt-1">
                  Linked to existing customer #{selectedClientId}
                </p>
              )}
            </div>
            <div>
              <label className="form-label">Phone Number</label>
              <input
                type="text"
                value={clientContact}
                onChange={(e) => {
                  markDirty();
                  setClientContact(e.target.value);
                  if (!selectedClientId) searchClients(e.target.value);
                }}
                className="form-input"
                placeholder="e.g. 9876543210"
              />
              <p className="text-[11px] text-ink-muted mt-1">
                Customers are matched by normalised phone number.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Event Details & Status */}
      <div className="card space-y-4 p-5">
        <div className="flex items-center gap-2 text-ink font-semibold">
          <Calendar size={18} className="text-forest" />
          Event Details & Status
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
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
          <div>
            <label className="form-label">Status</label>
            <select
              value={status}
              onChange={(e) => {
                markDirty();
                setStatus(e.target.value);
              }}
              className="form-input"
            >
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label">Event Type</label>
            <input
              type="text"
              value={eventType}
              onChange={(e) => {
                markDirty();
                setEventType(e.target.value);
              }}
              className="form-input"
              placeholder="Wedding, Reception, etc."
            />
          </div>
          <div className="lg:col-span-2">
            <label className="form-label">Venue</label>
            <input
              type="text"
              value={venue}
              onChange={(e) => {
                markDirty();
                setVenue(e.target.value);
              }}
              className="form-input"
              placeholder="Party plot / hall / venue name"
            />
          </div>
          <div className="md:col-span-2">
            <label className="form-label">Event Address</label>
            <input
              type="text"
              value={eventAddress}
              onChange={(e) => {
                markDirty();
                setEventAddress(e.target.value);
              }}
              className="form-input"
              placeholder="Full address"
            />
          </div>
          <div className="md:col-span-2">
            <label className="form-label">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => {
                markDirty();
                setNotes(e.target.value);
              }}
              className="form-input"
              placeholder="Special instructions or event notes"
            />
          </div>
        </div>
      </div>

      {/* Advance Payment */}
      <div className="card space-y-4 p-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-ink font-semibold">
            <IndianRupee size={18} className="text-success-fg" />
            Advance Received
          </div>
          <span className="text-xs text-ink-muted">
            Deducted once on the final bill — never counted twice.
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="form-label">Advance Amount (₹)</label>
            <input
              type="number"
              min="0"
              value={advanceAmount}
              onChange={(e) => {
                markDirty();
                setAdvanceAmount(e.target.value);
              }}
              className="form-input"
            />
          </div>
          <div>
            <label className="form-label">Advance Date</label>
            <input
              type="date"
              value={advanceDate}
              onChange={(e) => {
                markDirty();
                setAdvanceDate(e.target.value);
              }}
              className="form-input"
            />
          </div>
          <div>
            <label className="form-label">Payment Method</label>
            <select
              value={advanceMethod}
              onChange={(e) => {
                markDirty();
                setAdvanceMethod(e.target.value);
              }}
              className="form-input"
            >
              {ADVANCE_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label">Reference / Note</label>
            <input
              type="text"
              value={advanceRef}
              onChange={(e) => {
                markDirty();
                setAdvanceRef(e.target.value);
              }}
              className="form-input"
              placeholder="UPI ref / cheque no."
            />
          </div>
        </div>
      </div>

      {/* Days, Sessions & Menu */}
      <div className="card space-y-4 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-ink font-semibold">
            <Clock size={18} className="text-forest" />
            Dates, Sessions & Menu
          </div>
          <button type="button" onClick={addDay} className="btn-secondary text-sm">
            <Plus size={15} />
            Add Day
          </button>
        </div>

        <div className="space-y-4">
          {days.map((day, dayIdx) => {
            const dayWarn = activeWarnings.find((w) => w.date === day.date);
            return (
              <div
                key={dayIdx}
                className="rounded-xl border border-line bg-sidebar/60 p-4 space-y-4"
              >
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Day {dayIdx + 1}
                    </span>
                    <input
                      type="date"
                      value={day.date}
                      onChange={(e) => updateDayDate(dayIdx, e.target.value)}
                      className="form-input w-auto"
                    />
                    {dayWarn && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-bg text-warning-fg text-xs">
                        <AlertTriangle size={12} />
                        {dayWarn.existingCount}/{dayWarn.limit} events booked
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => addSession(dayIdx)}
                      className="btn-secondary text-xs py-1.5"
                    >
                      <Plus size={14} />
                      Add Session
                    </button>
                    {days.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeDay(dayIdx)}
                        className="btn-icon text-danger-fg hover:text-danger-fg"
                        title="Remove Day"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>

                {day.sessions.map((session, sessionIdx) => (
                  <div
                    key={sessionIdx}
                    className="rounded-lg bg-card border border-line p-3 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="form-label text-xs">Session</label>
                        <input
                          type="text"
                          list={`session-presets-${dayIdx}-${sessionIdx}`}
                          value={session.time}
                          onChange={(e) =>
                            updateSession(dayIdx, sessionIdx, { time: e.target.value })
                          }
                          className="form-input"
                          placeholder="Lunch / Dinner"
                        />
                        <datalist id={`session-presets-${dayIdx}-${sessionIdx}`}>
                          {SESSION_PRESETS.map((p) => (
                            <option key={p} value={p} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="form-label text-xs">Guest Count</label>
                        <input
                          type="number"
                          min="0"
                          value={session.guests}
                          onChange={(e) =>
                            updateSession(dayIdx, sessionIdx, {
                              guests: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="form-input"
                        />
                      </div>
                      <div>
                        <label className="form-label text-xs">Rate / Person (₹)</label>
                        <input
                          type="number"
                          min="0"
                          value={session.ratePerPerson}
                          onChange={(e) =>
                            updateSession(dayIdx, sessionIdx, {
                              ratePerPerson: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="form-input"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-forest">
                          ₹{((session.guests || 0) * (session.ratePerPerson || 0)).toLocaleString("en-IN")}
                        </span>
                        {day.sessions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeSession(dayIdx, sessionIdx)}
                            className="btn-icon text-danger-fg hover:text-danger-fg"
                            title="Remove Session"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Menu items */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-ink-muted flex items-center gap-1.5">
                          <UtensilsCrossed size={13} />
                          Menu ({session.items.length} items)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPickerTarget({ dayIdx, sessionIdx });
                            setFoodSearch("");
                          }}
                          className="text-xs text-forest hover:underline flex items-center gap-1"
                        >
                          <Plus size={13} />
                          Add Menu Items
                        </button>
                      </div>
                      {session.items.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {session.items.map((it, itemIdx) => (
                            <span
                              key={`${it.foodItemId ?? "c"}-${itemIdx}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-card border border-line text-xs text-ink"
                            >
                              {it.label}
                              <button
                                type="button"
                                onClick={() => removeSessionItem(dayIdx, sessionIdx, itemIdx)}
                                className="text-ink-muted hover:text-danger-fg"
                              >
                                <X size={12} />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>

      {/* Extra Charges */}
      <div className="card space-y-4 p-5">
        <div className="text-ink font-semibold">Extra Charges</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="form-label">Decoration (₹)</label>
            <input
              type="number"
              min="0"
              value={decorationCharge}
              onChange={(e) => {
                markDirty();
                setDecorationCharge(e.target.value);
              }}
              className="form-input"
            />
          </div>
          <div>
            <label className="form-label">Live Counter (₹)</label>
            <input
              type="number"
              min="0"
              value={liveCounterCharge}
              onChange={(e) => {
                markDirty();
                setLiveCounterCharge(e.target.value);
              }}
              className="form-input"
            />
          </div>
          <div>
            <label className="form-label">Other Charges (₹)</label>
            <input
              type="number"
              min="0"
              value={otherCharges}
              onChange={(e) => {
                markDirty();
                setOtherCharges(e.target.value);
              }}
              className="form-input"
            />
          </div>
          <div>
            <label className="form-label">Other Charges Note</label>
            <input
              type="text"
              value={otherChargesNote}
              onChange={(e) => {
                markDirty();
                setOtherChargesNote(e.target.value);
              }}
              className="form-input"
              placeholder="Transport, generator, etc."
            />
          </div>
        </div>
      </div>

      {/* Summary footer */}
      <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex flex-wrap gap-6 text-sm">
          <div>
            <div className="text-ink-muted text-xs">Estimated Total</div>
            <div className="text-xl font-bold text-ink">
              ₹{estimatedTotal.toLocaleString("en-IN")}
            </div>
          </div>
          <div>
            <div className="text-ink-muted text-xs">Advance</div>
            <div className="text-xl font-bold text-success-fg">
              ₹{numericAdvance.toLocaleString("en-IN")}
            </div>
          </div>
          <div>
            <div className="text-ink-muted text-xs">Est. Balance</div>
            <div className="text-xl font-bold text-forest">
              ₹{Math.max(0, estimatedTotal - numericAdvance).toLocaleString("en-IN")}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href={mode === "edit" && eventId ? `/catering-events/${eventId}` : "/catering-events"}
            className="btn-secondary"
          >
            Cancel
          </Link>
          <button
            type="button"
            onClick={() => submitEvent()}
            disabled={saving}
            className="btn-primary"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {saving ? "Saving..." : mode === "edit" ? "Save Changes" : "Create Event"}
          </button>
        </div>
      </div>

      {/* Menu Picker Modal */}
      {pickerTarget && (
        <div className="modal-overlay" onClick={() => setPickerTarget(null)}>
          <div className="modal-content max-w-lg space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-ink font-semibold">Add Menu Items</h3>
              <button
                type="button"
                onClick={() => setPickerTarget(null)}
                className="btn-icon !p-1"
              >
                <X size={16} />
              </button>
            </div>

            {/* Custom item */}
            <div className="flex gap-2">
              <input
                type="text"
                value={customItemName}
                onChange={(e) => setCustomItemName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomItemToSession();
                  }
                }}
                className="form-input flex-1"
                placeholder="Add custom menu item..."
              />
              <button type="button" onClick={addCustomItemToSession} className="btn-primary">
                Add
              </button>
            </div>

            {/* Catalog search */}
            {foodMenuAvailable && (
              <>
                <div className="relative">
                  <Search
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                  />
                  <input
                    type="text"
                    value={foodSearch}
                    onChange={(e) => setFoodSearch(e.target.value)}
                    className="form-input pl-9"
                    placeholder="Search food items..."
                  />
                </div>
                <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
                  {filteredCatalog.length === 0 ? (
                    <p className="text-xs text-ink-muted py-4 text-center">No matching food items.</p>
                  ) : (
                    filteredCatalog.map((item) => {
                      const alreadyAdded = days[pickerTarget.dayIdx]?.sessions[
                        pickerTarget.sessionIdx
                      ]?.items.some((x) => x.foodItemId === item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => addCatalogItemToSession(item)}
                          disabled={alreadyAdded}
                          className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between ${
                            alreadyAdded
                              ? "bg-success-bg text-success-fg cursor-default"
                              : "bg-card hover:bg-card text-ink"
                          }`}
                        >
                          <span>
                            {item.gujaratiName}
                            {item.englishName ? ` (${item.englishName})` : ""}
                          </span>
                          <span className="text-xs text-ink-muted">
                            {alreadyAdded ? "Added" : item.category?.name || "+ Add"}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPickerTarget(null)}
                className="btn-secondary"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Client Phone/Name Conflict Modal */}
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
