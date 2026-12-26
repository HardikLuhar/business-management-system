"use client";

import { useState, useEffect, useCallback } from "react";
import { BookOpen, FilePlus2 } from "lucide-react";
import { useBusiness } from "@/components/BusinessContext";
import { useToast } from "@/components/Toast";
import { PageHeader, Tabs } from "@/components/ui";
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
  const { activeBusinessId, activeBusiness } = useBusiness();
  const { showToast: globalToast } = useToast();
  const [activeTab, setActiveTab] = useState<CashBookTab>("add");
  const [selectedDate, setSelectedDate] = useState<string>(toDateStr(new Date()));
  const [stagingRows, setStagingRows] = useState<StagingRow[]>([createEmptyRow()]);
  const [quotations, setQuotations] = useState<QuotationOption[]>([]);

  const showToast = useCallback(
    (message: string, type: "success" | "error") => {
      globalToast(message, type);
    },
    [globalToast]
  );

  useEffect(() => {
    let active = true;
    fetch(`/api/quotations?businessId=${activeBusinessId}`)
      .then((res) => (res.ok ? res.json() : []))
      .then(
        (
          data: { id: number; quotationNumber: string; eventType: string; client?: { name: string } }[]
        ) => {
          if (!active || !Array.isArray(data)) return;
          setQuotations(
            data.map((q) => ({
              id: q.id,
              quotationNumber: q.quotationNumber,
              clientName: q.client?.name || "",
              eventType: q.eventType || "",
            }))
          );
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeBusinessId]);

  const addMoreToDate = (date: string) => {
    setSelectedDate(date);
    setStagingRows([createEmptyRow()]);
    setActiveTab("add");
  };

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-5">
      <PageHeader
        title="Cash Book"
        description={`Daily income and expense entries${activeBusiness ? ` — ${activeBusiness.name}` : ""}`}
      />

      <Tabs
        active={activeTab}
        onChange={setActiveTab}
        items={[
          { key: "add", label: "Add Entries", icon: <FilePlus2 size={15} /> },
          { key: "book", label: "Book", icon: <BookOpen size={15} /> },
        ]}
      />

      {activeTab === "add" ? (
        <AddEntriesTab
          businessId={activeBusinessId}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          stagingRows={stagingRows}
          setStagingRows={setStagingRows}
          quotations={quotations}
          showToast={showToast}
        />
      ) : (
        <BookTab
          businessId={activeBusinessId}
          quotations={quotations}
          onSwitchToAdd={() => setActiveTab("add")}
          onAddMoreToDate={addMoreToDate}
          showToast={showToast}
        />
      )}
    </div>
  );
}
