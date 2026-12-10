"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { PortalDropdown } from "@/components/PortalDropdown";
import {
  Plus,
  Calendar,
  Save,
  Trash2,
  Pencil,
  X,
  Download,
  Paperclip,
  FileDown,
  Eye,
  Search,
  BookOpen,
  FilePlus2,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Wallet,
} from "lucide-react";

// ── Types ────────────────────────────────────────────────────────────────
interface CashBookEntry {
  id?: number;
  tempId?: string;
  cashBookDayId?: number;
  entryType: string;
  description: string;
  paymentMethod: string;
  referenceNumber: string;
  amount: number;
  notes: string;
  attachment: string;
  createdAt?: string;
  updatedAt?: string;
}

interface CashBookDay {
  id: number;
  date: string;
  totalIncome: number;
  totalExpense: number;
  netAmount: number;
  entries: CashBookEntry[];
}

interface StagingRow {
  tempId: string;
  entryType: string;
  description: string;
  paymentMethod: string;
  referenceNumber: string;
  amount: string;
  notes: string;
  attachment: string;
}

type ActiveTab = "add" | "book";

// ── Helpers ──────────────────────────────────────────────────────────────
function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDisplayDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatCurrency(n: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
}

function generateTempId(): string {
  if (typeof window !== "undefined" && window.crypto && window.crypto.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `tmp_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
}

function createEmptyRow(): StagingRow {
  return {
    tempId: generateTempId(),
    entryType: "Expense",
    description: "",
    paymentMethod: "Cash",
    referenceNumber: "",
    amount: "",
    notes: "",
    attachment: "",
  };
}

// ── Component ────────────────────────────────────────────────────────────
export default function CashBookPage() {
  // ── Shared state ──
  const [activeTab, setActiveTab] = useState<ActiveTab>("add");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // ── ADD ENTRIES tab state ──
  const [selectedDate, setSelectedDate] = useState<string>(toDateStr(new Date()));
  const [stagingRows, setStagingRows] = useState<StagingRow[]>([createEmptyRow()]);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadingRowTempId = useRef<string | null>(null);

  // ── BOOK tab state ──
  const [allDays, setAllDays] = useState<CashBookDay[]>([]);
  const [bookLoading, setBookLoading] = useState(false);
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
  });
  const editFileInputRef = useRef<HTMLInputElement>(null);

  // ── Export state ──
  const [exportMenuTarget, setExportMenuTarget] = useState<{ element: HTMLElement; date: string } | null>(null);
  const globalExportBtnRef = useRef<HTMLButtonElement>(null);
  const [showGlobalExport, setShowGlobalExport] = useState(false);
  const [showCustomRange, setShowCustomRange] = useState(false);
  const [exportCustomStart, setExportCustomStart] = useState("");
  const [exportCustomEnd, setExportCustomEnd] = useState("");

  // ── Toast ─────────────────────────────────────────────────────────────
  const showToast = useCallback((message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  // ── Fetch all days (for BOOK tab) ─────────────────────────────────────
  const fetchAllDays = useCallback(
    async (search?: string) => {
      setBookLoading(true);
      try {
        let url = "/api/cashbook";
        if (search) url += `?search=${search}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("Failed");
        const data: CashBookDay[] = await res.json();
        const sanitizedData = data.map((day) => ({
          ...day,
          entries: day.entries.map((entry) => ({
            ...entry,
            tempId: entry.tempId || (entry.id ? undefined : generateTempId()),
          })),
        }));
        setAllDays(sanitizedData);
      } catch {
        showToast("Failed to load cash book data", "error");
      } finally {
        setBookLoading(false);
      }
    },
    [showToast]
  );

  // Load book data when switching to BOOK tab
  useEffect(() => {
    if (activeTab === "book") {
      fetchAllDays(searchDate || undefined);
    }
  }, [activeTab, fetchAllDays, searchDate]);

  // ── ADD ENTRIES: Row management ───────────────────────────────────────
  const addNewRow = () => {
    setStagingRows((prev) => [...prev, createEmptyRow()]);
  };

  const updateStagingRow = (tempId: string, field: keyof StagingRow, value: string) => {
    setStagingRows((prev) =>
      prev.map((row) => (row.tempId === tempId ? { ...row, [field]: value } : row))
    );
  };

  const removeStagingRow = (tempId: string) => {
    setStagingRows((prev) => {
      const next = prev.filter((r) => r.tempId !== tempId);
      return next.length === 0 ? [createEmptyRow()] : next;
    });
  };

  // ── ADD ENTRIES: File upload ──────────────────────────────────────────
  const triggerUpload = (tempId: string) => {
    uploadingRowTempId.current = tempId;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || uploadingRowTempId.current === null) return;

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
      updateStagingRow(uploadingRowTempId.current, "attachment", data.path);
      showToast("File uploaded", "success");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Upload failed";
      showToast(msg, "error");
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
    uploadingRowTempId.current = null;
  };

  // ── ADD ENTRIES: Bulk save ────────────────────────────────────────────
  const saveAllEntries = async () => {
    // Validate all rows
    const validRows = stagingRows.filter(
      (r) => r.description.trim() !== "" || r.amount !== ""
    );

    if (validRows.length === 0) {
      showToast("Add at least one entry with description and amount", "error");
      return;
    }

    for (let i = 0; i < validRows.length; i++) {
      const row = validRows[i];
      if (!row.description.trim()) {
        showToast(`Row ${i + 1}: Description is required`, "error");
        return;
      }
      if (!row.amount || parseFloat(row.amount) <= 0) {
        showToast(`Row ${i + 1}: Amount must be greater than zero`, "error");
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch("/api/cashbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDate,
          entries: validRows.map((r) => ({
            entryType: r.entryType,
            description: r.description.trim(),
            paymentMethod: r.paymentMethod,
            referenceNumber: r.referenceNumber,
            amount: parseFloat(r.amount),
            notes: r.notes,
            attachment: r.attachment,
          })),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to save");
      }

      const result = await res.json();
      showToast(`${result.count} ${result.count === 1 ? "entry" : "entries"} saved successfully`, "success");
      setStagingRows([createEmptyRow()]);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to save entries";
      showToast(msg, "error");
    } finally {
      setSaving(false);
    }
  };

  // ── BOOK: Toggle collapse ────────────────────────────────────────────
  const toggleCollapse = (date: string) => {
    setCollapsedDates((prev) => {
      const next = new Set(prev);
      if (next.has(date)) {
        next.delete(date);
      } else {
        next.add(date);
      }
      return next;
    });
  };

  // ── BOOK: Edit entry ─────────────────────────────────────────────────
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
    });
  };

  const cancelEditEntry = () => {
    setEditingEntry(null);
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
      const msg = e instanceof Error ? e.message : "Upload failed";
      showToast(msg, "error");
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
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed");
      }

      setEditingEntry(null);
      await fetchAllDays(searchDate || undefined);
      showToast("Entry updated successfully", "success");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to update entry";
      showToast(msg, "error");
    }
  };

  const deleteEntry = async (id?: number) => {
    if (id === undefined) return;
    if (!confirm("Delete this entry?")) return;
    try {
      const res = await fetch(`/api/cashbook/entries/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      await fetchAllDays(searchDate || undefined);
      showToast("Entry deleted", "success");
    } catch {
      showToast("Failed to delete entry", "error");
    }
  };

  // ── BOOK: Add more entries to same date ──────────────────────────────
  const addMoreToDate = (date: string) => {
    setSelectedDate(date);
    setStagingRows([createEmptyRow()]);
    setActiveTab("add");
  };

  // ── Export ────────────────────────────────────────────────────────────
  const doExport = (range: string, date?: string, startDate?: string, endDate?: string) => {
    let url = `/api/cashbook/export?range=${range}`;
    if (date) url += `&date=${date}`;
    if (startDate) url += `&startDate=${startDate}`;
    if (endDate) url += `&endDate=${endDate}`;
    window.open(url, "_blank");
    setExportMenuTarget(null);
    setShowGlobalExport(false);
    setShowCustomRange(false);
  };

  // ── Computed ──────────────────────────────────────────────────────────
  const stagingHasContent = stagingRows.some(
    (r) => r.description.trim() !== "" || r.amount !== ""
  );

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <div className="p-6 md:p-8 max-w-[1600px] mx-auto">
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
        onChange={handleFileChange}
      />
      <input
        ref={editFileInputRef}
        type="file"
        className="hidden"
        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
        onChange={handleEditFileUpload}
      />

      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 toast ${
            toast.type === "success" ? "toast-success" : "toast-error"
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-2 h-8 rounded-full bg-gradient-to-b from-emerald-400 to-cyan-400" />
          <h1 className="text-3xl font-bold text-white">
            <span className="gradient-text">Cash Book</span>
          </h1>
        </div>
        <p className="text-surface-200 ml-5 text-sm">
          Daily income &amp; expense management
        </p>
      </div>

      {/* ── Tab Navigation ─────────────────────────────────────────── */}
      <div className="glass-card mb-6 overflow-hidden" style={{ transform: "none" }}>
        <div className="flex">
          <button
            onClick={() => setActiveTab("add")}
            className={`flex-1 flex items-center justify-center gap-2.5 py-4 px-6 text-sm font-semibold uppercase tracking-wider transition-all duration-300 border-b-2 ${
              activeTab === "add"
                ? "border-brand-500 text-brand-400 bg-brand-500/5"
                : "border-transparent text-surface-200 hover:text-surface-100 hover:bg-surface-700/30"
            }`}
          >
            <FilePlus2 size={18} />
            Add Entries
          </button>
          <div className="w-px bg-surface-500/20" />
          <button
            onClick={() => setActiveTab("book")}
            className={`flex-1 flex items-center justify-center gap-2.5 py-4 px-6 text-sm font-semibold uppercase tracking-wider transition-all duration-300 border-b-2 ${
              activeTab === "book"
                ? "border-brand-500 text-brand-400 bg-brand-500/5"
                : "border-transparent text-surface-200 hover:text-surface-100 hover:bg-surface-700/30"
            }`}
          >
            <BookOpen size={18} />
            Book
          </button>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* ═══  TAB 1: ADD ENTRIES  ═════════════════════════════════════ */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {activeTab === "add" && (
        <div className="animate-fade-in">
          {/* Date Picker */}
          <div className="glass-card p-5 mb-6" style={{ transform: "none" }}>
            <label className="form-label flex items-center gap-2 mb-2">
              <Calendar size={15} className="text-brand-400" />
              Select Date
            </label>
            <div className="flex items-center gap-4">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="form-input !w-auto !rounded-lg !py-2.5 !bg-surface-800/60 cursor-pointer"
              />
              <span className="text-base font-medium text-white hidden sm:inline">
                {formatDisplayDate(selectedDate)}
              </span>
            </div>
          </div>

          {/* Entry Table */}
          <div className="glass-card overflow-hidden mb-6" style={{ transform: "none" }}>
            <div className="flex items-center justify-between p-4 border-b border-surface-500/20">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <FilePlus2 size={16} className="text-brand-400" />
                New Entries
                <span className="text-surface-200 text-sm font-normal ml-1">
                  ({stagingRows.length} {stagingRows.length === 1 ? "row" : "rows"})
                </span>
              </h2>
              <button onClick={addNewRow} className="btn-secondary !py-2 !text-sm">
                <Plus size={16} /> Add Row
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="data-table min-w-[1100px]">
                <thead>
                  <tr>
                    <th style={{ width: "4%" }}>#</th>
                    <th style={{ width: "10%" }}>Type</th>
                    <th style={{ width: "22%" }}>Description</th>
                    <th style={{ width: "10%" }}>Payment</th>
                    <th style={{ width: "12%" }}>Reference No</th>
                    <th style={{ width: "11%" }}>Amount (₹)</th>
                    <th style={{ width: "14%" }}>Notes</th>
                    <th style={{ width: "7%" }}>File</th>
                    <th style={{ width: "6%" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {stagingRows.map((row, idx) => (
                    <tr key={row.tempId} className="bg-surface-700/10 animate-fade-in">
                      <td className="text-surface-300 text-xs">{idx + 1}</td>
                      <td>
                        <select
                          value={row.entryType}
                          onChange={(e) =>
                            updateStagingRow(row.tempId, "entryType", e.target.value)
                          }
                          className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                        >
                          <option value="Income">Income</option>
                          <option value="Expense">Expense</option>
                        </select>
                      </td>
                      <td>
                        <input
                          value={row.description}
                          onChange={(e) =>
                            updateStagingRow(row.tempId, "description", e.target.value)
                          }
                          className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                          placeholder="Description *"
                        />
                      </td>
                      <td>
                        <select
                          value={row.paymentMethod}
                          onChange={(e) =>
                            updateStagingRow(row.tempId, "paymentMethod", e.target.value)
                          }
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
                          value={row.referenceNumber}
                          onChange={(e) =>
                            updateStagingRow(row.tempId, "referenceNumber", e.target.value)
                          }
                          className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                          placeholder="Ref #"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={row.amount}
                          onChange={(e) =>
                            updateStagingRow(row.tempId, "amount", e.target.value)
                          }
                          className="form-input !py-1.5 !px-2 !text-xs !rounded-lg text-right"
                          placeholder="0.00"
                          min="0.01"
                          step="0.01"
                        />
                      </td>
                      <td>
                        <input
                          value={row.notes}
                          onChange={(e) =>
                            updateStagingRow(row.tempId, "notes", e.target.value)
                          }
                          className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                          placeholder="Notes"
                        />
                      </td>
                      <td>
                        <button
                          onClick={() => triggerUpload(row.tempId)}
                          className="btn-icon !p-1.5"
                          title={row.attachment ? "Replace file" : "Upload file"}
                        >
                          <Paperclip
                            size={14}
                            className={row.attachment ? "text-emerald-400" : ""}
                          />
                        </button>
                      </td>
                      <td>
                        <button
                          onClick={() => removeStagingRow(row.tempId)}
                          className="btn-icon !p-1.5 text-surface-300 hover:!text-red-400"
                          title="Remove row"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Save Entries Button */}
            <div className="p-4 border-t border-surface-500/20">
              <button
                onClick={saveAllEntries}
                disabled={saving || !stagingHasContent}
                className="btn-primary w-full justify-center !py-3 !text-base disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {saving ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    Saving…
                  </>
                ) : (
                  <>
                    <Save size={18} />
                    Save Entries
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* ═══  TAB 2: BOOK  ═══════════════════════════════════════════ */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {activeTab === "book" && (
        <div className="animate-fade-in">
          {/* Search & Global Export Toolbar */}
          <div className="glass-card p-4 mb-6 relative z-50" style={{ transform: "none" }}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Search */}
              <div className="flex items-center gap-2">
                <Search size={16} className="text-surface-200" />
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
                    className="btn-icon !p-1.5 text-surface-300 hover:!text-red-400"
                    title="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Global Export */}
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
                    className="w-full text-left px-3 py-2 text-sm rounded-lg text-surface-100 hover:bg-surface-600/60 transition-colors cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    onClick={() => doExport("this_month")}
                    className="w-full text-left px-3 py-2 text-sm rounded-lg text-surface-100 hover:bg-surface-600/60 transition-colors cursor-pointer"
                  >
                    This Month
                  </button>
                  <button
                    onClick={() => doExport("last_month")}
                    className="w-full text-left px-3 py-2 text-sm rounded-lg text-surface-100 hover:bg-surface-600/60 transition-colors cursor-pointer"
                  >
                    Last Month
                  </button>
                  <div className="border-t border-surface-500/30 my-1" />
                  <button
                    onClick={() => setShowCustomRange(true)}
                    className="w-full text-left px-3 py-2 text-sm rounded-lg text-surface-100 hover:bg-surface-600/60 transition-colors cursor-pointer"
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
                        onClick={() =>
                          doExport("custom", undefined, exportCustomStart, exportCustomEnd)
                        }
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

          {/* Book Content */}
          {bookLoading ? (
            <div className="glass-card p-16 text-center" style={{ transform: "none" }}>
              <Loader2 size={32} className="mx-auto mb-3 text-brand-400 animate-spin" />
              <p className="text-surface-200 text-sm">Loading cash book…</p>
            </div>
          ) : allDays.length === 0 ? (
            <div className="glass-card p-16 text-center" style={{ transform: "none" }}>
              <div className="empty-state">
                <Wallet size={40} className="mx-auto mb-3 text-surface-300" />
                <p className="text-surface-200 text-sm">
                  {searchDate
                    ? "No entries found for the selected date"
                    : "No entries in the cash book yet"}
                </p>
                <button
                  onClick={() => setActiveTab("add")}
                  className="btn-primary !py-2 mt-4 !text-sm"
                >
                  <Plus size={16} /> Add First Entry
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {allDays.map((day) => {
                const isCollapsed = collapsedDates.has(day.date);
                return (
                  <div
                    key={day.id || day.date}
                    className="glass-card overflow-hidden"
                    style={{ transform: "none" }}
                  >
                    {/* Date Section Header */}
                    <div
                      className="flex items-center justify-between p-4 cursor-pointer hover:bg-surface-700/30 transition-colors border-b border-surface-500/20"
                      onClick={() => toggleCollapse(day.date)}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-1.5 h-8 rounded-full bg-gradient-to-b from-brand-400 to-accent-400" />
                        <div>
                          <h3 className="text-base font-semibold text-white">
                            {formatDisplayDate(day.date)}
                          </h3>
                          <div className="flex items-center gap-4 mt-0.5">
                            <span className="text-xs text-emerald-400">
                              Income: {formatCurrency(day.totalIncome)}
                            </span>
                            <span className="text-xs text-red-400">
                              Expense: {formatCurrency(day.totalExpense)}
                            </span>
                            <span
                              className={`text-xs font-medium ${
                                day.netAmount >= 0 ? "text-emerald-400" : "text-red-400"
                              }`}
                            >
                              Net: {formatCurrency(day.netAmount)}
                            </span>
                            <span className="text-xs text-surface-300">
                              {day.entries.length}{" "}
                              {day.entries.length === 1 ? "entry" : "entries"}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {/* Date-specific actions */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            addMoreToDate(day.date);
                          }}
                          className="btn-icon !p-1.5"
                          title="Add more entries to this date"
                        >
                          <Plus size={14} />
                        </button>
                        <div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const target = e.currentTarget;
                              setExportMenuTarget(
                                exportMenuTarget?.date === day.date
                                  ? null
                                  : { element: target, date: day.date }
                              );
                            }}
                            className="btn-icon !p-1.5"
                            title="Export this date"
                          >
                            <FileDown size={14} />
                          </button>
                        </div>
                        {isCollapsed ? (
                          <ChevronDown size={18} className="text-surface-300" />
                        ) : (
                          <ChevronUp size={18} className="text-surface-300" />
                        )}
                      </div>
                    </div>

                    {/* Entries Table (collapsible) */}
                    {!isCollapsed && (
                      <div className="overflow-x-auto animate-fade-in">
                        <table className="data-table min-w-[900px]">
                          <thead>
                            <tr>
                              <th style={{ width: "5%" }}>#</th>
                              <th style={{ width: "10%" }}>Type</th>
                              <th style={{ width: "24%" }}>Description</th>
                              <th style={{ width: "10%" }}>Payment</th>
                              <th style={{ width: "12%" }}>Ref No</th>
                              <th style={{ width: "12%" }}>Amount</th>
                              <th style={{ width: "14%" }}>Notes</th>
                              <th style={{ width: "5%" }}>File</th>
                              <th style={{ width: "8%" }}>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {day.entries.map((entry, i) => {
                              const isEditing = !!(editingEntry && (entry.id ? editingEntry.id === entry.id : (entry.tempId && editingEntry.tempId === entry.tempId)));

                              if (isEditing) {
                                return (
                                  <tr
                                    key={entry.id || entry.tempId}
                                    className="bg-surface-700/30"
                                  >
                                    <td className="text-surface-300 text-xs">
                                      {i + 1}
                                    </td>
                                    <td>
                                      <select
                                        value={editForm.entryType}
                                        onChange={(e) =>
                                          setEditForm((prev) => ({
                                            ...prev,
                                            entryType: e.target.value,
                                          }))
                                        }
                                        className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                                      >
                                        <option value="Income">Income</option>
                                        <option value="Expense">Expense</option>
                                      </select>
                                    </td>
                                    <td>
                                      <input
                                        value={editForm.description}
                                        onChange={(e) =>
                                          setEditForm((prev) => ({
                                            ...prev,
                                            description: e.target.value,
                                          }))
                                        }
                                        className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                                        placeholder="Description"
                                      />
                                    </td>
                                    <td>
                                      <select
                                        value={editForm.paymentMethod}
                                        onChange={(e) =>
                                          setEditForm((prev) => ({
                                            ...prev,
                                            paymentMethod: e.target.value,
                                          }))
                                        }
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
                                        onChange={(e) =>
                                          setEditForm((prev) => ({
                                            ...prev,
                                            referenceNumber: e.target.value,
                                          }))
                                        }
                                        className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                                        placeholder="Ref #"
                                      />
                                    </td>
                                    <td>
                                      <input
                                        type="number"
                                        value={editForm.amount}
                                        onChange={(e) =>
                                          setEditForm((prev) => ({
                                            ...prev,
                                            amount: e.target.value,
                                          }))
                                        }
                                        className="form-input !py-1.5 !px-2 !text-xs !rounded-lg text-right"
                                        placeholder="0.00"
                                        min="0.01"
                                        step="0.01"
                                      />
                                    </td>
                                    <td>
                                      <input
                                        value={editForm.notes}
                                        onChange={(e) =>
                                          setEditForm((prev) => ({
                                            ...prev,
                                            notes: e.target.value,
                                          }))
                                        }
                                        className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                                        placeholder="Notes"
                                      />
                                    </td>
                                    <td>
                                      <button
                                        onClick={() =>
                                          editFileInputRef.current?.click()
                                        }
                                        className="btn-icon !p-1.5"
                                        title={
                                          editForm.attachment
                                            ? "Replace file"
                                            : "Upload file"
                                        }
                                      >
                                        <Paperclip
                                          size={14}
                                          className={
                                            editForm.attachment
                                              ? "text-emerald-400"
                                              : ""
                                          }
                                        />
                                      </button>
                                    </td>
                                    <td>
                                      <div className="flex items-center gap-1">
                                        <button
                                          onClick={saveEditEntry}
                                          className="btn-icon !p-1.5 text-emerald-400 hover:!text-emerald-300"
                                          title="Save"
                                        >
                                          <Check size={14} />
                                        </button>
                                        <button
                                          onClick={cancelEditEntry}
                                          className="btn-icon !p-1.5 text-surface-300 hover:!text-red-400"
                                          title="Cancel"
                                        >
                                          <X size={14} />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              }

                              // Read-only row
                              return (
                                <tr key={entry.id || entry.tempId} className="group">
                                  <td className="text-surface-300 text-xs">
                                    {i + 1}
                                  </td>
                                  <td>
                                    <span
                                      className={`badge text-xs ${
                                        entry.entryType === "Income"
                                          ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                          : "bg-red-500/15 text-red-400 border border-red-500/30"
                                      }`}
                                    >
                                      {entry.entryType}
                                    </span>
                                  </td>
                                  <td className="font-medium">
                                    {entry.description}
                                  </td>
                                  <td>
                                    <span className="text-surface-100 text-xs px-2 py-0.5 rounded-md bg-surface-600/40">
                                      {entry.paymentMethod}
                                    </span>
                                  </td>
                                  <td className="text-surface-200 text-xs">
                                    {entry.referenceNumber || "—"}
                                  </td>
                                  <td
                                    className={`text-right font-semibold tabular-nums ${
                                      entry.entryType === "Income"
                                        ? "text-emerald-400"
                                        : "text-red-400"
                                    }`}
                                  >
                                    {formatCurrency(entry.amount)}
                                  </td>
                                  <td className="text-surface-200 text-xs">
                                    {entry.notes || "—"}
                                  </td>
                                  <td>
                                    {entry.attachment ? (
                                      <a
                                        href={entry.attachment}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="btn-icon !p-1.5 text-brand-400"
                                        title="View attachment"
                                      >
                                        <Eye size={14} />
                                      </a>
                                    ) : (
                                      <span className="text-surface-400 text-xs">
                                        —
                                      </span>
                                    )}
                                  </td>
                                  <td>
                                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                      <button
                                        onClick={() => startEditEntry(entry)}
                                        className="btn-icon !p-1.5 text-blue-400 hover:!text-blue-300"
                                        title="Edit"
                                        disabled={editingEntry !== null}
                                      >
                                        <Pencil size={14} />
                                      </button>
                                      <button
                                        onClick={() => deleteEntry(entry.id)}
                                        className="btn-icon !p-1.5 text-red-400 hover:!text-red-300"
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
          className="w-full text-left px-3 py-1.5 text-xs rounded-lg text-surface-100 hover:bg-surface-600/60 transition-colors cursor-pointer"
        >
          Export to Excel
        </button>
      </PortalDropdown>
    </div>
  );
}
