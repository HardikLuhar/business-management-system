"use client";

import { useState, useRef } from "react";
import { Plus, Calendar, Save, Trash2, Paperclip, FilePlus2, Loader2 } from "lucide-react";
import { GujaratiTextInput } from "@/components/GujaratiTextInput";
import {
  QuotationOption,
  StagingRow,
  createEmptyRow,
  formatDisplayDate,
} from "./types";

interface AddEntriesTabProps {
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  stagingRows: StagingRow[];
  setStagingRows: React.Dispatch<React.SetStateAction<StagingRow[]>>;
  quotations: QuotationOption[];
  showToast: (message: string, type: "success" | "error") => void;
}

export function AddEntriesTab({
  selectedDate,
  setSelectedDate,
  stagingRows,
  setStagingRows,
  quotations,
  showToast,
}: AddEntriesTabProps) {
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadingRowTempId = useRef<string | null>(null);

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
      showToast(e instanceof Error ? e.message : "Upload failed", "error");
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
    uploadingRowTempId.current = null;
  };

  const saveAllEntries = async () => {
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
            quotationId: r.quotationId ? parseInt(r.quotationId, 10) : null,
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
      showToast(e instanceof Error ? e.message : "Failed to save entries", "error");
    } finally {
      setSaving(false);
    }
  };

  const stagingHasContent = stagingRows.some(
    (r) => r.description.trim() !== "" || r.amount !== ""
  );

  return (
    <div className="animate-fade-in">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
        onChange={handleFileChange}
      />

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
          <table className="data-table min-w-[1250px]">
            <thead>
              <tr>
                <th style={{ width: "3%" }}>#</th>
                <th style={{ width: "9%" }}>Type</th>
                <th style={{ width: "18%" }}>Description</th>
                <th style={{ width: "16%" }}>Event / Quotation</th>
                <th style={{ width: "9%" }}>Payment</th>
                <th style={{ width: "10%" }}>Ref No</th>
                <th style={{ width: "10%" }}>Amount (₹)</th>
                <th style={{ width: "14%" }}>Notes</th>
                <th style={{ width: "5%" }}>File</th>
                <th style={{ width: "5%" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {stagingRows.map((row, idx) => (
                <tr key={row.tempId} className="bg-surface-700/10 animate-fade-in">
                  <td className="text-surface-300 text-xs">{idx + 1}</td>
                  <td>
                    <select
                      value={row.entryType}
                      onChange={(e) => updateStagingRow(row.tempId, "entryType", e.target.value)}
                      className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                    >
                      <option value="Income">Income</option>
                      <option value="Expense">Expense</option>
                    </select>
                  </td>
                  <td>
                    <GujaratiTextInput
                      value={row.description}
                      onValueChange={(val) => updateStagingRow(row.tempId, "description", val)}
                      className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                      placeholder="Description *"
                    />
                  </td>
                  <td>
                    <select
                      value={row.quotationId}
                      onChange={(e) => updateStagingRow(row.tempId, "quotationId", e.target.value)}
                      className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                    >
                      <option value="">General (No Event)</option>
                      {quotations.map((q) => (
                        <option key={q.id} value={String(q.id)}>
                          {q.quotationNumber} — {q.clientName}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select
                      value={row.paymentMethod}
                      onChange={(e) => updateStagingRow(row.tempId, "paymentMethod", e.target.value)}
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
                      onChange={(e) => updateStagingRow(row.tempId, "referenceNumber", e.target.value)}
                      className="form-input !py-1.5 !px-2 !text-xs !rounded-lg"
                      placeholder="Ref #"
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      value={row.amount}
                      onChange={(e) => updateStagingRow(row.tempId, "amount", e.target.value)}
                      className="form-input !py-1.5 !px-2 !text-xs !rounded-lg text-right"
                      placeholder="0.00"
                      min="0.01"
                      step="0.01"
                    />
                  </td>
                  <td>
                    <GujaratiTextInput
                      value={row.notes}
                      onValueChange={(val) => updateStagingRow(row.tempId, "notes", val)}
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
                      <Paperclip size={14} className={row.attachment ? "text-emerald-400" : ""} />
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
  );
}
