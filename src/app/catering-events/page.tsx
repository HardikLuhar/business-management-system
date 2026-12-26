"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  CalendarCheck2,
  MapPin,
  Users,
  AlertTriangle,
  Receipt,
} from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import {
  PageHeader,
  Input,
  Select,
  StatusBadge,
  Badge,
  EmptyState,
  Skeleton,
} from "@/components/ui";

interface EventRow {
  id: number;
  eventNumber: string;
  status: string;
  venue: string;
  eventType: string;
  advanceAmount: number;
  client: { id: number; name: string; contact: string };
  quotation: { id: number; quotationNumber: string } | null;
  bills: { id: number; billNumber: string; finalAmount: number }[];
  days: {
    date: string;
    sessions: { time: string; guests: number; ratePerPerson: number }[];
  }[];
}

export default function CateringEventsPage() {
  const { canWrite } = useAuth();
  const [events, setEvents] = useState<EventRow[]>([]);
  const [maxPerDay, setMaxPerDay] = useState(3);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (search.trim()) params.set("search", search.trim());
    fetch(`/api/catering-events?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.events) setEvents(data.events);
        if (typeof data?.maxCateringEventsPerDay === "number") {
          setMaxPerDay(data.maxCateringEventsPerDay);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, statusFilter]);

  const overbookedDates = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of events) {
      if (ev.status === "Cancelled") continue;
      const uniqueDates = new Set(ev.days.map((d) => d.date).filter(Boolean));
      for (const dt of uniqueDates) {
        counts.set(dt, (counts.get(dt) || 0) + 1);
      }
    }
    return new Set(
      Array.from(counts.entries())
        .filter(([, count]) => count > maxPerDay)
        .map(([dt]) => dt)
    );
  }, [events, maxPerDay]);

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Catering Events"
        description={`Daily capacity limit: ${maxPerDay} active events/day (editable in Settings).`}
        actions={
          canWrite ? (
            <Link href="/catering-events/new" className="btn-primary btn-sm">
              <Plus size={15} />
              New Event
            </Link>
          ) : undefined
        }
      />

      <div className="card px-4 py-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] sm:max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
          <Input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 !py-1.5"
            placeholder="Search event no., customer, phone, venue..."
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="!w-auto min-w-[150px] !py-1.5"
        >
          <option value="">All Statuses</option>
          <option value="Tentative">Tentative</option>
          <option value="Confirmed">Confirmed</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </Select>
      </div>

      {loading ? (
        <div className="card p-5 space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : events.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<CalendarCheck2 size={20} />}
            title="No catering events found"
            description="Create a catering event directly or from an accepted quotation."
            action={
              canWrite ? (
                <Link href="/catering-events/new" className="btn-primary btn-sm">
                  <Plus size={14} />
                  Create First Event
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="card overflow-hidden divide-y divide-line">
          {events.map((ev) => {
            const dates = ev.days.map((d) => d.date).filter(Boolean);
            const dateLabel =
              dates.length === 0
                ? "No date"
                : dates.length === 1
                ? dates[0]
                : `${dates[0]} → ${dates[dates.length - 1]}`;
            const maxGuests = ev.days.reduce(
              (acc, d) => Math.max(acc, ...d.sessions.map((s) => s.guests || 0), 0),
              0
            );
            const isOverbooked =
              ev.status !== "Cancelled" && dates.some((dt) => overbookedDates.has(dt));

            return (
              <Link
                key={ev.id}
                href={`/catering-events/${ev.id}`}
                className="px-5 py-4 hover:bg-subtle/40 transition-colors flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-[220px]">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-semibold text-forest">
                      {ev.eventNumber}
                    </span>
                    <StatusBadge status={ev.status} />
                    {isOverbooked && (
                      <Badge variant="warning">
                        <AlertTriangle size={11} />
                        Over daily limit
                      </Badge>
                    )}
                    {ev.bills.length > 0 && (
                      <Badge variant="success">
                        <Receipt size={11} />
                        Billed
                      </Badge>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-ink">
                    {ev.client.name}
                    {ev.eventType && (
                      <span className="text-ink-muted font-normal ml-2">· {ev.eventType}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted tabular-nums">
                    <span>{dateLabel}</span>
                    {ev.venue && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} />
                        {ev.venue}
                      </span>
                    )}
                    {maxGuests > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Users size={12} />
                        Up to {maxGuests} guests
                      </span>
                    )}
                    {ev.quotation && (
                      <span className="font-mono">Q: {ev.quotation.quotationNumber}</span>
                    )}
                  </div>
                </div>

                <div className="text-right tabular-nums">
                  <div className="text-xs text-ink-muted">Advance Paid</div>
                  <div className="text-base font-semibold text-success-fg">
                    ₹{(ev.advanceAmount || 0).toLocaleString("en-IN")}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
