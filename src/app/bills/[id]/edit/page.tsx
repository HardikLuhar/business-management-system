"use client";

import { useEffect, useState, use } from "react";
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  FileText,
  User,
  IndianRupee,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface BillItemRow {
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

function numberToWords(num: number): string {
  if (num === 0) return "Zero";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = [
    "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety",
  ];

  function convertChunk(n: number): string {
    if (n === 0) return "";
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + ones[n % 10] : "");
    return ones[Math.floor(n / 100)] + " Hundred" + (n % 100 !== 0 ? " " + convertChunk(n % 100) : "");
  }

  const intPart = Math.floor(Math.abs(num));
  const result: string[] = [];

  if (intPart === 0) return "Zero";

  const crore = Math.floor(intPart / 10000000);
  if (crore > 0) result.push(convertChunk(crore) + " Crore");

  const lakh = Math.floor((intPart % 10000000) / 100000);
  if (lakh > 0) result.push(convertChunk(lakh) + " Lakh");

  const thousand = Math.floor((intPart % 100000) / 1000);
  if (thousand > 0) result.push(convertChunk(thousand) + " Thousand");

  const hundred = Math.floor((intPart % 1000) / 100);
  if (hundred > 0) result.push(convertChunk(hundred) + " Hundred");

  const remainder = intPart % 100;
  if (remainder > 0) result.push(convertChunk(remainder));

  return "Rupees " + result.join(" ") + " Only";
}

export default function EditBillPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [billNumber, setBillNumber] = useState("");
  const [billDate, setBillDate] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [items, setItems] = useState<BillItemRow[]>([]);
  const [lessAdvance, setLessAdvance] = useState<number>(0);
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstPercent, setGstPercent] = useState<number>(0);

  useEffect(() => {
    fetch(`/api/bills/${id}`)
      .then((r) => r.json())
      .then((bill) => {
        setBillNumber(bill.billNumber);
        setBillDate(bill.billDate);
        setCustomerName(bill.customerName);
        setCustomerAddress(bill.customerAddress);
        setLessAdvance(bill.lessAdvance || 0);
        setGstEnabled(bill.gstEnabled || false);
        setGstPercent(bill.gstPercent || 0);
        setItems(
          bill.items.map((item: { description: string; quantity: number; rate: number; amount: number }) => ({
            description: item.description,
            quantity: item.quantity,
            rate: item.rate,
            amount: item.amount,
          }))
        );
        setLoading(false);
      })
      .catch(() => {
        showToast("Failed to load bill", "error");
        setLoading(false);
      });
  }, [id, showToast]);

  // Computed
  const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
  const balanceAmount = totalAmount - lessAdvance;
  const gstAmount = gstEnabled ? Math.round((balanceAmount * gstPercent) / 100) : 0;
  const finalAmount = gstEnabled ? balanceAmount + gstAmount : balanceAmount;
  const amountInWords = numberToWords(Math.round(finalAmount));

  // Item helpers
  const addRow = () => {
    setItems([...items, { description: "", quantity: 1, rate: 0, amount: 0 }]);
  };

  const removeRow = (index: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: keyof BillItemRow, value: string | number) => {
    const newItems = [...items];
    const item = { ...newItems[index] };

    if (field === "description") {
      item.description = value as string;
    } else {
      const numVal = typeof value === "string" ? parseFloat(value) || 0 : value;
      if (field === "quantity") item.quantity = numVal;
      if (field === "rate") item.rate = numVal;
    }
    item.amount = item.quantity * item.rate;
    newItems[index] = item;
    setItems(newItems);
  };

  const saveBill = async () => {
    if (!billNumber.trim()) {
      showToast("Bill number is required", "error");
      return;
    }
    if (!customerName.trim()) {
      showToast("Customer name is required", "error");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        billNumber: billNumber.trim(),
        billDate,
        customerName: customerName.trim(),
        customerAddress,
        totalAmount,
        lessAdvance,
        balanceAmount,
        gstEnabled,
        gstPercent,
        gstAmount,
        finalAmount,
        amountInWords,
        items: items
          .filter((item) => item.description.trim())
          .map((item, i) => ({
            description: item.description,
            quantity: item.quantity,
            rate: item.rate,
            amount: item.amount,
            orderIndex: i,
          })),
      };

      const res = await fetch(`/api/bills/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        showToast("Bill updated successfully!");
        router.push(`/bills/${id}`);
      } else {
        showToast("Failed to update bill", "error");
      }
    } catch {
      showToast("Failed to update bill", "error");
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <div className="text-surface-200">Loading bill...</div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link href={`/bills/${id}`} className="btn-icon">
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-white">
            Edit Bill{" "}
            <span className="text-brand-400 font-mono">{billNumber}</span>
          </h1>
          <p className="text-surface-200 text-sm">
            Update bill details and items
          </p>
        </div>
      </div>

      <div className="space-y-6">
        {/* Bill Info */}
        <div className="glass-card p-6">
          <h2 className="text-base font-semibold text-white mb-5 flex items-center gap-2">
            <FileText size={18} className="text-brand-400" />
            Bill Information
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="form-label">Bill Number <span className="text-red-400">*</span></label>
              <input className="form-input" value={billNumber} onChange={(e) => setBillNumber(e.target.value)} />
            </div>
            <div>
              <label className="form-label">Bill Date</label>
              <input type="date" className="form-input" value={billDate} onChange={(e) => setBillDate(e.target.value)} />
            </div>
          </div>
        </div>

        {/* Customer */}
        <div className="glass-card p-6">
          <h2 className="text-base font-semibold text-white mb-5 flex items-center gap-2">
            <User size={18} className="text-brand-400" />
            Customer Information
          </h2>
          <div className="grid grid-cols-1 gap-5">
            <div>
              <label className="form-label">Client Name <span className="text-red-400">*</span></label>
              <input className="form-input" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
            </div>
            <div>
              <label className="form-label">Client Address</label>
              <textarea className="form-textarea" rows={2} value={customerAddress} onChange={(e) => setCustomerAddress(e.target.value)} />
            </div>
          </div>
        </div>

        {/* Items */}
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <FileText size={18} className="text-brand-400" />
              Bill Items
            </h2>
            <button className="btn-secondary" onClick={addRow}>
              <Plus size={16} />
              Add Row
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: "50px" }}>Sr.</th>
                  <th>Description</th>
                  <th style={{ width: "100px" }}>Qty</th>
                  <th style={{ width: "120px" }}>Rate (₹)</th>
                  <th style={{ width: "130px" }}>Amount (₹)</th>
                  <th style={{ width: "50px" }}></th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, i) => (
                  <tr key={i}>
                    <td className="text-center text-surface-200">{i + 1}</td>
                    <td>
                      <input className="form-input" placeholder="Item description" value={item.description} onChange={(e) => updateItem(i, "description", e.target.value)} />
                    </td>
                    <td>
                      <input type="number" className="form-input text-center" value={item.quantity || ""} min="0" onChange={(e) => updateItem(i, "quantity", e.target.value)} />
                    </td>
                    <td>
                      <input type="number" className="form-input text-right" value={item.rate || ""} min="0" onChange={(e) => updateItem(i, "rate", e.target.value)} />
                    </td>
                    <td className="text-right font-semibold text-white">₹{item.amount.toLocaleString("en-IN")}</td>
                    <td>
                      <button className="btn-icon text-red-400 hover:text-red-300" onClick={() => removeRow(i)} disabled={items.length <= 1}>
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Summary */}
        <div className="glass-card p-6">
          <h2 className="text-base font-semibold text-white mb-5 flex items-center gap-2">
            <IndianRupee size={18} className="text-brand-400" />
            Amount Summary
          </h2>

          <div className="space-y-4 max-w-md">
            <div className="flex justify-between items-center py-2">
              <span className="text-surface-100 font-medium">Total Amount</span>
              <span className="text-xl font-bold text-white">₹{totalAmount.toLocaleString("en-IN")}</span>
            </div>
            <div>
              <label className="form-label">Less Advance (₹)</label>
              <input type="number" className="form-input" value={lessAdvance || ""} min="0" onChange={(e) => setLessAdvance(parseFloat(e.target.value) || 0)} />
            </div>
            <div className="flex justify-between items-center py-2 border-t border-surface-500/20">
              <span className="text-surface-100 font-medium">Balance Amount</span>
              <span className="text-lg font-bold text-white">₹{balanceAmount.toLocaleString("en-IN")}</span>
            </div>
            <div className="pt-4 border-t border-surface-500/20">
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={gstEnabled} onChange={(e) => setGstEnabled(e.target.checked)} className="w-4 h-4 rounded accent-brand-500" />
                <span className="text-surface-100 font-medium">Apply GST</span>
              </label>
            </div>
            {gstEnabled && (
              <div className="animate-fade-in space-y-3 pl-7">
                <div>
                  <label className="form-label">GST %</label>
                  <input type="number" className="form-input" value={gstPercent || ""} min="0" max="100" onChange={(e) => setGstPercent(parseFloat(e.target.value) || 0)} />
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-surface-200 text-sm">GST Amount</span>
                  <span className="text-white font-semibold">₹{gstAmount.toLocaleString("en-IN")}</span>
                </div>
              </div>
            )}
            <div className="flex justify-between items-center py-3 border-t-2 border-brand-500/30 mt-2">
              <span className="text-white font-bold text-lg">{gstEnabled ? "Final Amount" : "Grand Total"}</span>
              <span className="text-2xl font-bold text-brand-400">₹{finalAmount.toLocaleString("en-IN")}</span>
            </div>
            <div className="bg-surface-700/50 rounded-xl p-3 border border-surface-500/20">
              <p className="text-xs text-surface-200 mb-1">Amount in Words</p>
              <p className="text-sm text-white italic">{amountInWords}</p>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <Link href={`/bills/${id}`} className="btn-secondary">
            Cancel
          </Link>
          <button className="btn-primary" onClick={saveBill} disabled={saving}>
            <Save size={16} />
            {saving ? "Saving..." : "Update Bill"}
          </button>
        </div>
      </div>
    </div>
  );
}
