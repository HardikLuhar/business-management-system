"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Users,
  MapPin,
  Clock,
  ExternalLink,
  Loader2,
} from "lucide-react";

interface CalendarEvent {
  id: number;
  date: string;
  quotationId: number;
  quotationNumber: string;
  clientName: string;
  clientContact: string;
  eventType: string;
  venue: string;
  status: string;
  totalGuests: number;
  sessions: { time: string; guests: number; ratePerPerson: number }[];
}

function getMonthDays(year: number, monthIndex: number) {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  return { firstDay, daysInMonth };
}

export default function EventCalendarPage() {
  const now = new Date();
  const [month, setMonth] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
  );
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string>("");

  useEffect(() => {
    let active = true;
    fetch(`/api/calendar?month=${month}`)
      .then((res) => (res.ok ? res.json() : { events: [] }))
      .then((data) => {
        if (!active) return;
        setEvents(data.events || []);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month]);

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

  // Group events by date
  const eventsByDate = new Map<string, CalendarEvent[]>();
  for (const ev of events) {
    const list = eventsByDate.get(ev.date) || [];
    list.push(ev);
    eventsByDate.set(ev.date, list);
  }

  const totalMonthGuests = events.reduce((sum, e) => sum + e.totalGuests, 0);
  const selectedEvents = selectedDate ? eventsByDate.get(selectedDate) || [] : [];

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-2 h-8 rounded-full bg-gradient-to-b from-violet-400 to-purple-600" />
            <h1 className="text-2xl font-bold text-white">Event Calendar</h1>
          </div>
          <p className="text-surface-200 ml-5 text-sm">
            Booked catering &amp; decoration dates with guest counts
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="glass-card px-4 py-2 flex items-center gap-4 text-sm" style={{ transform: "none" }}>
            <span className="text-surface-200">
              Events: <strong className="text-white">{events.length}</strong>
            </span>
            <span className="text-surface-200">
              Total Guests: <strong className="text-brand-400">{totalMonthGuests.toLocaleString("en-IN")}</strong>
            </span>
          </div>
          <div className="flex items-center gap-1 glass-card p-1.5" style={{ transform: "none" }}>
            <button onClick={() => shiftMonth(-1)} className="btn-icon !p-1.5" title="Previous Month">
              <ChevronLeft size={16} />
            </button>
            <span className="px-3 text-sm font-semibold text-white min-w-[140px] text-center">
              {monthLabel}
            </span>
            <button onClick={() => shiftMonth(1)} className="btn-icon !p-1.5" title="Next Month">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="glass-card p-16 text-center">
          <Loader2 size={28} className="animate-spin mx-auto text-brand-400 mb-2" />
          <p className="text-surface-200 text-sm">Loading calendar...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Calendar Grid */}
          <div className="lg:col-span-2 glass-card p-4" style={{ transform: "none" }}>
            <div className="grid grid-cols-7 gap-1 mb-2 text-center text-xs font-semibold text-surface-300 uppercase">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="py-2">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: firstDay }, (_, i) => (
                <div key={`empty-${i}`} className="min-h-[86px] rounded-xl bg-surface-900/20" />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const dayNum = i + 1;
                const dateStr = `${month}-${String(dayNum).padStart(2, "0")}`;
                const dayEvents = eventsByDate.get(dateStr) || [];
                const dayGuests = dayEvents.reduce((s, e) => s + e.totalGuests, 0);
                const isSelected = selectedDate === dateStr;
                const isToday = dateStr === new Date().toISOString().slice(0, 10);

                return (
                  <button
                    key={dateStr}
                    onClick={() => setSelectedDate(dateStr)}
                    className={`min-h-[86px] p-2 rounded-xl border text-left flex flex-col justify-between transition-all ${
                      isSelected
                        ? "bg-brand-500/20 border-brand-400"
                        : dayEvents.length > 0
                        ? "bg-surface-700/50 border-brand-500/30 hover:border-brand-400/60"
                        : "bg-surface-800/40 border-white/5 hover:border-white/15"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-xs font-bold ${
                          isToday
                            ? "bg-brand-500 text-white w-5 h-5 rounded-full flex items-center justify-center"
                            : "text-surface-100"
                        }`}
                      >
                        {dayNum}
                      </span>
                      {dayGuests > 0 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                          {dayGuests} pax
                        </span>
                      )}
                    </div>
                    <div className="space-y-0.5 mt-1 w-full">
                      {dayEvents.slice(0, 2).map((ev) => (
                        <div
                          key={ev.id}
                          className="text-[10px] truncate px-1.5 py-0.5 rounded bg-brand-500/15 text-brand-200"
                        >
                          {ev.clientName}
                        </div>
                      ))}
                      {dayEvents.length > 2 && (
                        <div className="text-[10px] text-surface-300 px-1">
                          +{dayEvents.length - 2} more
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Date / Month List */}
          <div className="glass-card p-5 space-y-4" style={{ transform: "none" }}>
            <div className="flex items-center gap-2 border-b border-white/5 pb-3">
              <CalendarDays size={18} className="text-brand-400" />
              <h2 className="text-base font-semibold text-white">
                {selectedDate
                  ? new Date(selectedDate + "T00:00:00").toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })
                  : `All Events in ${monthLabel}`}
              </h2>
            </div>

            {selectedDate && selectedEvents.length === 0 ? (
              <div className="text-center py-8 text-surface-300 text-sm">
                <p className="mb-3">No events booked on this date.</p>
                <Link href="/quotations/new" className="btn-primary text-xs inline-flex">
                  Book New Event
                </Link>
              </div>
            ) : (
              <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                {(selectedDate ? selectedEvents : events).map((ev) => (
                  <Link
                    key={ev.id}
                    href={`/quotations/${ev.quotationId}`}
                    className="block rounded-xl p-4 bg-surface-800/60 border border-white/5 hover:border-brand-500/40 transition-all"
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-mono text-xs text-brand-400 font-semibold flex items-center gap-1">
                        {ev.quotationNumber}
                        <ExternalLink size={11} />
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-600 text-surface-100">
                        {ev.status}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-white">{ev.clientName}</h3>
                    {!selectedDate && (
                      <p className="text-xs text-surface-200 mt-0.5">
                        {new Date(ev.date + "T00:00:00").toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-surface-200">
                      <span className="flex items-center gap-1 text-emerald-400 font-medium">
                        <Users size={12} /> {ev.totalGuests} guests
                      </span>
                      {ev.venue && (
                        <span className="flex items-center gap-1 truncate max-w-[160px]">
                          <MapPin size={12} /> {ev.venue}
                        </span>
                      )}
                    </div>
                    {ev.sessions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {ev.sessions.map((s, idx) => (
                          <span
                            key={idx}
                            className="text-[10px] px-2 py-0.5 rounded bg-surface-700 text-surface-200 flex items-center gap-1"
                          >
                            <Clock size={10} /> {s.time} ({s.guests})
                          </span>
                        ))}
                      </div>
                    )}
                  </Link>
                ))}
                {!selectedDate && events.length === 0 && (
                  <p className="text-center py-8 text-surface-300 text-sm">
                    No events booked for {monthLabel}.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
