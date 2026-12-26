"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Search,
  FileText,
  Trash2,
  Eye,
  Plus,
  PenLine,
  Printer,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useBusiness } from "@/components/BusinessContext";
import {
  PageHeader,
  DataTable,
  Input,
  StatusBadge,
  Badge,
  useConfirm,
  type ColumnDef,
} from "@/components/ui";

interface BillListItem {
  id: number;
  billNumber: string;
  billDate: string;
  clientId?: number | null;
  customerName: string;
  customerAddress: string;
  totalAmount: number;
  finalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  paymentStatus: "Paid" | "Partial" | "Unpaid";
  gstEnabled: boolean;
  createdAt: string;
  items: { id: number }[];
}

function formatDate(dateStr: string) {
  if (!dateStr) return "";
  return new Date(dateStr + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function BillsPage() {
  const { activeBusinessId, activeBusiness } = useBusiness();
  const [bills, setBills] = useState<BillListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const { showToast } = useToast();
  const confirm = useConfirm();

  const fetchBills = useCallback(
    async (query: string) => {
      try {
        const params = new URLSearchParams();
        params.set("businessId", String(activeBusinessId));
        if (query) params.set("search", query);
        const res = await fetch(`/api/bills?${params}`);
        const data = await res.json();
        setBills(Array.isArray(data) ? data : []);
      } catch {
        showToast("Failed to load bills", "error");
      }
      setLoading(false);
    },
    [showToast, activeBusinessId]
  );

  useEffect(() => {
    const timer = setTimeout(
      () => {
        fetchBills(search);
      },
      search ? 250 : 0
    );
    return () => clearTimeout(timer);
  }, [search, fetchBills]);

  const deleteBill = useCallback(
    async (id: number, number: string) => {
      const ok = await confirm({
        title: "Delete bill",
        message: `Delete bill ${number}?`,
        confirmLabel: "Delete",
        tone: "danger",
      });
      if (!ok) return;
      try {
        await fetch(`/api/bills/${id}`, { method: "DELETE" });
        showToast("Bill deleted");
        fetchBills(search);
      } catch {
        showToast("Failed to delete bill", "error");
      }
    },
    [confirm, showToast, fetchBills, search]
  );

  const columns: ColumnDef<BillListItem>[] = useMemo(
    () => [
      {
        key: "billNumber",
        header: "Bill No.",
        sortValue: (b) => b.billNumber,
        render: (b) => (
          <Link href={`/bills/${b.id}`} className="font-mono font-semibold text-forest hover:underline">
            {b.billNumber}
          </Link>
        ),
      },
      {
        key: "billDate",
        header: "Date",
        sortValue: (b) => b.billDate,
        render: (b) => <span className="tabular-nums text-ink-secondary">{formatDate(b.billDate)}</span>,
      },
      {
        key: "customer",
        header: "Customer",
        sortValue: (b) => b.customerName,
        render: (b) => (
          <div>
            <div className="flex items-center gap-2">
              <span className="font-medium text-ink">{b.customerName}</span>
              {!b.clientId && (
                <Link
                  href="/clients?tab=unlinked"
                  title="Link this bill to a customer record"
                >
                  <Badge variant="warning">Unlinked</Badge>
                </Link>
              )}
            </div>
            {b.customerAddress && (
              <p className="text-xs text-ink-muted truncate max-w-[200px]">{b.customerAddress}</p>
            )}
          </div>
        ),
      },
      {
        key: "total",
        header: "Total",
        align: "right",
        sortValue: (b) => b.finalAmount,
        render: (b) => (
          <span className="font-semibold text-ink tabular-nums">
            ₹{b.finalAmount.toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "paid",
        header: "Paid",
        align: "right",
        sortValue: (b) => b.paidAmount ?? 0,
        render: (b) => (
          <span className="text-success-fg font-medium tabular-nums">
            ₹{(b.paidAmount ?? 0).toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "pending",
        header: "Pending",
        align: "right",
        sortValue: (b) => b.pendingAmount ?? b.finalAmount,
        render: (b) => (
          <span
            className={`font-semibold tabular-nums ${
              b.pendingAmount > 0 ? "text-warning-fg" : "text-ink-muted"
            }`}
          >
            ₹{(b.pendingAmount ?? b.finalAmount).toLocaleString("en-IN")}
          </span>
        ),
      },
      {
        key: "status",
        header: "Status",
        sortValue: (b) => b.paymentStatus,
        render: (b) => <StatusBadge status={b.paymentStatus || "Unpaid"} />,
      },
      {
        key: "actions",
        header: "Actions",
        align: "right",
        render: (b) => (
          <div className="flex items-center gap-1 justify-end">
            <Link href={`/bills/${b.id}`} className="btn-icon" title="View & Payments">
              <Eye size={15} />
            </Link>
            <Link href={`/bills/${b.id}/edit`} className="btn-icon" title="Edit">
              <PenLine size={14} />
            </Link>
            <button
              type="button"
              className="btn-icon"
              title="Print"
              onClick={() => window.open(`/bills/${b.id}`, "_blank")}
            >
              <Printer size={14} />
            </button>
            <button
              type="button"
              className="btn-icon text-danger-fg hover:!bg-danger-bg"
              title="Delete"
              onClick={() => deleteBill(b.id, b.billNumber)}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ),
      },
    ],
    [deleteBill]
  );

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5">
      <PageHeader
        title="Bills"
        description={`Manage invoices and part payments${activeBusiness ? ` — ${activeBusiness.name}` : ""}`}
        actions={
          <Link href="/bills/new" className="btn-primary btn-sm">
            <Plus size={15} />
            New Bill
          </Link>
        }
      />

      <DataTable
        data={bills}
        columns={columns}
        rowKey={(b) => b.id}
        loading={loading}
        emptyIcon={<FileText size={20} />}
        emptyTitle="No bills found"
        emptyDescription="Create your first bill to start tracking invoices and payments."
        emptyAction={
          <Link href="/bills/new" className="btn-primary btn-sm">
            <Plus size={14} />
            Create Bill
          </Link>
        }
        toolbar={
          <div className="relative w-full sm:max-w-sm">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
            <Input
              className="pl-9 !py-1.5"
              placeholder="Search bill number or customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        }
      />
    </div>
  );
}
