"use client";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Printer,
  FileText,
  FileType,
  MessageCircle,
  Plus,
  Shield,
  Loader2,
  Trash2,
  PenLine,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/components/AuthContext";
import { useBusiness } from "@/components/BusinessContext";
import { useConfirm, StatusBadge } from "@/components/ui";
import { downloadElementAsPdf, printElementById } from "@/lib/printAndPdf";
import { buildBillWhatsAppMessage, openWhatsAppShare } from "@/lib/whatsapp";

interface BillItem {
  id: number;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

interface BillPayment {
  id: number;
  paymentDate: string;
  amount: number;
  paymentMethod: string;
  referenceNumber: string;
  notes: string;
}

interface DepositRow {
  id: number;
  depositAmount: number;
  deductionAmount: number;
  deductionReason: string;
  refundedAmount: number;
  status: string;
}

interface FHBillDetail {
  id: number;
  billNumber: string;
  billDate: string;
  customerName: string;
  customerAddress: string;
  totalAmount: number;
  lessAdvance: number;
  balanceAmount: number;
  gstEnabled: boolean;
  gstPercent: number;
  gstAmount: number;
  finalAmount: number;
  amountInWords: string;
  notes: string;
  paidAmount: number;
  pendingAmount: number;
  paymentStatus: string;
  client?: { contact: string } | null;
  items: BillItem[];
  payments: BillPayment[];
  farmhouseEvent?: {
    id: number;
    eventNumber: string;
    checkInDate: string;
    checkOutDate: string;
    checkInTime: string;
    checkOutTime: string;
    guests: number;
    actualGuests: number | null;
    property: { name: string; address: string };
    securityDeposits: DepositRow[];
  } | null;
}

export default function FarmhouseBillDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { showToast } = useToast();
  const confirm = useConfirm();
  const { canWrite, canDelete } = useAuth();
  const { forceSetBusinessId } = useBusiness();

  const [bill, setBill] = useState<FHBillDetail | null>(null);
  const [settings, setSettings] = useState<Record<string, string | null>>({});
  const [loading, setLoading] = useState(true);

  const [showPay, setShowPay] = useState(false);
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payAmt, setPayAmt] = useState("");
  const [payMethod, setPayMethod] = useState("Cash");
  const [payRef, setPayRef] = useState("");
  const [savingPay, setSavingPay] = useState(false);

  const reload = useCallback(async () => {
    const res = await fetch(`/api/bills/${id}`);
    if (res.ok) setBill(await res.json());
  }, [id]);

  useEffect(() => {
    forceSetBusinessId(2);
    let active = true;
    Promise.all([
      fetch(`/api/bills/${id}`).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/settings").then((r) => (r.ok ? r.json() : {})),
    ]).then(([b, s]) => {
      if (!active) return;
      setBill(b);
      setSettings(s || {});
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [id, forceSetBusinessId]);

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bill || Number(payAmt) <= 0) return;
    setSavingPay(true);
    try {
      const res = await fetch(`/api/bills/${bill.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentDate: payDate,
          amount: Number(payAmt),
          paymentMethod: payMethod,
          referenceNumber: payRef,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record payment");
      showToast("Payment recorded!");
      setShowPay(false);
      setPayAmt("");
      setPayRef("");
      await reload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to record payment", "error");
    } finally {
      setSavingPay(false);
    }
  };

  const handleDeletePayment = async (paymentId: number) => {
    if (!bill) return;
    const ok = await confirm({
      title: "Remove payment",
      message: "Remove this payment entry?",
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (!ok) return;
    const res = await fetch(`/api/bills/${bill.id}/payments/${paymentId}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Payment removed");
      await reload();
    }
  };

  const handlePrint = async () => {
    if (!bill) return;
    const ok = await printElementById("fh-bill-preview", `Bill ${bill.billNumber}`);
    if (!ok) showToast("Preview not found", "error");
  };

  const handlePDF = async () => {
    if (!bill) return;
    try {
      await downloadElementAsPdf("fh-bill-preview", `${bill.billNumber}.pdf`, 0.4);
      showToast("Choose Save as PDF in the print dialog");
    } catch {
      showToast("Failed to generate PDF", "error");
    }
  };

  const handleDocx = async () => {
    if (!bill) return;
    try {
      const { Document, Packer, Paragraph, TextRun, AlignmentType } = await import("docx");
      const deposits = bill.farmhouseEvent?.securityDeposits || [];
      const children = [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: settings.companyName || "Farmhouse Bookings", bold: true, size: 34, color: "0F766E" })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: `FARMHOUSE BILL #${bill.billNumber} (${bill.billDate})`, bold: true, size: 24 })],
          spacing: { after: 200 },
        }),
        new Paragraph({ children: [new TextRun({ text: `Customer: ${bill.customerName}`, size: 22 })] }),
        ...(bill.farmhouseEvent
          ? [
              new Paragraph({ children: [new TextRun({ text: `Property: ${bill.farmhouseEvent.property.name}`, size: 22 })] }),
              new Paragraph({ children: [new TextRun({ text: `Stay: ${bill.farmhouseEvent.checkInDate} to ${bill.farmhouseEvent.checkOutDate}`, size: 20 })], spacing: { after: 150 } }),
            ]
          : []),
        ...bill.items.map(
          (it) => new Paragraph({ children: [new TextRun({ text: `${it.description} (${it.quantity} × ₹${it.rate}): ₹${it.amount.toLocaleString("en-IN")}`, size: 20 })] })
        ),
        ...(bill.gstEnabled ? [new Paragraph({ children: [new TextRun({ text: `GST (${bill.gstPercent}%): ₹${bill.gstAmount.toLocaleString("en-IN")}`, size: 20 })] })] : []),
        new Paragraph({ spacing: { before: 120 }, children: [new TextRun({ text: `Final Amount: ₹${bill.finalAmount.toLocaleString("en-IN")}`, bold: true, size: 26, color: "0F766E" })] }),
        new Paragraph({ children: [new TextRun({ text: `Less Advance: ₹${bill.lessAdvance.toLocaleString("en-IN")}`, size: 20 })] }),
        new Paragraph({ children: [new TextRun({ text: `Paid (incl. advance): ₹${bill.paidAmount.toLocaleString("en-IN")}`, size: 20 })] }),
        new Paragraph({ children: [new TextRun({ text: `Pending Balance: ₹${bill.pendingAmount.toLocaleString("en-IN")}`, bold: true, size: 22 })] }),
        ...(deposits.length > 0
          ? [
              new Paragraph({ spacing: { before: 200 }, children: [new TextRun({ text: "Refundable Security Deposit Summary (Separate from Rent)", bold: true, size: 20 })] }),
              ...deposits.map(
                (d) => new Paragraph({ children: [new TextRun({ text: `Collected: ₹${d.depositAmount} | Deduction: ₹${d.deductionAmount} | Refunded: ₹${d.refundedAmount} (${d.status})`, size: 18 })] })
              ),
            ]
          : []),
      ];
      const doc = new Document({ sections: [{ children }] });
      const blob = await Packer.toBlob(doc);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${bill.billNumber}.docx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Word document downloaded!");
    } catch {
      showToast("Failed to generate Word document", "error");
    }
  };

  const handleWhatsApp = () => {
    if (!bill) return;
    const msg = buildBillWhatsAppMessage({
      companyName: settings.companyName || "Farmhouse Bookings",
      billNumber: bill.billNumber,
      billDate: bill.billDate,
      customerName: bill.customerName,
      finalAmount: bill.finalAmount,
      paidAmount: bill.paidAmount,
      pendingAmount: bill.pendingAmount,
      upiId: settings.upiId,
    });
    openWhatsAppShare(msg, bill.client?.contact);
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center text-ink-secondary">
        <Loader2 size={20} className="animate-spin mr-2" /> Loading bill...
      </div>
    );
  }
  if (!bill) {
    return (
      <div className="p-8 text-center space-y-3">
        <h2 className="text-xl text-ink">Bill not found</h2>
        <Link href="/farmhouse/bills" className="btn-primary inline-flex">Back to Farmhouse Bills</Link>
      </div>
    );
  }

  const deposits = bill.farmhouseEvent?.securityDeposits || [];

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Link href="/farmhouse/bills" className="btn-icon"><ArrowLeft size={18} /></Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-semibold text-ink font-mono">{bill.billNumber}</h1>
              <StatusBadge status={bill.paymentStatus} />
            </div>
            <p className="text-xs text-ink-muted mt-0.5">{bill.customerName}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {canWrite && bill.pendingAmount > 0 && (
            <button type="button" onClick={() => setShowPay(!showPay)} className="btn-primary">
              <Plus size={15} /> Record Payment
            </button>
          )}
          <button
            type="button"
            onClick={handleWhatsApp}
            className="btn-secondary btn-sm !text-success-fg !border-success-border hover:!bg-success-bg"
          >
            <MessageCircle size={14} /> WhatsApp
          </button>
          {canWrite && (
            <Link href={`/farmhouse/bills/${bill.id}/edit`} className="btn-secondary">
              <PenLine size={15} /> Edit
            </Link>
          )}
          <button type="button" onClick={handlePrint} className="btn-secondary"><Printer size={15} /> Print</button>
          <button type="button" onClick={handlePDF} className="btn-secondary" title="Choose Save as PDF"><FileText size={15} /> PDF</button>
          <button type="button" onClick={handleDocx} className="btn-secondary"><FileType size={15} /> Word</button>
        </div>
      </div>

      {/* Inline Part Payment Form */}
      {showPay && canWrite && (
        <form onSubmit={handleAddPayment} className="card grid grid-cols-1 sm:grid-cols-5 gap-3 items-end p-5">
          <div>
            <label className="form-label text-xs">Date</label>
            <input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} className="form-input" required />
          </div>
          <div>
            <label className="form-label text-xs">Amount (₹)</label>
            <input type="number" min="1" max={bill.pendingAmount} value={payAmt} onChange={(e) => setPayAmt(e.target.value)} className="form-input" required />
          </div>
          <div>
            <label className="form-label text-xs">Method</label>
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="form-input">
              <option value="Cash">Cash</option><option value="UPI">UPI</option><option value="Bank">Bank</option><option value="Cheque">Cheque</option>
            </select>
          </div>
          <div>
            <label className="form-label text-xs">Reference</label>
            <input type="text" value={payRef} onChange={(e) => setPayRef(e.target.value)} className="form-input" />
          </div>
          <button type="submit" disabled={savingPay} className="btn-primary justify-center">Save</button>
        </form>
      )}

      {/* Printable Farmhouse Bill */}
      <div id="fh-bill-preview" className="bg-white text-gray-900 rounded-2xl shadow-xl p-8 space-y-6">
        <div className="border-b-2 border-teal-700 pb-4 flex items-start justify-between flex-wrap gap-4">
          <div>
            <h2 className="text-2xl font-bold text-teal-800">{settings.companyName || "Farmhouse Bookings"}</h2>
            {settings.address && <p className="text-xs text-gray-600 mt-1">{settings.address}</p>}
            {settings.gst && <p className="text-xs text-gray-600">GSTIN: {settings.gst}</p>}
          </div>
          <div className="text-right">
            <div className="text-xs uppercase tracking-widest text-teal-700 font-semibold">Farmhouse Invoice</div>
            <div className="text-lg font-mono font-bold">{bill.billNumber}</div>
            <div className="text-xs text-gray-500">Date: {bill.billDate}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="bg-gray-50 rounded-xl p-3">
            <div className="text-[11px] uppercase text-gray-500 font-semibold">Billed To</div>
            <div className="font-bold text-gray-900">{bill.customerName}</div>
            {bill.customerAddress && <div className="text-xs text-gray-600">{bill.customerAddress}</div>}
          </div>
          {bill.farmhouseEvent && (
            <div className="bg-teal-50 rounded-xl p-3 text-xs space-y-0.5">
              <div className="text-[11px] uppercase text-teal-700 font-semibold">Stay Details</div>
              <div className="font-bold text-gray-900">{bill.farmhouseEvent.property.name}</div>
              <div>Check-in: {bill.farmhouseEvent.checkInDate} ({bill.farmhouseEvent.checkInTime})</div>
              <div>Check-out: {bill.farmhouseEvent.checkOutDate} ({bill.farmhouseEvent.checkOutTime})</div>
              <div>Guests: {bill.farmhouseEvent.actualGuests ?? bill.farmhouseEvent.guests}</div>
            </div>
          )}
        </div>

        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-teal-700 text-white">
              <th className="text-left py-2.5 px-3 rounded-tl-lg">Description</th>
              <th className="text-right py-2.5 px-3">Qty</th>
              <th className="text-right py-2.5 px-3">Rate</th>
              <th className="text-right py-2.5 px-3 rounded-tr-lg">Amount</th>
            </tr>
          </thead>
          <tbody>
            {bill.items.map((it) => (
              <tr key={it.id} className="border-b border-gray-100">
                <td className="py-2 px-3">{it.description}</td>
                <td className="py-2 px-3 text-right">{it.quantity}</td>
                <td className="py-2 px-3 text-right">₹{it.rate.toLocaleString("en-IN")}</td>
                <td className="py-2 px-3 text-right font-medium">₹{it.amount.toLocaleString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end">
          <div className="w-72 space-y-1.5 text-sm">
            <div className="flex justify-between text-gray-700">
              <span>Subtotal</span>
              <span>₹{bill.totalAmount.toLocaleString("en-IN")}</span>
            </div>
            {bill.gstEnabled && (
              <div className="flex justify-between text-gray-700">
                <span>Tax / GST ({bill.gstPercent}%)</span>
                <span>₹{bill.gstAmount.toLocaleString("en-IN")}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-gray-900 border-t border-gray-300 pt-1.5">
              <span>Bill Total</span>
              <span>₹{bill.finalAmount.toLocaleString("en-IN")}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Less Advance</span>
              <span>-₹{bill.lessAdvance.toLocaleString("en-IN")}</span>
            </div>
            {bill.paidAmount - bill.lessAdvance > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Part Payments</span>
                <span>-₹{(bill.paidAmount - bill.lessAdvance).toLocaleString("en-IN")}</span>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-teal-700 pt-2 text-lg font-bold text-teal-800">
              <span>Balance Due</span>
              <span>₹{bill.pendingAmount.toLocaleString("en-IN")}</span>
            </div>
          </div>
        </div>

        {/* Separate Refundable Security Deposit Summary Box (NOT counted as rent) */}
        {deposits.length > 0 && (
          <div className="rounded-xl border border-teal-300 bg-teal-50/70 p-4 text-xs space-y-1.5">
            <div className="font-bold text-teal-800 flex items-center gap-1.5">
              <Shield size={14} /> Refundable Security Deposit Summary (Separate from Rent / Income)
            </div>
            {deposits.map((d) => (
              <div key={d.id} className="flex flex-wrap justify-between gap-2 text-gray-800">
                <span>
                  Deposit Collected: <strong>₹{d.depositAmount.toLocaleString("en-IN")}</strong>
                  {" · "}Damage Deduction: <strong>₹{d.deductionAmount.toLocaleString("en-IN")}</strong>
                  {d.deductionReason ? ` (${d.deductionReason})` : ""}
                </span>
                <span>
                  Refunded: <strong>₹{d.refundedAmount.toLocaleString("en-IN")}</strong> ({d.status})
                </span>
              </div>
            ))}
          </div>
        )}

        {bill.amountInWords && (
          <div className="text-xs text-gray-600 italic">Amount in words: {bill.amountInWords}</div>
        )}
      </div>

      {/* Payment History */}
      <div className="card space-y-3 p-5">
        <h2 className="text-ink font-semibold">Part Payments ({bill.payments.length})</h2>
        {bill.payments.length === 0 ? (
          <p className="text-sm text-ink-muted">No part payments recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {bill.payments.map((p) => (
              <div key={p.id} className="rounded-lg bg-sidebar border border-line p-3 flex items-center justify-between text-sm">
                <div>
                  <span className="font-semibold text-success-fg">₹{p.amount.toLocaleString("en-IN")}</span>
                  <span className="text-ink-muted ml-3">{p.paymentMethod} · {p.paymentDate}</span>
                  {p.referenceNumber && <span className="text-ink-muted ml-2">Ref: {p.referenceNumber}</span>}
                </div>
                {canDelete && (
                  <button type="button" onClick={() => handleDeletePayment(p.id)} className="btn-icon text-danger-fg">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
