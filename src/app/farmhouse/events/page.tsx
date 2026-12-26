"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, CalendarCheck2, Home, Calendar, Shield, Receipt } from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { useBusiness } from "@/components/BusinessContext";
import {
  PageHeader,
  Input,
  Select,
  StatusBadge,
  Badge,
  EmptyState,
  Skeleton,
} from "@/components/ui";

interface FHEventRow {
  id: number;
  eventNumber: string;
  status: string;
  checkInDate: string;
  checkOutDate: string;
  guests: number;
  totalAmount: number;
  advanceAmount: number;
  client: { name: string; contact: string };
  property: { name: string };
  securityDeposits: { id: number; depositAmount: number; status: string }[];
  bills: { id: number; billNumber: string }[];
}

export default function FarmhouseEventsPage() {
  const { canWrite } = useAuth();
  const { forceSetBusinessId } = useBusiness();
  const [events, setEvents] = useState<FHEventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  useEffect(() => {
    forceSetBusinessId(2);
    let active = true;
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (statusFilter) params.set("status", statusFilter);
    fetch(`/api/farmhouse/events?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.events) setEvents(data.events);
        if (active) setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, statusFilter, forceSetBusinessId]);

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Farmhouse Events"
        description="Manage bookings, check-in/out, advances, refundable security deposits, and bills."
        actions={
          canWrite ? (
            <Link href="/farmhouse/events/new" className="btn-primary btn-sm">
              <Plus size={15} /> New Event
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
            placeholder="Search event no., customer, property..."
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
          <option value="Checked-in">Checked-in</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </Select>
      </div>

      {loading ? (
        <div className="card p-5 space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : events.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<CalendarCheck2 size={20} />}
            title="No farmhouse events found"
            description="Create a booking directly or from an accepted farmhouse quotation."
            action={
              canWrite ? (
                <Link href="/farmhouse/events/new" className="btn-primary btn-sm">
                  <Plus size={14} /> Create First Event
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="card overflow-hidden divide-y divide-line">
          {events.map((ev) => {
            const dep = ev.securityDeposits[0];
            return (
              <Link
                key={ev.id}
                href={`/farmhouse/events/${ev.id}`}
                className="px-5 py-4 hover:bg-subtle/40 transition-colors flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-semibold text-farmhouse">{ev.eventNumber}</span>
                    <StatusBadge status={ev.status} />
                    {dep && (
                      <Badge variant="farmhouse">
                        <Shield size={11} /> Deposit: {dep.status}
                      </Badge>
                    )}
                    {ev.bills.length > 0 && (
                      <Badge variant="success">
                        <Receipt size={11} /> Billed
                      </Badge>
                    )}
                  </div>
                  <div className="text-sm font-semibold text-ink">{ev.client.name}</div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted tabular-nums">
                    <span className="inline-flex items-center gap-1"><Home size={12} /> {ev.property.name}</span>
                    <span className="inline-flex items-center gap-1"><Calendar size={12} /> {ev.checkInDate} → {ev.checkOutDate}</span>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-xs text-ink-muted">Total / Advance</div>
                  <div className="text-base font-semibold text-ink">₹{ev.totalAmount.toLocaleString("en-IN")}</div>
                  <div className="text-xs text-success-fg">Adv: ₹{ev.advanceAmount.toLocaleString("en-IN")}</div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
