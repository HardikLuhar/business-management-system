"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useBusiness } from "@/components/BusinessContext";
import { useAppConfig } from "@/components/AppConfigContext";
import { PageHeader, Badge, Tabs, EmptyState, Skeleton } from "@/components/ui";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Users,
  MapPin,
  Clock,
  ArrowUpRight,
  CalendarOff,
} from "lucide-react";

interface CalendarItem {
  id: string;
  kind: "catering_event" | "catering_quotation" | "farmhouse_event" | "farmhouse_blocked";
  businessId: 1 | 2;
  businessSlug: "catering" | "farmhouse";
  businessLabel: "Catering" | "Farmhouse";
  date: string;
  startDate: string;
  endDate: string;
  refNumber: string;
  title: string;
  subtitle: string;
  status: string;
  isTentative: boolean;
  totalGuests: number;
  href: string;
  sessions?: { time: string; guests: number }[];
}

function getMonthDays(year: number, monthIndex: number) {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  return { firstDay, daysInMonth };
}

function getItemChipClass(item: CalendarItem): string {
  if (item.kind === "farmhouse_blocked") {
    return "bg-warning-bg text-warning-fg border border-warning-border";
  }
  if (item.businessSlug === "farmhouse") {
    return item.isTentative
      ? "bg-farmhouse-soft/60 text-farmhouse border border-dashed border-farmhouse/60"
      : "bg-farmhouse-soft text-farmhouse border border-[#bddcd7]";
  }
  return item.isTentative
    ? "bg-forest-soft/60 text-forest border border-dashed border-forest/60"
    : "bg-forest-soft text-forest border border-[#cbd8ce]";
}

export default function EventCalendarPage() {
  const router = useRouter();
  const { forceSetBusinessId } = useBusiness();
  const { config } = useAppConfig();

  const bothEnabled = config.cateringEnabled && config.farmhouseEnabled;

  const [month, setMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [scope, setScope] = useState<"all" | "catering" | "farmhouse">("all");
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string>("");

  const effectiveScope = bothEnabled ? scope : config.farmhouseEnabled ? "farmhouse" : "catering";

  useEffect(() => {
    let active = true;
    fetch(`/api/calendar?month=${month}&scope=${effectiveScope}`)
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data) => {
        if (!active) return;
        setItems(Array.isArray(data.items) ? data.items : []);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month, effectiveScope]);

  const [year, mon] = month.split("-").map(Number);
  const { firstDay, daysInMonth } = getMonthDays(year, mon - 1);
  const monthLabel = new Date(year, mon - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const shiftMonth = (delta: number) => {
    const d = new Date(year, mon - 1 + delta, 1);
    setLoading(true);
    setSelectedDate("");
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };

  const itemsByDate = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const it of items) {
      const list = map.get(it.date) || [];
      list.push(it);
      map.set(it.date, list);
    }
    return map;
  }, [items]);

  const uniqueMonthItems = useMemo(() => {
    const seen = new Set<string>();
    const out: CalendarItem[] = [];
    for (const it of items) {
      const key =
        it.kind === "farmhouse_event" || it.kind === "farmhouse_blocked"
          ? `${it.kind}-${it.refNumber}-${it.startDate}-${it.endDate}-${it.title}`
          : it.id;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(it);
    }
    return out;
  }, [items]);

  const selectedItems = selectedDate ? itemsByDate.get(selectedDate) || [] : uniqueMonthItems;

  const openRecord = (item: CalendarItem) => {
    forceSetBusinessId(item.businessId);
    router.push(item.href);
  };

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5">
      <PageHeader
        title="Calendar"
        description={
          bothEnabled
            ? "Unified schedule for Catering and Farmhouse (rejected and cancelled hidden)."
            : config.farmhouseEnabled
            ? "Farmhouse bookings and blocked property dates."
            : "Catering events and pending quotations."
        }
        actions={
          <div className="flex items-center gap-2.5 flex-wrap">
            {bothEnabled && (
              <Tabs
                variant="segmented"
                active={scope}
                onChange={(next) => {
                  setLoading(true);
                  setScope(next);
                }}
                items={[
                  { key: "all", label: "All" },
                  { key: "catering", label: "Catering" },
                  { key: "farmhouse", label: "Farmhouse" },
                ]}
              />
            )}

            <div className="inline-flex items-center rounded-lg bg-card border border-line p-0.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="btn-icon !p-1.5"
                aria-label="Previous month"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="px-3 text-sm font-medium text-ink min-w-[136px] text-center tabular-nums">
                {monthLabel}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="btn-icon !p-1.5"
                aria-label="Next month"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        }
      />

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-secondary">
        {config.cateringEnabled && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-forest-soft border border-[#cbd8ce]" />
              Catering (Confirmed)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-forest-soft/60 border border-dashed border-forest/60" />
              Catering (Tentative / Quote)
            </span>
          </>
        )}
        {config.farmhouseEnabled && (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-farmhouse-soft border border-[#bddcd7]" />
              Farmhouse (Confirmed)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-farmhouse-soft/60 border border-dashed border-farmhouse/60" />
              Farmhouse (Tentative)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-warning-bg border border-warning-border" />
              Blocked Dates
            </span>
          </>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 card p-5 space-y-3">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-[360px] w-full" />
          </div>
          <div className="card p-5 space-y-3">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {/* Month Grid */}
          <div className="lg:col-span-2 card overflow-hidden">
            <div className="overflow-x-auto">
              <div className="min-w-[540px]">
                <div className="grid grid-cols-7 border-b border-line bg-sidebar">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                    <div
                      key={d}
                      className="py-2 text-center text-xs font-medium text-ink-muted border-r last:border-r-0 border-line"
                    >
                      {d}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {Array.from({ length: firstDay }, (_, i) => (
                    <div
                      key={`empty-${i}`}
                      className="min-h-[88px] bg-subtle/35 border-r border-b border-line"
                    />
                  ))}
                  {Array.from({ length: daysInMonth }, (_, i) => {
                    const dayNum = i + 1;
                    const dateStr = `${month}-${String(dayNum).padStart(2, "0")}`;
                    const dayItems = itemsByDate.get(dateStr) || [];
                    const isSelected = selectedDate === dateStr;
                    const isToday = dateStr === todayStr;

                    return (
                      <button
                        key={dateStr}
                        type="button"
                        onClick={() => setSelectedDate(dateStr === selectedDate ? "" : dateStr)}
                        className={`min-h-[88px] p-1.5 border-r border-b border-line text-left flex flex-col justify-start transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-forest-soft/65 ring-1 ring-inset ring-forest"
                            : "bg-card hover:bg-subtle/40"
                        }`}
                      >
                        <div className="flex items-center justify-between w-full mb-1">
                          <span
                            className={`text-xs font-medium tabular-nums ${
                              isToday
                                ? "bg-forest text-white w-5 h-5 rounded-full flex items-center justify-center font-semibold"
                                : "text-ink-secondary px-0.5"
                            }`}
                          >
                            {dayNum}
                          </span>
                          {dayItems.length > 0 && (
                            <span className="text-[10px] text-ink-muted tabular-nums pr-0.5">
                              {dayItems.length}
                            </span>
                          )}
                        </div>
                        <div className="space-y-0.5 w-full">
                          {dayItems.slice(0, 3).map((it) => (
                            <div
                              key={it.id}
                              className={`text-[10px] font-medium truncate px-1.5 py-0.5 rounded ${getItemChipClass(it)}`}
                              title={`${it.businessLabel}: ${it.title} (${it.status})`}
                            >
                              {it.kind === "farmhouse_blocked" ? `Blocked: ${it.title}` : it.title}
                            </div>
                          ))}
                          {dayItems.length > 3 && (
                            <div className="text-[10px] text-ink-muted px-1 font-medium">
                              +{dayItems.length - 3} more
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Agenda Panel */}
          <aside className="card overflow-hidden">
            <div className="px-4 py-3.5 border-b border-line flex items-center justify-between gap-2 bg-sidebar/60">
              <div className="flex items-center gap-2 min-w-0">
                <CalendarDays size={16} className="text-forest shrink-0" />
                <h2 className="text-sm font-semibold text-ink truncate">
                  {selectedDate
                    ? new Date(selectedDate + "T00:00:00").toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })
                    : `${monthLabel} (${uniqueMonthItems.length})`}
                </h2>
              </div>
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate("")}
                  className="text-xs font-medium text-forest hover:underline shrink-0 cursor-pointer"
                >
                  Show all
                </button>
              )}
            </div>

            {selectedItems.length === 0 ? (
              <EmptyState
                title="No bookings found"
                description={
                  selectedDate
                    ? "No events or blocked dates on this day."
                    : `No bookings recorded in ${monthLabel}.`
                }
                className="py-10"
              />
            ) : (
              <div className="divide-y divide-line max-h-[540px] overflow-y-auto">
                {selectedItems.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => openRecord(it)}
                    className="w-full text-left px-4 py-3.5 hover:bg-subtle/45 transition-colors group cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <Badge
                        variant={
                          it.kind === "farmhouse_blocked"
                            ? "warning"
                            : it.businessSlug === "farmhouse"
                            ? "farmhouse"
                            : "catering"
                        }
                      >
                        {it.businessLabel}
                      </Badge>
                      <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted group-hover:text-forest transition-colors">
                        {it.status}
                        <ArrowUpRight size={12} />
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {it.kind === "farmhouse_blocked" && (
                        <CalendarOff size={13} className="text-warning-fg shrink-0" />
                      )}
                      <h3 className="text-sm font-semibold text-ink truncate">{it.title}</h3>
                    </div>

                    <div className="text-xs text-ink-muted mt-0.5 flex items-center gap-2 flex-wrap tabular-nums">
                      <span className="font-mono text-[11px]">{it.refNumber}</span>
                      <span>
                        {it.startDate === it.endDate
                          ? it.startDate
                          : `${it.startDate} → ${it.endDate}`}
                      </span>
                    </div>

                    {(it.subtitle || it.totalGuests > 0) && (
                      <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-ink-secondary">
                        {it.subtitle && (
                          <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                            <MapPin size={11} className="shrink-0" /> {it.subtitle}
                          </span>
                        )}
                        {it.totalGuests > 0 && (
                          <span className="inline-flex items-center gap-1 font-medium text-forest tabular-nums">
                            <Users size={11} /> {it.totalGuests}
                          </span>
                        )}
                      </div>
                    )}

                    {it.sessions && it.sessions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {it.sessions.map((s, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-subtle border border-line text-ink-secondary tabular-nums"
                          >
                            <Clock size={10} /> {s.time} ({s.guests})
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
