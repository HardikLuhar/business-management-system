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

interface BillListItem {
  id: number;
  billNumber: string;
  billDate: string;
  customerName: string;
  customerAddress: string;
  totalAmount: number;
  finalAmount: number;
  gstEnabled: boolean;
  createdAt: string;
  items: { id: number }[];
}

export default function BillsPage() {
  const [bills, setBills] = useState<BillListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const { showToast } = useToast();

  const fetchBills = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      const res = await fetch(`/api/bills?${params}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch");
      }
      setBills(Array.isArray(data) ? data : []);
    } catch {
      showToast("Failed to load bills", "error");
      setBills([]);
    }
    setLoading(false);
  }, [search, showToast]);

  useEffect(() => {
    fetchBills();
  }, [fetchBills]);

  useEffect(() => {
    const timer = setTimeout(() => fetchBills(), 300);
    return () => clearTimeout(timer);
  }, [search, fetchBills]);

  const deleteBill = async (id: number, number: string) => {
    if (!confirm(`Delete bill ${number}?`)) return;
    try {
      await fetch(`/api/bills/${id}`, { method: "DELETE" });
      showToast("Bill deleted!");
      fetchBills();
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
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-2 h-8 rounded-full bg-gradient-to-b from-cyan-400 to-cyan-600" />
            <h1 className="text-2xl font-bold text-white">Bills / Invoices</h1>
          </div>
          <p className="text-surface-200 ml-5 text-sm">
            Manage and track all your bills
          </p>
        </div>
        <Link href="/bills/new" className="btn-primary">
          <Plus size={16} />
          New Bill
        </Link>
      </div>

      {/* Search + Filter */}
      <div className="glass-card p-4 mb-6">
        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-200"
            />
            <input
              className="form-input pl-9"
              placeholder="Search by bill number or customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Bills List */}
      {loading ? (
        <div className="text-center py-12 text-surface-200">
          Loading bills...
        </div>
      ) : bills.length === 0 ? (
        <div className="empty-state glass-card">
          <FileText
            size={48}
            className="mx-auto mb-4 text-surface-300"
          />
          <h3 className="text-lg font-semibold text-white mb-2">
            No bills found
          </h3>
          <p className="text-surface-200 mb-4">
            Create your first bill to get started
          </p>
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
                <th>Items</th>
                <th>Amount</th>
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
                  <td className="text-surface-100">
                    {formatDate(bill.billDate)}
                  </td>
                  <td>
                    <div>
                      <p className="font-medium text-white">
                        {bill.customerName}
                      </p>
                      {bill.customerAddress && (
                        <p className="text-xs text-surface-200 truncate max-w-[200px]">
                          {bill.customerAddress}
                        </p>
                      )}
                    </div>
                  </td>
                  <td className="text-surface-100">{bill.items.length}</td>
                  <td>
                    <span className="font-semibold text-white">
                      ₹{bill.finalAmount.toLocaleString("en-IN")}
                    </span>
                    {bill.gstEnabled && (
                      <span className="text-xs text-surface-200 ml-1">
                        (incl. GST)
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="flex items-center gap-1 justify-end">
                      <Link
                        href={`/bills/${bill.id}`}
                        className="btn-icon"
                        title="View"
                      >
                        <Eye size={15} />
                      </Link>
                      <Link
                        href={`/bills/${bill.id}/edit`}
                        className="btn-icon"
                        title="Edit"
                      >
                        <PenLine size={15} />
                      </Link>
                      <button
                        className="btn-icon"
                        title="Print"
                        onClick={() => {
                          window.open(`/bills/${bill.id}?print=true`, "_blank");
                        }}
                      >
                        <Printer size={15} />
                      </button>
                      <button
                        className="btn-icon text-red-400 hover:text-red-300"
                        title="Delete"
                        onClick={() =>
                          deleteBill(bill.id, bill.billNumber)
                        }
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
