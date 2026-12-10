"use client";

import { useEffect, useState, useCallback } from "react";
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
import { GujaratiTextInput } from "@/components/GujaratiTextInput";

interface BillListItem {
  id: number;
  billNumber: string;
  billDate: string;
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

export default function BillsPage() {
  const [bills, setBills] = useState<BillListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const { showToast } = useToast();

  const fetchBills = useCallback(async (query: string) => {
    try {
      const params = new URLSearchParams();
      if (query) params.set("search", query);
      const res = await fetch(`/api/bills?${params}`);
      const data = await res.json();
      setBills(Array.isArray(data) ? data : []);
    } catch {
      showToast("Failed to load bills", "error");
    }
    setLoading(false);
  }, [showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBills(search);
    }, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [search, fetchBills]);

  const deleteBill = async (id: number, number: string) => {
    if (!confirm(`Delete bill ${number}?`)) return;
    try {
      await fetch(`/api/bills/${id}`, { method: "DELETE" });
      showToast("Bill deleted!");
      fetchBills(search);
    } catch {
      showToast("Failed to delete", "error");
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-2 h-8 rounded-full bg-gradient-to-b from-cyan-400 to-cyan-600" />
            <h1 className="text-2xl font-bold text-white">Bills / Invoices</h1>
          </div>
          <p className="text-surface-200 ml-5 text-sm">
            Manage and track all your bills and payments
          </p>
        </div>
        <Link href="/bills/new" className="btn-primary">
          <Plus size={16} />
          New Bill
        </Link>
      </div>

      <div className="glass-card p-4 mb-6">
        <div className="flex items-center gap-4">
          <GujaratiTextInput
            wrapperClassName="relative flex-1"
            leadingIcon={<Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-200" />}
            className="form-input pl-9"
            placeholder="Search by bill number or customer..."
            value={search}
            onValueChange={setSearch}
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-surface-200">Loading bills...</div>
      ) : bills.length === 0 ? (
        <div className="empty-state glass-card">
          <FileText size={48} className="mx-auto mb-4 text-surface-300" />
          <h3 className="text-lg font-semibold text-white mb-2">No bills found</h3>
          <p className="text-surface-200 mb-4">Create your first bill to get started</p>
          <Link href="/bills/new" className="btn-primary inline-flex">
            <Plus size={16} />
            Create Bill
          </Link>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <table className="data-table">
            <thead>
              <tr>
                <th>Bill No.</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Pending</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {bills.map((bill) => (
                <tr key={bill.id}>
                  <td>
                    <span className="font-mono font-semibold text-brand-400">
                      {bill.billNumber}
                    </span>
                  </td>
                  <td className="text-surface-100">{formatDate(bill.billDate)}</td>
                  <td>
                    <div>
                      <p className="font-medium text-white">{bill.customerName}</p>
                      {bill.customerAddress && (
                        <p className="text-xs text-surface-200 truncate max-w-[180px]">
                          {bill.customerAddress}
                        </p>
                      )}
                    </div>
                  </td>
                  <td>
                    <span className="font-semibold text-white tabular-nums">
                      ₹{bill.finalAmount.toLocaleString("en-IN")}
                    </span>
                  </td>
                  <td className="text-emerald-400 font-medium tabular-nums">
                    ₹{(bill.paidAmount ?? 0).toLocaleString("en-IN")}
                  </td>
                  <td className={`font-semibold tabular-nums ${bill.pendingAmount > 0 ? "text-amber-400" : "text-surface-300"}`}>
                    ₹{(bill.pendingAmount ?? bill.finalAmount).toLocaleString("en-IN")}
                  </td>
                  <td>
                    <span
                      className={`badge text-xs ${
                        bill.paymentStatus === "Paid"
                          ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                          : bill.paymentStatus === "Partial"
                          ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                          : "bg-red-500/15 text-red-400 border border-red-500/30"
                      }`}
                    >
                      {bill.paymentStatus || "Unpaid"}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center gap-1 justify-end">
                      <Link href={`/bills/${bill.id}`} className="btn-icon" title="View & Payments">
                        <Eye size={15} />
                      </Link>
                      <Link href={`/bills/${bill.id}/edit`} className="btn-icon" title="Edit">
                        <PenLine size={15} />
                      </Link>
                      <button
                        className="btn-icon"
                        title="Print"
                        onClick={() => window.open(`/bills/${bill.id}`, "_blank")}
                      >
                        <Printer size={15} />
                      </button>
                      <button
                        className="btn-icon text-red-400 hover:text-red-300"
                        title="Delete"
                        onClick={() => deleteBill(bill.id, bill.billNumber)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
