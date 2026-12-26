"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Receipt, Search, CalendarCheck2, Plus } from "lucide-react";
import { useBusiness } from "@/components/BusinessContext";
import { useAuth } from "@/components/AuthContext";
import { PageHeader, Input, StatusBadge, EmptyState, Skeleton } from "@/components/ui";

interface FHBillRow {
  id: number;
  billNumber: string;
  billDate: string;
  customerName: string;
  finalAmount: number;
  lessAdvance: number;
  paidAmount: number;
  pendingAmount: number;
  paymentStatus: string;
}

export default function FarmhouseBillsPage() {
  const { forceSetBusinessId } = useBusiness();
  const { canWrite } = useAuth();
  const [bills, setBills] = useState<FHBillRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    forceSetBusinessId(2);
    let active = true;
    const params = new URLSearchParams({ businessId: "2" });
    if (search.trim()) params.set("search", search.trim());
    fetch(`/api/bills?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (active) {
          setBills(Array.isArray(data) ? data : []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, forceSetBusinessId]);

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Farmhouse Bills"
        description="Property rent, facilities, extra charges, discount & tax — security deposits kept separate."
        actions={
          <>
            <Link href="/farmhouse/events" className="btn-secondary btn-sm">
              <CalendarCheck2 size={14} /> Go to Events
            </Link>
            {canWrite && (
              <Link href="/farmhouse/bills/new" className="btn-primary btn-sm">
                <Plus size={15} /> New Bill
              </Link>
            )}
          </>
        }
      />

      <div className="card px-4 py-3">
        <div className="relative max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
          <Input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 !py-1.5"
            placeholder="Search bill number or customer..."
          />
        </div>
      </div>

      {loading ? (
        <div className="card p-5 space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : bills.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Receipt size={20} />}
            title="No farmhouse bills yet"
            description="Create a bill directly or from a confirmed Farmhouse Event."
            action={
              canWrite ? (
                <Link href="/farmhouse/bills/new" className="btn-primary btn-sm">
                  <Plus size={14} /> New Bill
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="card overflow-hidden divide-y divide-line">
          {bills.map((b) => (
            <Link
              key={b.id}
              href={`/farmhouse/bills/${b.id}`}
              className="px-5 py-4 hover:bg-subtle/40 transition-colors flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-farmhouse">{b.billNumber}</span>
                  <StatusBadge status={b.paymentStatus} />
                </div>
                <div className="text-sm font-semibold text-ink">{b.customerName}</div>
                <div className="text-xs text-ink-muted tabular-nums">{b.billDate}</div>
              </div>
              <div className="text-right tabular-nums">
                <div className="text-base font-semibold text-ink">₹{b.finalAmount.toLocaleString("en-IN")}</div>
                <div className="text-xs text-ink-muted">
                  Paid: ₹{(b.paidAmount || 0).toLocaleString("en-IN")} · Pending: ₹{(b.pendingAmount || 0).toLocaleString("en-IN")}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
