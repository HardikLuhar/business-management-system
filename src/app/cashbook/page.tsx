"use client";

import { useState, useEffect, useCallback } from "react";
import { BookOpen, FilePlus2 } from "lucide-react";
import { AddEntriesTab } from "@/components/cashbook/AddEntriesTab";
import { BookTab } from "@/components/cashbook/BookTab";
import {
  CashBookTab,
  QuotationOption,
  StagingRow,
  createEmptyRow,
  toDateStr,
} from "@/components/cashbook/types";

export default function CashBookPage() {
  const [activeTab, setActiveTab] = useState<CashBookTab>("add");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(toDateStr(new Date()));
  const [stagingRows, setStagingRows] = useState<StagingRow[]>([createEmptyRow()]);
  const [quotations, setQuotations] = useState<QuotationOption[]>([]);

  const showToast = useCallback((message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/quotations")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: { id: number; quotationNumber: string; eventType: string; client?: { name: string } }[]) => {
        if (!active || !Array.isArray(data)) return;
        setQuotations(
          data.map((q) => ({
            id: q.id,
            quotationNumber: q.quotationNumber,
            clientName: q.client?.name || "",
            eventType: q.eventType || "",
          }))
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const addMoreToDate = (date: string) => {
    setSelectedDate(date);
    setStagingRows([createEmptyRow()]);
    setActiveTab("add");
  };

  return (
    <div className="p-6 md:p-8 max-w-[1600px] mx-auto">
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 toast ${
            toast.type === "success" ? "toast-success" : "toast-error"
          }`}
        >
          {toast.message}
        </div>
      )}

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

      {activeTab === "add" ? (
        <AddEntriesTab
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          stagingRows={stagingRows}
          setStagingRows={setStagingRows}
          quotations={quotations}
          showToast={showToast}
        />
      ) : (
        <BookTab
          quotations={quotations}
          onSwitchToAdd={() => setActiveTab("add")}
          onAddMoreToDate={addMoreToDate}
          showToast={showToast}
        />
      )}
    </div>
  );
}
