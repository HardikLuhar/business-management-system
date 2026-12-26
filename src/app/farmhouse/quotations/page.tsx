"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, FileText, Home, Calendar, Users } from "lucide-react";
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

interface FHQuoteRow {
  id: number;
  quotationNumber: string;
  status: string;
  checkInDate: string;
  checkOutDate: string;
  guests: number;
  totalAmount: number;
  client: { name: string; contact: string };
  property: { name: string };
  events: { id: number; eventNumber: string }[];
}

export default function FarmhouseQuotationsPage() {
  const { canWrite } = useAuth();
  const { forceSetBusinessId } = useBusiness();
  const [quotations, setQuotations] = useState<FHQuoteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  useEffect(() => {
    forceSetBusinessId(2);
    let active = true;
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (statusFilter) params.set("status", statusFilter);
    fetch(`/api/farmhouse/quotations?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.quotations) setQuotations(data.quotations);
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
        title="Farmhouse Quotations"
        description="Stay quotes with availability checks, facilities, discount, and tax."
        actions={
          canWrite ? (
            <Link href="/farmhouse/quotations/new" className="btn-primary btn-sm">
              <Plus size={15} />
              New Quotation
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
            placeholder="Search quote no., customer, property..."
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="!w-auto min-w-[150px] !py-1.5"
        >
          <option value="">All Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Sent">Sent</option>
          <option value="Accepted">Accepted</option>
          <option value="Rejected">Rejected</option>
        </Select>
      </div>

      {loading ? (
        <div className="card p-5 space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : quotations.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<FileText size={20} />}
            title="No farmhouse quotations found"
            description="Create a stay quotation with property availability checks."
            action={
              canWrite ? (
                <Link href="/farmhouse/quotations/new" className="btn-primary btn-sm">
                  <Plus size={14} />
                  Create First Quotation
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="card overflow-hidden divide-y divide-line">
          {quotations.map((q) => (
            <Link
              key={q.id}
              href={`/farmhouse/quotations/${q.id}`}
              className="px-5 py-4 hover:bg-subtle/40 transition-colors flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-sm font-semibold text-farmhouse">
                    {q.quotationNumber}
                  </span>
                  <StatusBadge status={q.status} />
                  {q.events.length > 0 && <Badge variant="success">Booked</Badge>}
                </div>
                <div className="text-sm font-semibold text-ink">{q.client.name}</div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Home size={12} /> {q.property.name}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar size={12} /> {q.checkInDate} → {q.checkOutDate}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users size={12} /> {q.guests} guests
                  </span>
                </div>
              </div>
              <div className="text-right tabular-nums">
                <div className="text-xs text-ink-muted">Total</div>
                <div className="text-base font-semibold text-ink">
                  ₹{q.totalAmount.toLocaleString("en-IN")}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
