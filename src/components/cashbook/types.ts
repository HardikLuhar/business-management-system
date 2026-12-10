export interface QuotationOption {
  id: number;
  quotationNumber: string;
  clientName: string;
  eventType: string;
}

export interface CashBookEntry {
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
  quotationId?: number | null;
  quotation?: {
    id: number;
    quotationNumber: string;
    client?: { name: string };
  } | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CashBookDay {
  id: number;
  date: string;
  totalIncome: number;
  totalExpense: number;
  netAmount: number;
  entries: CashBookEntry[];
}

export interface StagingRow {
  tempId: string;
  entryType: string;
  description: string;
  paymentMethod: string;
  referenceNumber: string;
  amount: string;
  notes: string;
  attachment: string;
  quotationId: string;
}

export type CashBookTab = "add" | "book";

export function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatDisplayDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatCurrency(n: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
}

export function generateTempId(): string {
  if (typeof window !== "undefined" && window.crypto && window.crypto.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `tmp_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
}

export function createEmptyRow(): StagingRow {
  return {
    tempId: generateTempId(),
    entryType: "Expense",
    description: "",
    paymentMethod: "Cash",
    referenceNumber: "",
    amount: "",
    notes: "",
    attachment: "",
    quotationId: "",
  };
}
