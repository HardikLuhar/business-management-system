"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  FileText,
  Copy,
  Trash2,
  Eye,
  Filter,
  Plus,
  PenLine,
  Receipt,
  Loader2,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useRouter } from "next/navigation";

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

export default function QuotationsPage() {
  const [quotations, setQuotations] = useState<QuotationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [convertingId, setConvertingId] = useState<number | null>(null);
  const { showToast } = useToast();
  const router = useRouter();

  const fetchQuotations = useCallback(async (q: string, st: string) => {
    try {
      const params = new URLSearchParams();
      if (q) params.set("search", q);
      if (st) params.set("status", st);
      const res = await fetch(`/api/quotations?${params}`);
      const data = await res.json();
      setQuotations(Array.isArray(data) ? data : []);
    } catch {
      showToast("Failed to load quotations", "error");
    }
    setLoading(false);
  }, [showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchQuotations(search, filterStatus);
    }, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [search, filterStatus, fetchQuotations]);

  const deleteQuotation = async (id: number, number: string) => {
    if (!confirm(`Delete quotation ${number}?`)) return;
    try {
      await fetch(`/api/quotations/${id}`, { method: "DELETE" });
      showToast("Quotation deleted!");
      fetchQuotations(search, filterStatus);
    } catch {
      showToast("Failed to delete", "error");
    }
  };

  const convertToBill = async (id: number) => {
    if (convertingId !== null) return;
    setConvertingId(id);
    try {
      const res = await fetch(`/api/quotations/${id}/convert-to-bill`, { method: "POST" });
      const text = await res.text();
      let data: { bill?: { id: number; billNumber: string }; alreadyExists?: boolean; error?: string } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        throw new Error("Server returned an invalid response");
      }
      if (!res.ok || !data.bill?.id) {
        throw new Error(data.error || "Failed to convert to bill");
      }
      if (data.alreadyExists) {
        showToast(`Bill ${data.bill.billNumber} already exists. Opening existing bill.`);
        router.push(`/bills/${data.bill.id}`);
      } else {
        showToast(`Bill ${data.bill.billNumber} created! Please check GST settings.`);
        router.push(`/bills/${data.bill.id}/edit?fromConversion=1`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to convert to bill", "error");
      setConvertingId(null);
    }
  };

  const duplicateQuotation = async (id: number) => {
    try {
      const res = await fetch(`/api/quotations/${id}`);
      const original = await res.json();

      const payload = {
        clientName: original.client.name,
        clientContact: original.client.contact,
        venue: original.venue,
        eventAddress: original.eventAddress,
        eventType: original.eventType,
        notes: original.notes,
        days: original.days.map((d: { date: string; sessions: { time: string; guests: number; ratePerPerson: number; items: { foodItemId: number; orderIndex: number }[] }[] }) => ({
          date: d.date,
          sessions: d.sessions.map((s) => ({
            time: s.time,
            guests: s.guests,
            ratePerPerson: s.ratePerPerson,
            items: s.items.map((i: { foodItemId: number; orderIndex: number }) => ({
              foodItemId: i.foodItemId,
              orderIndex: i.orderIndex,
            })),
          })),
        })),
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
        showToast("Quotation duplicated!");
        fetchQuotations(search, filterStatus);
      }
    } catch {
      showToast("Failed to duplicate", "error");
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr + "T00:00:00").toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const getStatusClass = (status: string) => {
    switch (status) {
      case "Draft": return "badge-draft";
      case "Sent": return "badge-sent";
      case "Accepted": return "badge-accepted";
      case "Rejected": return "badge-rejected";
      default: return "badge-draft";
    }
  };

  const getSessionSummary = (q: QuotationListItem) => {
    let totalGuests = 0;
    let sessionCount = 0;
    q.days.forEach((d) => {
      d.sessions.forEach((s) => {
        totalGuests += s.guests;
        sessionCount++;
      });
    });
    return { totalGuests, sessionCount };
  };

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-2 h-8 rounded-full bg-gradient-to-b from-blue-400 to-blue-600" />
            <h1 className="text-2xl font-bold text-white">Quotations</h1>
          </div>
          <p className="text-surface-200 ml-5 text-sm">
            Manage all your quotations ({quotations.length} total)
          </p>
        </div>
        <Link href="/quotations/new" className="btn-primary">
          <Plus size={16} />
          New Quotation
        </Link>
      </div>

      <div className="glass-card p-4 mb-6 flex items-center gap-4">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-300" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="form-input pl-10"
            placeholder="Search by quotation number, client, or venue..."
          />
        </div>
        <div className="relative">
          <Filter size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-300" />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="form-input pl-10 pr-8 min-w-[160px] appearance-none cursor-pointer"
          >
            <option value="">All Status</option>
            <option value="Draft">Draft</option>
            <option value="Sent">Sent</option>
            <option value="Accepted">Accepted</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-surface-200">Loading...</div>
      ) : quotations.length === 0 ? (
        <div className="empty-state glass-card">
          <FileText size={48} className="mx-auto mb-4 text-surface-300" />
          <h3 className="text-lg font-semibold text-white mb-2">No quotations found</h3>
          <p className="text-surface-200 text-sm mb-4">
            {search || filterStatus ? "Try adjusting your search or filter" : "Create your first quotation"}
          </p>
          {!search && !filterStatus && (
            <Link href="/quotations/new" className="btn-primary inline-flex">
              <Plus size={16} />
              Create Quotation
            </Link>
          )}
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <table className="data-table">
            <thead>
              <tr>
                <th>Quotation #</th>
                <th>Client</th>
                <th>Event Date</th>
                <th>Sessions</th>
                <th>Total Guests</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {quotations.map((q) => {
                const { totalGuests, sessionCount } = getSessionSummary(q);
                return (
                  <tr key={q.id}>
                    <td>
                      <span className="font-mono text-brand-400 font-medium">{q.quotationNumber}</span>
                    </td>
                    <td>
                      <div>
                        <p className="font-medium">{q.client.name}</p>
                        <p className="text-xs text-surface-300">{q.eventType}</p>
                      </div>
                    </td>
                    <td>
                      {q.days.length > 0 ? (
                        <div className="text-sm">
                          {q.days.map((d, i) => (
                            <div key={i}>{formatDate(d.date)}</div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-surface-300">—</span>
                      )}
                    </td>
                    <td>
                      <span className="text-sm">{sessionCount}</span>
                    </td>
                    <td>{totalGuests}</td>
                    <td>
                      <span className={`badge ${getStatusClass(q.status)}`}>{q.status}</span>
                    </td>
                    <td>
                      <div className="flex items-center gap-1 justify-end">
                        <button
                          onClick={() => convertToBill(q.id)}
                          disabled={convertingId !== null}
                          className="btn-icon text-cyan-400 hover:text-cyan-300 disabled:opacity-50"
                          title="Convert to Bill"
                        >
                          {convertingId === q.id ? <Loader2 size={14} className="animate-spin" /> : <Receipt size={14} />}
                        </button>
                        <Link href={`/quotations/${q.id}/edit`} className="btn-icon" title="Edit">
                          <PenLine size={14} />
                        </Link>
                        <Link href={`/quotations/${q.id}`} className="btn-icon" title="View">
                          <Eye size={14} />
                        </Link>
                        <button
                          onClick={() => duplicateQuotation(q.id)}
                          className="btn-icon"
                          title="Duplicate"
                        >
                          <Copy size={14} />
                        </button>
                        <button
                          onClick={() => deleteQuotation(q.id, q.quotationNumber)}
                          className="btn-icon text-red-400"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
