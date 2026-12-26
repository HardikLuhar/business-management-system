"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import {
  Phone,
  Mail,
  MapPin,
  FileText,
  Receipt,
  CreditCard,
  CalendarDays,
} from "lucide-react";
import { PageHeader, Badge, StatusBadge, Skeleton, ErrorState } from "@/components/ui";

interface BusinessBadge {
  id: number;
  name: string;
  slug: string;
}

interface ProfileData {
  client: {
    id: number;
    name: string;
    contact: string;
    altContact: string | null;
    email: string | null;
    address: string;
    notes: string;
  };
  summary: {
    totalQuotations: number;
    totalBills: number;
    totalPayments: number;
    totalBilled: number;
    totalPaid: number;
    pendingDues: number;
  };
  quotations: {
    id: number;
    quotationNumber: string;
    status: string;
    eventType: string;
    venue: string;
    business: BusinessBadge;
    createdAt: string;
  }[];
  bills: {
    id: number;
    billNumber: string;
    billDate: string;
    finalAmount: number;
    paidAmount: number;
    pendingAmount: number;
    paymentStatus: string;
    business: BusinessBadge;
  }[];
  payments: {
    id: number;
    billId: number;
    billNumber: string;
    paymentDate: string;
    amount: number;
    paymentMethod: string;
    referenceNumber: string;
    business: BusinessBadge;
  }[];
  events: {
    id: number;
    label: string;
    date: string;
    status: string;
    href: string;
    business: BusinessBadge;
  }[];
}

function BusinessPill({ business }: { business?: BusinessBadge }) {
  if (!business) return null;
  return (
    <Badge variant={business.slug === "farmhouse" ? "farmhouse" : "catering"}>
      {business.name}
    </Badge>
  );
}

export default function CustomerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`/api/clients/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active) return;
        setData(json);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="p-5 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-5 sm:p-6 lg:p-8 max-w-lg mx-auto">
        <ErrorState
          title="Customer not found"
          description="This customer record does not exist or may have been removed."
        />
        <div className="mt-4 text-center">
          <Link href="/clients" className="btn-primary btn-sm">
            Back to Customers
          </Link>
        </div>
      </div>
    );
  }

  const { client, summary, quotations, bills, payments, events } = data;

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title={client.name}
        breadcrumbs={[
          { label: "Customers", href: "/clients" },
          { label: client.name },
        ]}
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
            {client.contact && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Phone size={13} /> {client.contact}
                {client.altContact ? ` / ${client.altContact}` : ""}
              </span>
            )}
            {client.email && (
              <span className="inline-flex items-center gap-1">
                <Mail size={13} /> {client.email}
              </span>
            )}
            {client.address && (
              <span className="inline-flex items-center gap-1">
                <MapPin size={13} /> {client.address}
              </span>
            )}
          </span>
        }
      />

      {client.notes && (
        <div className="card-subtle px-4 py-2.5 text-xs text-ink-secondary">
          <strong className="text-ink font-medium">Notes:</strong> {client.notes}
        </div>
      )}

      {/* Summary strip */}
      <div className="card overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4">
          <div className="px-5 py-4 border-b border-line lg:border-b-0">
            <div className="text-xs font-medium text-ink-muted">Total Billed</div>
            <div className="text-xl font-semibold text-ink mt-1 tabular-nums">
              ₹{summary.totalBilled.toLocaleString("en-IN")}
            </div>
          </div>
          <div className="px-5 py-4 border-l border-b border-line lg:border-b-0">
            <div className="text-xs font-medium text-ink-muted">Total Paid</div>
            <div className="text-xl font-semibold text-success-fg mt-1 tabular-nums">
              ₹{summary.totalPaid.toLocaleString("en-IN")}
            </div>
          </div>
          <div className="px-5 py-4 lg:border-l lg:border-line">
            <div className="text-xs font-medium text-ink-muted">Pending Dues</div>
            <div
              className={`text-xl font-semibold mt-1 tabular-nums ${
                summary.pendingDues > 0 ? "text-warning-fg" : "text-success-fg"
              }`}
            >
              ₹{summary.pendingDues.toLocaleString("en-IN")}
            </div>
          </div>
          <div className="px-5 py-4 border-l border-line">
            <div className="text-xs font-medium text-ink-muted">Quotations / Bills</div>
            <div className="text-xl font-semibold text-ink mt-1 tabular-nums">
              {summary.totalQuotations} / {summary.totalBills}
            </div>
          </div>
        </div>
      </div>

      {/* Quotations */}
      <section className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line flex items-center gap-2">
          <FileText size={16} className="text-forest" />
          <h2 className="text-sm font-semibold text-ink">Quotations ({quotations.length})</h2>
        </div>
        {quotations.length === 0 ? (
          <p className="px-5 py-6 text-sm text-ink-muted">No quotations for this customer.</p>
        ) : (
          <div className="divide-y divide-line">
            {quotations.map((q) => (
              <div key={q.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-subtle/35 transition-colors">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <Link
                    href={q.business?.slug === "farmhouse" ? `/farmhouse/quotations/${q.id}` : `/quotations/${q.id}`}
                    className="font-mono text-sm font-semibold text-forest hover:underline"
                  >
                    {q.quotationNumber}
                  </Link>
                  <BusinessPill business={q.business} />
                  {(q.eventType || q.venue) && (
                    <span className="text-xs text-ink-muted">{q.eventType || q.venue}</span>
                  )}
                </div>
                <StatusBadge status={q.status} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bills */}
      <section className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line flex items-center gap-2">
          <Receipt size={16} className="text-forest" />
          <h2 className="text-sm font-semibold text-ink">Bills ({bills.length})</h2>
        </div>
        {bills.length === 0 ? (
          <p className="px-5 py-6 text-sm text-ink-muted">No bills for this customer.</p>
        ) : (
          <div className="divide-y divide-line">
            {bills.map((b) => (
              <div key={b.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-subtle/35 transition-colors">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <Link
                    href={b.business?.slug === "farmhouse" ? `/farmhouse/bills/${b.id}` : `/bills/${b.id}`}
                    className="font-mono text-sm font-semibold text-forest hover:underline"
                  >
                    {b.billNumber}
                  </Link>
                  <BusinessPill business={b.business} />
                  <span className="text-xs text-ink-muted tabular-nums">{b.billDate}</span>
                </div>
                <div className="flex items-center gap-3 text-sm tabular-nums">
                  <span className="font-medium text-ink">₹{b.finalAmount.toLocaleString("en-IN")}</span>
                  <span className="text-xs text-warning-fg">
                    Due ₹{b.pendingAmount.toLocaleString("en-IN")}
                  </span>
                  <StatusBadge status={b.paymentStatus} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Payments */}
      <section className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line flex items-center gap-2">
          <CreditCard size={16} className="text-forest" />
          <h2 className="text-sm font-semibold text-ink">Payments ({payments.length})</h2>
        </div>
        {payments.length === 0 ? (
          <p className="px-5 py-6 text-sm text-ink-muted">No recorded part payments yet.</p>
        ) : (
          <div className="divide-y divide-line">
            {payments.map((p) => (
              <div key={p.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-sm hover:bg-subtle/35 transition-colors">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <Link
                    href={p.business?.slug === "farmhouse" ? `/farmhouse/bills/${p.billId}` : `/bills/${p.billId}`}
                    className="font-mono text-sm font-medium text-ink hover:text-forest hover:underline"
                  >
                    {p.billNumber}
                  </Link>
                  <BusinessPill business={p.business} />
                  <span className="text-xs text-ink-muted tabular-nums">
                    {p.paymentDate} · {p.paymentMethod}
                    {p.referenceNumber ? ` · Ref: ${p.referenceNumber}` : ""}
                  </span>
                </div>
                <span className="font-semibold text-success-fg tabular-nums">
                  ₹{p.amount.toLocaleString("en-IN")}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Events */}
      <section className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line flex items-center gap-2">
          <CalendarDays size={16} className="text-forest" />
          <h2 className="text-sm font-semibold text-ink">Events ({events.length})</h2>
        </div>
        {events.length === 0 ? (
          <p className="px-5 py-6 text-sm text-ink-muted">No events linked to this customer yet.</p>
        ) : (
          <div className="divide-y divide-line">
            {events.map((ev) => (
              <div key={`${ev.business.slug}-${ev.id}`} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-subtle/35 transition-colors">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <Link href={ev.href} className="text-sm font-medium text-ink hover:text-forest hover:underline">
                    {ev.label}
                  </Link>
                  <BusinessPill business={ev.business} />
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-ink-muted tabular-nums">{ev.date}</span>
                  <StatusBadge status={ev.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
