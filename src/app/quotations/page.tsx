"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Search,
  FileText,
  Copy,
  Trash2,
  Eye,
  Plus,
  PenLine,
  Receipt,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useRouter } from "next/navigation";
import { useBusiness } from "@/components/BusinessContext";
import {
  PageHeader,
  DataTable,
  Input,
  Select,
  StatusBadge,
  useConfirm,
  type ColumnDef,
} from "@/components/ui";

interface SessionSummary {
  time: string;
  guests: number;
  ratePerPerson: number;
  _count: { items: number };
}

interface DaySummary {
  date: string;
  sessions: SessionSummary[];
}

interface QuotationListItem {
  id: number;
  quotationNumber: string;
  client: { id: number; name: string; contact: string };
  venue: string;
  eventType: string;
  status: string;
  createdAt: string;
  days: DaySummary[];
}

function formatDate(dateStr: string) {
  if (!dateStr) return "—";
  return new Date(dateStr + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getSessionSummary(q: QuotationListItem) {
  let totalGuests = 0;
  let sessionCount = 0;
  q.days.forEach((d) => {
    d.sessions.forEach((s) => {
      totalGuests += s.guests;
      sessionCount++;
    });
  });
  return { totalGuests, sessionCount };
}

export default function QuotationsPage() {
  const { activeBusinessId, activeBusiness } = useBusiness();
  const [quotations, setQuotations] = useState<QuotationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const { showToast } = useToast();
  const confirm = useConfirm();
  const router = useRouter();

  const fetchQuotations = useCallback(
    async (q: string, st: string) => {
      try {
        const params = new URLSearchParams();
        params.set("businessId", String(activeBusinessId));
        if (q) params.set("search", q);
        if (st) params.set("status", st);
        const res = await fetch(`/api/quotations?${params}`);
        const data = await res.json();
        setQuotations(Array.isArray(data) ? data : []);
      } catch {
        showToast("Failed to load quotations", "error");
      }
      setLoading(false);
    },
    [showToast, activeBusinessId]
  );

  useEffect(() => {
    const timer = setTimeout(
      () => {
        fetchQuotations(search, filterStatus);
      },
      search ? 250 : 0
    );
    return () => clearTimeout(timer);
  }, [search, filterStatus, fetchQuotations]);

  const deleteQuotation = useCallback(
    async (id: number, number: string) => {
      const ok = await confirm({
        title: "Delete quotation",
        message: `Delete quotation ${number}?`,
        confirmLabel: "Delete",
        tone: "danger",
      });
      if (!ok) return;
      try {
        await fetch(`/api/quotations/${id}`, { method: "DELETE" });
        showToast("Quotation deleted");
        fetchQuotations(search, filterStatus);
      } catch {
        showToast("Failed to delete quotation", "error");
      }
    },
    [confirm, showToast, fetchQuotations, search, filterStatus]
  );

  // Match detail page behavior: open the new bill form prefilled from this quotation
  const convertToBill = useCallback(
    (id: number) => {
      router.push(`/bills/new?quotationId=${id}`);
    },
    [router]
  );

  const duplicateQuotation = useCallback(
    async (id: number) => {
      try {
        const res = await fetch(`/api/quotations/${id}`);
        const original = await res.json();

        const payload = {
          businessId: original.businessId || activeBusinessId,
          clientId: original.clientId,
          clientName: original.client.name,
          clientContact: original.client.contact,
          venue: original.venue,
          eventAddress: original.eventAddress,
          eventType: original.eventType,
          notes: original.notes,
          days: original.days.map(
            (d: {
              date: string;
              sessions: {
                time: string;
                guests: number;
                ratePerPerson: number;
                items: { foodItemId: number; orderIndex: number }[];
              }[];
            }) => ({
              date: d.date,
              sessions: d.sessions.map((s) => ({
                time: s.time,
                guests: s.guests,
                ratePerPerson: s.ratePerPerson,
                items: s.items.map((i) => ({
                  foodItemId: i.foodItemId,
                  orderIndex: i.orderIndex,
                })),
              })),
            })
          ),
          decorationCharge: original.decorationCharge,
          decorationItems: original.decorationItems,
          liveCounterCharge: original.liveCounterCharge,
          otherCharges: original.otherCharges,
          otherChargesNote: original.otherChargesNote,
          extraNotes: original.extraNotes,
          terms: original.terms,
          quotationType: original.quotationType,
          showPricingTotal: original.showPricingTotal,
          isDirectTotal: Boolean(original.isDirectTotal),
          directTotal: original.directTotal || 0,
          status: "Draft",
        };

        const createRes = await fetch("/api/quotations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (createRes.ok) {
          showToast("Quotation duplicated");
          fetchQuotations(search, filterStatus);
        }
      } catch {
        showToast("Failed to duplicate quotation", "error");
      }
    },
    [activeBusinessId, showToast, fetchQuotations, search, filterStatus]
  );

  const columns: ColumnDef<QuotationListItem>[] = useMemo(
    () => [
      {
        key: "quotationNumber",
        header: "Quotation #",
        sortValue: (q) => q.quotationNumber,
        render: (q) => (
          <Link
            href={`/quotations/${q.id}`}
            className="font-mono text-sm font-semibold text-forest hover:underline whitespace-nowrap"
          >
            {q.quotationNumber}
          </Link>
        ),
      },
      {
        key: "client",
        header: "Client",
        sortValue: (q) => q.client.name,
        render: (q) => (
          <div>
            <div className="font-medium text-ink">{q.client.name}</div>
            {q.eventType && <div className="text-xs text-ink-muted">{q.eventType}</div>}
          </div>
        ),
      },
      {
        key: "date",
        header: "Event Date",
        sortValue: (q) => q.days[0]?.date || "",
        render: (q) =>
          q.days.length > 0 ? (
            <div className="text-sm tabular-nums space-y-0.5 whitespace-nowrap">
              {q.days.map((d, i) => (
                <div key={i}>{formatDate(d.date)}</div>
              ))}
            </div>
          ) : (
            <span className="text-ink-muted">—</span>
          ),
      },
      {
        key: "sessions",
        header: "Sessions",
        align: "center",
        sortValue: (q) => getSessionSummary(q).sessionCount,
        render: (q) => <span className="tabular-nums">{getSessionSummary(q).sessionCount}</span>,
      },
      {
        key: "guests",
        header: "Total Guests",
        align: "right",
        sortValue: (q) => getSessionSummary(q).totalGuests,
        render: (q) => <span className="tabular-nums">{getSessionSummary(q).totalGuests}</span>,
      },
      {
        key: "status",
        header: "Status",
        sortValue: (q) => q.status,
        render: (q) => <StatusBadge status={q.status} />,
      },
      {
        key: "actions",
        header: "Actions",
        align: "right",
        render: (q) => (
          <div className="flex items-center gap-1 justify-end">
            <button
              type="button"
              onClick={() => convertToBill(q.id)}
              className="btn-icon text-farmhouse hover:!bg-farmhouse-soft"
              title="Convert to Bill"
              aria-label={`Convert ${q.quotationNumber} to bill`}
            >
              <Receipt size={15} />
            </button>
            <Link href={`/quotations/${q.id}/edit`} className="btn-icon" title="Edit">
              <PenLine size={14} />
            </Link>
            <Link href={`/quotations/${q.id}`} className="btn-icon" title="View">
              <Eye size={15} />
            </Link>
            <button
              type="button"
              onClick={() => duplicateQuotation(q.id)}
              className="btn-icon"
              title="Duplicate"
            >
              <Copy size={14} />
            </button>
            <button
              type="button"
              onClick={() => deleteQuotation(q.id, q.quotationNumber)}
              className="btn-icon text-danger-fg hover:!bg-danger-bg"
              title="Delete"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ),
      },
    ],
    [convertToBill, duplicateQuotation, deleteQuotation]
  );

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5">
      <PageHeader
        title="Quotations"
        description={`Manage all quotations${activeBusiness ? ` — ${activeBusiness.name}` : ""} (${quotations.length} total)`}
        actions={
          <Link href="/quotations/new" className="btn-primary btn-sm">
            <Plus size={15} />
            New Quotation
          </Link>
        }
      />

      <DataTable
        data={quotations}
        columns={columns}
        rowKey={(q) => q.id}
        loading={loading}
        emptyIcon={<FileText size={20} />}
        emptyTitle="No quotations found"
        emptyDescription={
          search || filterStatus
            ? "Try adjusting your search or status filter."
            : "Create your first quotation to get started."
        }
        emptyAction={
          !search && !filterStatus ? (
            <Link href="/quotations/new" className="btn-primary btn-sm">
              <Plus size={14} />
              Create Quotation
            </Link>
          ) : undefined
        }
        toolbar={
          <div className="flex flex-wrap items-center gap-2.5 w-full">
            <div className="relative flex-1 min-w-[200px] sm:max-w-sm">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 !py-1.5"
                placeholder="Search number, client, or venue..."
              />
            </div>
            <Select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="!w-auto min-w-[150px] !py-1.5"
            >
              <option value="">All Status</option>
              <option value="Draft">Draft</option>
              <option value="Sent">Sent</option>
              <option value="Accepted">Accepted</option>
              <option value="Rejected">Rejected</option>
            </Select>
          </div>
        }
      />
    </div>
  );
}
