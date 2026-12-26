"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PenLine,
  Receipt,
  Trash2,
  MapPin,
  Phone,
  Users,
  Loader2,
  UtensilsCrossed,
  FileText,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/components/AuthContext";
import { useBusiness } from "@/components/BusinessContext";
import {
  PageHeader,
  StatusBadge,
  AlertBanner,
  Skeleton,
  ErrorState,
  useConfirm,
} from "@/components/ui";

interface EventItem {
  id: number;
  foodItemId: number | null;
  customName: string | null;
  foodItem?: { gujaratiName: string; englishName: string | null } | null;
}

interface EventSession {
  id: number;
  time: string;
  guests: number;
  ratePerPerson: number;
  items: EventItem[];
}

interface EventDetail {
  id: number;
  eventNumber: string;
  status: string;
  venue: string;
  eventAddress: string;
  eventType: string;
  notes: string;
  advanceAmount: number;
  advanceDate: string;
  advanceMethod: string;
  advanceRef: string;
  decorationCharge: number;
  liveCounterCharge: number;
  otherCharges: number;
  otherChargesNote: string;
  client: { id: number; name: string; contact: string; address: string };
  quotation: { id: number; quotationNumber: string; status: string } | null;
  bills: { id: number; billNumber: string; finalAmount: number; lessAdvance: number }[];
  days: { id: number; date: string; sessions: EventSession[] }[];
}

interface CapacityWarning {
  date: string;
  existingCount: number;
  limit: number;
}

export default function CateringEventDetailPage({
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

  const [event, setEvent] = useState<EventDetail | null>(null);
  const [capacityWarnings, setCapacityWarnings] = useState<CapacityWarning[]>([]);
  const [limit, setLimit] = useState(3);
  const [loading, setLoading] = useState(true);
  const [converting, setConverting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    forceSetBusinessId(1);
    let active = true;
    fetch(`/api/catering-events/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.event) setEvent(data.event);
        if (Array.isArray(data?.capacityWarnings)) setCapacityWarnings(data.capacityWarnings);
        if (typeof data?.maxCateringEventsPerDay === "number") setLimit(data.maxCateringEventsPerDay);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, forceSetBusinessId]);

  const handleStatusChange = async (newStatus: string) => {
    if (!event || updatingStatus) return;
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/catering-events/${event.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update status");
      setEvent((prev) => (prev ? { ...prev, status: newStatus } : prev));
      if (Array.isArray(data.capacityWarnings)) setCapacityWarnings(data.capacityWarnings);
      showToast(`Status updated to ${newStatus}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update status", "error");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleCreateFinalBill = async () => {
    if (!event || converting) return;
    setConverting(true);
    try {
      const res = await fetch(`/api/catering-events/${event.id}/convert-to-bill`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok || !data.bill?.id) {
        throw new Error(data.error || "Failed to create final bill");
      }
      if (data.alreadyExists) {
        showToast(`Bill ${data.bill.billNumber} already exists. Opening it.`);
        router.push(`/bills/${data.bill.id}`);
      } else {
        showToast("Final bill created. Enter your bill number if needed.");
        router.push(`/bills/${data.bill.id}/edit`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to create bill", "error");
      setConverting(false);
    }
  };

  const handleDelete = async () => {
    if (!event || deleting) return;
    const ok = await confirm({
      title: "Delete catering event",
      message: `Delete Catering Event ${event.eventNumber}?`,
      confirmLabel: "Delete event",
      tone: "danger",
    });
    if (!ok) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/catering-events/${event.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete event");
      showToast("Catering event deleted");
      router.push("/catering-events");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to delete event", "error");
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-5 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-5">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="p-6 max-w-lg mx-auto">
        <ErrorState title="Catering event not found" description="This event does not exist or may have been deleted." />
        <div className="mt-4 text-center">
          <Link href="/catering-events" className="btn-primary btn-sm">
            Back to Catering Events
          </Link>
        </div>
      </div>
    );
  }

  const sessionSubtotal = event.days.reduce(
    (acc, d) =>
      acc + d.sessions.reduce((sa, s) => sa + (s.guests || 0) * (s.ratePerPerson || 0), 0),
    0
  );
  const totalEstimated =
    sessionSubtotal +
    (event.decorationCharge || 0) +
    (event.liveCounterCharge || 0) +
    (event.otherCharges || 0);
  const estBalance = Math.max(0, totalEstimated - (event.advanceAmount || 0));

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-5">
      <PageHeader
        title={<span className="font-mono">{event.eventNumber}</span>}
        breadcrumbs={[
          { label: "Catering Events", href: "/catering-events" },
          { label: event.eventNumber },
        ]}
        badge={<StatusBadge status={event.status} />}
        description={`${event.client.name}${event.eventType ? ` · ${event.eventType}` : ""}`}
        actions={
          <>
            {canWrite && (
              <select
                value={event.status}
                onChange={(e) => handleStatusChange(e.target.value)}
                disabled={updatingStatus}
                className="form-select !w-auto !py-1.5 text-xs"
              >
                <option value="Tentative">Tentative</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            )}
            {canWrite && event.bills.length === 0 && event.status !== "Cancelled" && (
              <button
                type="button"
                onClick={handleCreateFinalBill}
                disabled={converting}
                className="btn-primary btn-sm"
              >
                {converting ? <Loader2 size={14} className="animate-spin" /> : <Receipt size={14} />}
                Create Final Bill
              </button>
            )}
            {event.bills.length > 0 && (
              <Link href={`/bills/${event.bills[0].id}`} className="btn-primary btn-sm">
                <Receipt size={14} />
                View Bill {event.bills[0].billNumber}
              </Link>
            )}
            {canWrite && (
              <Link href={`/catering-events/${event.id}/edit`} className="btn-secondary btn-sm">
                <PenLine size={14} />
                Edit
              </Link>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="btn-danger btn-sm"
              >
                <Trash2 size={14} />
                Delete
              </button>
            )}
          </>
        }
      />

      {event.status !== "Cancelled" && capacityWarnings.length > 0 && (
        <AlertBanner tone="warning" title="Capacity warning">
          Daily limit is {limit} active events.{" "}
          {capacityWarnings
            .map((w) => `${w.date} already has ${w.existingCount} other active events`)
            .join(" · ")}
          .
        </AlertBanner>
      )}

      {/* Summary Strip */}
      <div className="card overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-line">
          <div className="px-5 py-4">
            <div className="text-xs font-medium text-ink-muted">Estimated Total</div>
            <div className="text-xl font-semibold text-ink tabular-nums mt-1">
              ₹{totalEstimated.toLocaleString("en-IN")}
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="text-xs font-medium text-ink-muted">Advance Paid</div>
            <div className="text-xl font-semibold text-success-fg tabular-nums mt-1">
              ₹{(event.advanceAmount || 0).toLocaleString("en-IN")}
            </div>
            {event.advanceAmount > 0 && (
              <div className="text-xs text-ink-muted mt-0.5">
                {event.advanceMethod}
                {event.advanceDate ? ` · ${event.advanceDate}` : ""}
                {event.advanceRef ? ` · Ref: ${event.advanceRef}` : ""}
              </div>
            )}
          </div>
          <div className="px-5 py-4">
            <div className="text-xs font-medium text-ink-muted">Est. Balance After Advance</div>
            <div className="text-xl font-semibold text-forest tabular-nums mt-1">
              ₹{estBalance.toLocaleString("en-IN")}
            </div>
            <div className="text-xs text-ink-muted mt-0.5">
              {event.bills.length > 0
                ? `Advance deducted on ${event.bills[0].billNumber}`
                : "Deducted automatically on final bill"}
            </div>
          </div>
        </div>
      </div>

      {/* Customer & Venue */}
      <div className="card p-5 grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-ink-muted">Customer</div>
          <Link href={`/clients/${event.client.id}`} className="text-base font-semibold text-ink hover:text-forest hover:underline">
            {event.client.name}
          </Link>
          {event.client.contact && (
            <div className="text-ink-secondary flex items-center gap-1.5 tabular-nums">
              <Phone size={13} />
              {event.client.contact}
            </div>
          )}
          {event.quotation && (
            <Link
              href={`/quotations/${event.quotation.id}`}
              className="inline-flex items-center gap-1.5 text-forest hover:underline text-xs font-medium mt-1"
            >
              <FileText size={13} />
              Linked Quotation: {event.quotation.quotationNumber}
            </Link>
          )}
        </div>
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-ink-muted">Venue &amp; Notes</div>
          {event.venue ? (
            <div className="text-ink flex items-center gap-1.5 font-medium">
              <MapPin size={14} className="text-forest shrink-0" />
              {event.venue}
            </div>
          ) : (
            <div className="text-ink-muted">No venue specified</div>
          )}
          {event.eventAddress && <div className="text-ink-secondary">{event.eventAddress}</div>}
          {event.notes && <div className="text-ink-muted italic">{event.notes}</div>}
        </div>
      </div>

      {/* Schedule & Menu */}
      <section className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line">
          <h2 className="text-sm font-semibold text-ink">Schedule &amp; Menu</h2>
        </div>
        <div className="p-5 space-y-4">
          {event.days.length === 0 ? (
            <p className="text-sm text-ink-muted">No event dates recorded.</p>
          ) : (
            event.days.map((day) => (
              <div key={day.id} className="rounded-lg border border-line bg-sidebar/50 p-4 space-y-3">
                <div className="text-sm font-semibold text-forest tabular-nums">{day.date}</div>
                {day.sessions.map((s) => (
                  <div key={s.id} className="rounded-lg bg-card border border-line p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="font-semibold text-ink">{s.time}</span>
                      <div className="flex items-center gap-4 text-ink-secondary tabular-nums text-xs sm:text-sm">
                        <span className="inline-flex items-center gap-1">
                          <Users size={13} />
                          {s.guests} guests
                        </span>
                        <span>₹{s.ratePerPerson}/person</span>
                        <span className="font-semibold text-ink">
                          ₹{((s.guests || 0) * (s.ratePerPerson || 0)).toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                    {s.items.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <UtensilsCrossed size={13} className="text-ink-muted mr-0.5 shrink-0" />
                        {s.items.map((it) => (
                          <span
                            key={it.id}
                            className="px-2 py-0.5 rounded-full bg-subtle border border-line text-xs text-ink"
                          >
                            {it.foodItem?.gujaratiName || it.foodItem?.englishName || it.customName || "Item"}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      </section>

      {(event.decorationCharge > 0 || event.liveCounterCharge > 0 || event.otherCharges > 0) && (
        <section className="card p-5 space-y-2 text-sm">
          <h2 className="text-sm font-semibold text-ink mb-2">Extra Charges</h2>
          {event.decorationCharge > 0 && (
            <div className="flex justify-between text-ink-secondary">
              <span>Decoration</span>
              <span className="text-ink font-medium tabular-nums">
                ₹{event.decorationCharge.toLocaleString("en-IN")}
              </span>
            </div>
          )}
          {event.liveCounterCharge > 0 && (
            <div className="flex justify-between text-ink-secondary">
              <span>Live Counter</span>
              <span className="text-ink font-medium tabular-nums">
                ₹{event.liveCounterCharge.toLocaleString("en-IN")}
              </span>
            </div>
          )}
          {event.otherCharges > 0 && (
            <div className="flex justify-between text-ink-secondary">
              <span>{event.otherChargesNote || "Other Charges"}</span>
              <span className="text-ink font-medium tabular-nums">
                ₹{event.otherCharges.toLocaleString("en-IN")}
              </span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
