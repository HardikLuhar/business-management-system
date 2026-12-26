"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Plus,
  Trash2,
  Pencil,
  X,
  Download,
  Paperclip,
  FileDown,
  Eye,
  Search,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Wallet,
} from "lucide-react";
import { PortalDropdown } from "@/components/PortalDropdown";
import { useConfirm } from "@/components/ui";
import {
  CashBookDay,
  CashBookEntry,
  QuotationOption,
  formatCurrency,
  formatDisplayDate,
  generateTempId,
} from "./types";

interface BookTabProps {
  businessId: number;
  quotations: QuotationOption[];
  onSwitchToAdd: () => void;
  onAddMoreToDate: (date: string) => void;
  showToast: (message: string, type: "success" | "error") => void;
}

export function BookTab({
  businessId,
  quotations,
  onSwitchToAdd,
  onAddMoreToDate,
  showToast,
}: BookTabProps) {
  const confirm = useConfirm();
  const [allDays, setAllDays] = useState<CashBookDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchDate, setSearchDate] = useState("");
  const [collapsedDates, setCollapsedDates] = useState<Set<string>>(new Set());
  const [editingEntry, setEditingEntry] = useState<CashBookEntry | null>(null);
  const [editForm, setEditForm] = useState({
    entryType: "",
    description: "",
    paymentMethod: "",
    referenceNumber: "",
    amount: "",
    notes: "",
    attachment: "",
    quotationId: "",
  });
  const editFileInputRef = useRef<HTMLInputElement>(null);

  const [exportMenuTarget, setExportMenuTarget] = useState<{ element: HTMLElement; date: string } | null>(null);
  const globalExportBtnRef = useRef<HTMLButtonElement>(null);
  const [showGlobalExport, setShowGlobalExport] = useState(false);
  const [showCustomRange, setShowCustomRange] = useState(false);
  const [exportCustomStart, setExportCustomStart] = useState("");
  const [exportCustomEnd, setExportCustomEnd] = useState("");

  const loadDays = useCallback(async (search?: string) => {
    const params = new URLSearchParams();
    params.set("businessId", String(businessId));
    if (search) params.set("search", search);
    const res = await fetch(`/api/cashbook?${params.toString()}`);
    if (!res.ok) throw new Error("Failed");
    const data: CashBookDay[] = await res.json();
    return data.map((day) => ({
      ...day,
      entries: day.entries.map((entry) => ({
        ...entry,
        tempId: entry.tempId || (entry.id ? undefined : generateTempId()),
      })),
    }));
  }, [businessId]);

  useEffect(() => {
    let active = true;
    loadDays(searchDate || undefined)
      .then((data) => {
        if (active) {
          setAllDays(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          showToast("Failed to load cash book data", "error");
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [loadDays, searchDate, showToast]);

  const refreshDays = async () => {
    setLoading(true);
    try {
      setAllDays(await loadDays(searchDate || undefined));
    } catch {
      showToast("Failed to load cash book data", "error");
    } finally {
      setLoading(false);
    }
  };

  const toggleCollapse = (date: string) => {
    setCollapsedDates((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  };

  const startEditEntry = (entry: CashBookEntry) => {
    setEditingEntry(entry);
    setEditForm({
      entryType: entry.entryType,
      description: entry.description,
      paymentMethod: entry.paymentMethod,
      referenceNumber: entry.referenceNumber,
      amount: String(entry.amount),
      notes: entry.notes,
      attachment: entry.attachment,
      quotationId: entry.quotationId ? String(entry.quotationId) : "",
    });
  };

  const handleEditFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/cashbook/upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Upload failed");
      }
      const data = await res.json();
      setEditForm((prev) => ({ ...prev, attachment: data.path }));
      showToast("File uploaded", "success");
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Upload failed", "error");
    }
    if (editFileInputRef.current) editFileInputRef.current.value = "";
  };

  const saveEditEntry = async () => {
    if (!editingEntry) return;
    if (!editForm.description.trim()) {
      showToast("Description is required", "error");
      return;
    }
    if (!editForm.amount || parseFloat(editForm.amount) <= 0) {
      showToast("Amount must be greater than zero", "error");
      return;
    }

    try {
      const res = await fetch(`/api/cashbook/entries/${editingEntry.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryType: editForm.entryType,
          description: editForm.description.trim(),
          paymentMethod: editForm.paymentMethod,
          referenceNumber: editForm.referenceNumber,
          amount: parseFloat(editForm.amount),
          notes: editForm.notes,
          attachment: editForm.attachment,
          quotationId: editForm.quotationId ? parseInt(editForm.quotationId, 10) : null,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed");
      }

      setEditingEntry(null);
      await refreshDays();
      showToast("Entry updated successfully", "success");
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Failed to update entry", "error");
    }
  };

  const deleteEntry = async (id?: number) => {
    if (id === undefined) return;
    const ok = await confirm({
      title: "Delete cash book entry",
      message: "Delete this entry from the cash book?",
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/cashbook/entries/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      await refreshDays();
      showToast("Entry deleted", "success");
    } catch {
      showToast("Failed to delete entry", "error");
    }
  };

  const doExport = (range: string, date?: string, startDate?: string, endDate?: string) => {
    const params = new URLSearchParams();
    params.set("businessId", String(businessId));
    params.set("range", range);
    if (date) params.set("date", date);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    const url = `/api/cashbook/export?${params.toString()}`;
    const link = document.createElement("a");
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setExportMenuTarget(null);
    setShowGlobalExport(false);
    setShowCustomRange(false);
  };

  return (
    <div className="animate-fade-in">
      <input
        ref={editFileInputRef}
        type="file"
        className="hidden"
        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
        onChange={handleEditFileUpload}
      />

      <div className="glass-card p-4 mb-6 relative z-50" style={{ transform: "none" }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Search size={16} className="text-ink-secondary" />
            <input
              type="date"
              value={searchDate}
              onChange={(e) => setSearchDate(e.target.value)}
              className="form-input !w-auto !rounded-lg !py-2 !text-sm"
              placeholder="Search date…"
            />
            {searchDate && (
              <button
                onClick={() => setSearchDate("")}
                className="btn-icon !p-1.5 text-ink-muted hover:!text-danger-fg"
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div>
            <button
              ref={globalExportBtnRef}
              onClick={() => setShowGlobalExport(!showGlobalExport)}
              className="btn-primary !py-2"
            >
              <FileDown size={16} />
              Export
            </button>
            <PortalDropdown
              isOpen={showGlobalExport}
              onClose={() => {
                setShowGlobalExport(false);
                setShowCustomRange(false);
              }}
              triggerRef={globalExportBtnRef}
              width={224}
            >
              <button
                onClick={() => doExport("today")}
                className="w-full text-left px-3 py-2 text-sm rounded-lg text-ink hover:bg-subtle/60 transition-colors cursor-pointer"
              >
                Today
              </button>
              <button
                onClick={() => doExport("this_month")}
                className="w-full text-left px-3 py-2 text-sm rounded-lg text-ink hover:bg-subtle/60 transition-colors cursor-pointer"
              >
                This Month
              </button>
              <button
                onClick={() => doExport("last_month")}
                className="w-full text-left px-3 py-2 text-sm rounded-lg text-ink hover:bg-subtle/60 transition-colors cursor-pointer"
              >
                Last Month
              </button>
              <div className="border-t border-line my-1" />
              <button
                onClick={() => setShowCustomRange(true)}
                className="w-full text-left px-3 py-2 text-sm rounded-lg text-ink hover:bg-subtle/60 transition-colors cursor-pointer"
              >
                Custom Date Range…
              </button>
              {showCustomRange && (
                <div className="p-3 space-y-2">
                  <input
                    type="date"
                    value={exportCustomStart}
                    onChange={(e) => setExportCustomStart(e.target.value)}
                    className="form-input !py-1.5 !text-xs !rounded-lg"
                    placeholder="Start"
                  />
                  <input
                    type="date"
                    value={exportCustomEnd}
                    onChange={(e) => setExportCustomEnd(e.target.value)}
                    className="form-input !py-1.5 !text-xs !rounded-lg"
                    placeholder="End"
                  />
                  <button
                    onClick={() => doExport("custom", undefined, exportCustomStart, exportCustomEnd)}
                    className="btn-primary !py-1.5 !text-xs w-full justify-center"
                  >
                    <Download size={14} /> Download
                  </button>
                </div>
              )}
            </PortalDropdown>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="glass-card p-16 text-center" style={{ transform: "none" }}>
          <Loader2 size={32} className="mx-auto mb-3 text-forest animate-spin" />
          <p className="text-ink-secondary text-sm">Loading cash book…</p>
        </div>
      ) : allDays.length === 0 ? (
        <div className="glass-card p-16 text-center" style={{ transform: "none" }}>
          <div className="empty-state">
            <Wallet size={40} className="mx-auto mb-3 text-ink-muted" />
            <p className="text-ink-secondary text-sm">
              {searchDate ? "No entries found for the selected date" : "No entries in the cash book yet"}
            </p>
            <button onClick={onSwitchToAdd} className="btn-primary !py-2 mt-4 !text-sm">
              <Plus size={16} /> Add First Entry
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {allDays.map((day) => {
            const isCollapsed = collapsedDates.has(day.date);
            return (
              <div key={day.id || day.date} className="glass-card overflow-hidden" style={{ transform: "none" }}>
                <div
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-subtle/40 transition-colors border-b border-line"
                  onClick={() => toggleCollapse(day.date)}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-1.5 h-8 rounded-full bg-gradient-to-b from-brand-400 to-accent-400" />
                    <div>
                      <h3 className="text-base font-semibold text-ink">{formatDisplayDate(day.date)}</h3>
                      <div className="flex items-center gap-4 mt-0.5">
                        <span className="text-xs text-success-fg">Income: {formatCurrency(day.totalIncome)}</span>
                        <span className="text-xs text-danger-fg">Expense: {formatCurrency(day.totalExpense)}</span>
                        <span className={`text-xs font-medium ${day.netAmount >= 0 ? "text-success-fg" : "text-danger-fg"}`}>
                          Net: {formatCurrency(day.netAmount)}
                        </span>
                        <span className="text-xs text-ink-muted">
                          {day.entries.length} {day.entries.length === 1 ? "entry" : "entries"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddMoreToDate(day.date);
                      }}
                      className="btn-icon !p-1.5"
                      title="Add more entries to this date"
                    >
                      <Plus size={14} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const target = e.currentTarget;
                        setExportMenuTarget(exportMenuTarget?.date === day.date ? null : { element: target, date: day.date });
                      }}
                      className="btn-icon !p-1.5"
                      title="Export this date"
                    >
                      <FileDown size={14} />
                    </button>
                    {isCollapsed ? <ChevronDown size={18} className="text-ink-muted" /> : <ChevronUp size={18} className="text-ink-muted" />}
                  </div>
                </div>

                {!isCollapsed && (
                  <div className="overflow-x-auto animate-fade-in">
                    <table className="data-table min-w-[1050px]">
                      <thead>
                        <tr>
                          <th style={{ width: "4%" }}>#</th>
                          <th style={{ width: "9%" }}>Type</th>
                          <th style={{ width: "20%" }}>Description</th>
                          <th style={{ width: "14%" }}>Event</th>
                          <th style={{ width: "9%" }}>Payment</th>
                          <th style={{ width: "10%" }}>Ref No</th>
                          <th style={{ width: "11%" }}>Amount</th>
                          <th style={{ width: "12%" }}>Notes</th>
                          <th style={{ width: "4%" }}>File</th>
                          <th style={{ width: "7%" }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {day.entries.map((entry, i) => {
                          const isEditing = !!(
                            editingEntry &&
                            (entry.id ? editingEntry.id === entry.id : entry.tempId && editingEntry.tempId === entry.tempId)
                          );

                          if (isEditing) {
                            return (
                              <tr key={entry.id || entry.tempId} className="bg-subtle/40">
                                <td className="text-ink-muted text-xs">{i + 1}</td>
                                <td>
                                  <select
                                    value={editForm.entryType}
                                    onChange={(e) => setEditForm((p) => ({ ...p, entryType: e.target.value }))}
                                    className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                                  >
                                    <option value="Income">Income</option>
                                    <option value="Expense">Expense</option>
                                  </select>
                                </td>
                                <td>
                                  <input
                                    value={editForm.description}
                                    onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                                    className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                                    placeholder="Description"
                                  />
                                </td>
                                <td>
                                  <select
                                    value={editForm.quotationId}
                                    onChange={(e) => setEditForm((p) => ({ ...p, quotationId: e.target.value }))}
                                    className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                                  >
                                    <option value="">General</option>
                                    {quotations.map((q) => (
                                      <option key={q.id} value={String(q.id)}>
                                        {q.quotationNumber} — {q.clientName}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td>
                                  <select
                                    value={editForm.paymentMethod}
                                    onChange={(e) => setEditForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                                    className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                                  >
                                    <option value="Cash">Cash</option>
                                    <option value="UPI">UPI</option>
                                    <option value="Bank">Bank</option>
                                    <option value="Cheque">Cheque</option>
                                  </select>
                                </td>
                                <td>
                                  <input
                                    value={editForm.referenceNumber}
                                    onChange={(e) => setEditForm((p) => ({ ...p, referenceNumber: e.target.value }))}
                                    className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                                    placeholder="Ref #"
                                  />
                                </td>
                                <td>
                                  <input
                                    type="number"
                                    value={editForm.amount}
                                    onChange={(e) => setEditForm((p) => ({ ...p, amount: e.target.value }))}
                                    className="form-input !py-1.5 !px-2 !text-xs !rounded-lg text-right"
                                    placeholder="0.00"
                                    min="0.01"
                                    step="0.01"
                                  />
                                </td>
                                <td>
                                  <input
                                    value={editForm.notes}
                                    onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))}
                                    className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                                    placeholder="Notes"
                                  />
                                </td>
                                <td>
                                  <button
                                    onClick={() => editFileInputRef.current?.click()}
                                    className="btn-icon !p-1.5"
                                    title={editForm.attachment ? "Replace file" : "Upload file"}
                                  >
                                    <Paperclip size={14} className={editForm.attachment ? "text-success-fg" : ""} />
                                  </button>
                                </td>
                                <td>
                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={saveEditEntry}
                                      className="btn-icon !p-1.5 text-success-fg hover:!text-success-fg"
                                      title="Save"
                                    >
                                      <Check size={14} />
                                    </button>
                                    <button
                                      onClick={() => setEditingEntry(null)}
                                      className="btn-icon !p-1.5 text-ink-muted hover:!text-danger-fg"
                                      title="Cancel"
                                    >
                                      <X size={14} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          }

                          return (
                            <tr key={entry.id || entry.tempId} className="group">
                              <td className="text-ink-muted text-xs">{i + 1}</td>
                              <td>
                                <span
                                  className={`badge text-xs ${
                                    entry.entryType === "Income"
                                      ? "bg-success-bg text-success-fg border border-success-border"
                                      : "bg-danger-bg text-danger-fg border border-danger-border"
                                  }`}
                                >
                                  {entry.entryType}
                                </span>
                              </td>
                              <td className="font-medium">{entry.description}</td>
                              <td>
                                {entry.quotation ? (
                                  <Link
                                    href={`/quotations/${entry.quotation.id}`}
                                    className="text-xs font-mono text-forest hover:underline"
                                  >
                                    {entry.quotation.quotationNumber}
                                  </Link>
                                ) : (
                                  <span className="text-ink-muted text-xs">—</span>
                                )}
                              </td>
                              <td>
                                <span className="text-ink text-xs px-2 py-0.5 rounded-md bg-subtle/40">
                                  {entry.paymentMethod}
                                </span>
                              </td>
                              <td className="text-ink-secondary text-xs">{entry.referenceNumber || "—"}</td>
                              <td
                                className={`text-right font-semibold tabular-nums ${
                                  entry.entryType === "Income" ? "text-success-fg" : "text-danger-fg"
                                }`}
                              >
                                {formatCurrency(entry.amount)}
                              </td>
                              <td className="text-ink-secondary text-xs">{entry.notes || "—"}</td>
                              <td>
                                {entry.attachment ? (
                                  <a
                                    href={entry.attachment}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="btn-icon !p-1.5 text-forest"
                                    title="View attachment"
                                  >
                                    <Eye size={14} />
                                  </a>
                                ) : (
                                  <span className="text-ink-muted text-xs">—</span>
                                )}
                              </td>
                              <td>
                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button
                                    onClick={() => startEditEntry(entry)}
                                    className="btn-icon !p-1.5 text-info-fg hover:!text-info-fg"
                                    title="Edit"
                                    disabled={editingEntry !== null}
                                  >
                                    <Pencil size={14} />
                                  </button>
                                  <button
                                    onClick={() => deleteEntry(entry.id)}
                                    className="btn-icon !p-1.5 text-danger-fg hover:!text-danger-fg"
                                    title="Delete"
                                    disabled={editingEntry !== null}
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
          })}
        </div>
      )}

      <PortalDropdown
        isOpen={exportMenuTarget !== null}
        onClose={() => setExportMenuTarget(null)}
        triggerRef={{ current: exportMenuTarget?.element || null }}
        width={160}
      >
        <button
          onClick={() => {
            if (exportMenuTarget) {
              doExport("selected", exportMenuTarget.date);
            }
          }}
          className="w-full text-left px-3 py-1.5 text-xs rounded-lg text-ink hover:bg-subtle/60 transition-colors cursor-pointer"
        >
          Export to Excel
        </button>
      </PortalDropdown>
    </div>
  );
}
