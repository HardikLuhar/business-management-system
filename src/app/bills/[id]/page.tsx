"use client";

import { useEffect, useState, useCallback, use } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Printer,
  FileText,
  FileType,
  Trash2,
  PenLine,
  MessageCircle,
  Plus,
  IndianRupee,
  CheckCircle2,
  Clock,
  ExternalLink,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { BillPreview } from "@/components/BillPreview";
import { buildBillWhatsAppMessage, openWhatsAppShare } from "@/lib/whatsapp";
import { downloadElementAsPdf, printElementById } from "@/lib/printAndPdf";
import Link from "next/link";

interface BillItemDetail {
  id: number;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
  orderIndex: number;
}

interface BillPaymentDetail {
  id: number;
  paymentDate: string;
  amount: number;
  paymentMethod: string;
  referenceNumber: string;
  notes: string;
}

interface BillDetail {
  id: number;
  billNumber: string;
  billDate: string;
  customerName: string;
  customerAddress: string;
  quotationId: number | null;
  quotation?: { id: number; quotationNumber: string } | null;
  totalAmount: number;
  lessAdvance: number;
  balanceAmount: number;
  gstEnabled: boolean;
  gstPercent: number;
  gstAmount: number;
  finalAmount: number;
  isDirectTotal?: boolean;
  amountInWords: string;
  notes: string;
  createdAt: string;
  items: BillItemDetail[];
  payments: BillPaymentDetail[];
  paidAmount: number;
  pendingAmount: number;
  paymentStatus: "Paid" | "Partial" | "Unpaid";
}

export default function BillDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [bill, setBill] = useState<BillDetail | null>(null);
  const [companySettings, setCompanySettings] = useState<Record<string, string | null>>({});
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();
  const router = useRouter();

  // Payment form state
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paymentRef, setPaymentRef] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);

  const reloadBill = useCallback(async () => {
    const res = await fetch(`/api/bills/${id}`);
    if (res.ok) {
      setBill(await res.json());
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`/api/bills/${id}`).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/settings").then((r) => r.json()),
    ]).then(([b, settings]) => {
      if (!active) return;
      setBill(b);
      setCompanySettings(settings);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [id]);

  const handlePrint = async () => {
    const ok = await printElementById("bill-preview", `Bill ${bill?.billNumber || ""}`);
    if (!ok) {
      showToast("Preview not found", "error");
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const generatePDF = async () => {
    if (!bill) return;
    try {
      await downloadElementAsPdf("bill-preview", `Bill-${bill.billNumber}.pdf`, 0.3);
      showToast("PDF downloaded!");
    } catch (e) {
      console.error(e);
      showToast("Failed to generate PDF", "error");
    }
  };

  const generateDocx = async () => {
    if (!bill) return;
    try {
      const docxLib = await import("docx");
      const {
        Document,
        Packer,
        Paragraph,
        TextRun,
        AlignmentType,
        Table,
        TableRow,
        TableCell,
        WidthType,
        BorderStyle,
      } = docxLib;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const children: any[] = [];

      children.push(
        new Paragraph({
          children: [new TextRun({ text: companySettings.companyName || "My Company", bold: true, size: 36, color: "B91C3C" })],
          alignment: AlignmentType.CENTER,
        })
      );
      if (companySettings.address) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: companySettings.address, size: 18, color: "666666" })],
            alignment: AlignmentType.CENTER,
          })
        );
      }
      if (companySettings.contact1) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `Tel: ${companySettings.contact1}${companySettings.contact2 ? " | " + companySettings.contact2 : ""}`,
                size: 18,
                color: "666666",
              }),
            ],
            alignment: AlignmentType.CENTER,
          })
        );
      }
      if (companySettings.gst) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: `GSTIN: ${companySettings.gst}`, size: 18, color: "666666" })],
            alignment: AlignmentType.CENTER,
          })
        );
      }

      children.push(new Paragraph({ children: [] }));
      children.push(
        new Paragraph({
          children: [new TextRun({ text: "INVOICE / BILL", bold: true, size: 28, color: "B91C3C" })],
          alignment: AlignmentType.CENTER,
        })
      );
      children.push(new Paragraph({ children: [] }));

      children.push(new Paragraph({ children: [new TextRun({ text: "Bill No: ", bold: true, size: 22 }), new TextRun({ text: bill.billNumber, size: 22 })] }));
      children.push(new Paragraph({ children: [new TextRun({ text: "Date: ", bold: true, size: 22 }), new TextRun({ text: formatDate(bill.billDate), size: 22 })] }));
      children.push(new Paragraph({ children: [] }));

      children.push(new Paragraph({ children: [new TextRun({ text: "Bill To: ", bold: true, size: 22 }), new TextRun({ text: bill.customerName, size: 22 })] }));
      if (bill.customerAddress) {
        children.push(new Paragraph({ children: [new TextRun({ text: bill.customerAddress, size: 20, color: "555555" })] }));
      }
      children.push(new Paragraph({ children: [] }));

      const thinBorder = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };
      const cellBorders = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };

      const headerRow = new TableRow({
        children: [
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Sr.", bold: true, size: 18 })], alignment: AlignmentType.CENTER })], width: { size: 600, type: WidthType.DXA }, borders: cellBorders }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Description", bold: true, size: 18 })] })], width: { size: bill.isDirectTotal ? 8000 : 5000, type: WidthType.DXA }, borders: cellBorders }),
          ...(bill.isDirectTotal
            ? []
            : [
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Qty", bold: true, size: 18 })], alignment: AlignmentType.CENTER })], width: { size: 1000, type: WidthType.DXA }, borders: cellBorders }),
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Rate", bold: true, size: 18 })], alignment: AlignmentType.RIGHT })], width: { size: 1200, type: WidthType.DXA }, borders: cellBorders }),
                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Amount", bold: true, size: 18 })], alignment: AlignmentType.RIGHT })], width: { size: 1400, type: WidthType.DXA }, borders: cellBorders }),
              ]),
        ],
      });

      const dataRows = bill.items.map(
        (item, i) =>
          new TableRow({
            children: [
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: String(i + 1), size: 20 })], alignment: AlignmentType.CENTER })], borders: cellBorders }),
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: item.description, size: 20 })] })], borders: cellBorders }),
              ...(bill.isDirectTotal
                ? []
                : [
                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: String(item.quantity), size: 20 })], alignment: AlignmentType.CENTER })], borders: cellBorders }),
                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: `₹${item.rate.toLocaleString("en-IN")}`, size: 20 })], alignment: AlignmentType.RIGHT })], borders: cellBorders }),
                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: `₹${item.amount.toLocaleString("en-IN")}`, size: 20, bold: true })], alignment: AlignmentType.RIGHT })], borders: cellBorders }),
                  ]),
            ],
          })
      );

      children.push(new Table({ rows: [headerRow, ...dataRows], width: { size: 100, type: WidthType.PERCENTAGE } }));
      children.push(new Paragraph({ children: [] }));

      children.push(new Paragraph({ children: [new TextRun({ text: `Total Amount: ₹${bill.totalAmount.toLocaleString("en-IN")}`, bold: true, size: 22 })], alignment: AlignmentType.RIGHT }));
      if (bill.gstEnabled && (bill.gstPercent > 0 || bill.gstAmount > 0)) {
        children.push(new Paragraph({ children: [new TextRun({ text: `GST (${bill.gstPercent}%): ₹${bill.gstAmount.toLocaleString("en-IN")}`, size: 22 })], alignment: AlignmentType.RIGHT }));
      }
      children.push(new Paragraph({ children: [new TextRun({ text: `Final Amount: ₹${bill.finalAmount.toLocaleString("en-IN")}`, bold: true, size: 24 })], alignment: AlignmentType.RIGHT }));
      if (bill.lessAdvance > 0) {
        children.push(new Paragraph({ children: [new TextRun({ text: `Less Advance: ₹${bill.lessAdvance.toLocaleString("en-IN")}`, size: 22 })], alignment: AlignmentType.RIGHT }));
      }
      children.push(new Paragraph({ children: [new TextRun({ text: `Balance Due: ₹${bill.balanceAmount.toLocaleString("en-IN")}`, bold: true, size: 28, color: "B91C3C" })], alignment: AlignmentType.RIGHT }));
      children.push(new Paragraph({ children: [] }));
      children.push(new Paragraph({ children: [new TextRun({ text: "Amount in Words: ", bold: true, size: 20 }), new TextRun({ text: bill.amountInWords, italics: true, size: 20 })] }));
      children.push(new Paragraph({ children: [] }));

      if (companySettings.bankName) {
        children.push(new Paragraph({ children: [new TextRun({ text: "Bank / Payment Details", bold: true, size: 20 })] }));
        const bankFields = [
          { label: "Bank", value: companySettings.bankName },
          { label: "A/C Holder", value: companySettings.accountHolderName },
          { label: "A/C No", value: companySettings.accountNumber },
          { label: "IFSC", value: companySettings.ifscCode },
          { label: "Branch", value: companySettings.branchName },
          { label: "UPI", value: companySettings.upiId },
        ];
        bankFields.forEach(({ label, value }) => {
          if (value) {
            children.push(new Paragraph({ children: [new TextRun({ text: `${label}: `, bold: true, size: 18, color: "666666" }), new TextRun({ text: value, size: 18 })] }));
          }
        });
      }

      const docFile = new Document({ sections: [{ children }] });
      const blob = await Packer.toBlob(docFile);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Bill-${bill.billNumber}.docx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Word document downloaded!");
    } catch (e) {
      console.error(e);
      showToast("Failed to generate DOCX", "error");
    }
  };

  const handleDelete = async () => {
    if (!bill || !confirm(`Delete bill ${bill.billNumber}?`)) return;
    try {
      await fetch(`/api/bills/${id}`, { method: "DELETE" });
      showToast("Bill deleted!");
      router.push("/bills");
    } catch {
      showToast("Failed to delete", "error");
    }
  };

  const handleWhatsAppShare = () => {
    if (!bill) return;
    const message = buildBillWhatsAppMessage({
      companyName: companySettings.companyName || "Invoice",
      billNumber: bill.billNumber,
      billDate: formatDate(bill.billDate),
      customerName: bill.customerName,
      finalAmount: bill.finalAmount,
      paidAmount: bill.paidAmount || 0,
      pendingAmount: bill.pendingAmount ?? bill.finalAmount,
      upiId: companySettings.upiId,
    });
    openWhatsAppShare(message);
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(paymentAmount);
    if (!amt || amt <= 0) {
      showToast("Enter a valid payment amount", "error");
      return;
    }
    const currentPending = bill?.pendingAmount ?? bill?.finalAmount ?? 0;
    if (amt > currentPending) {
      showToast(
        `Payment amount (₹${amt.toLocaleString("en-IN")}) exceeds pending due (₹${currentPending.toLocaleString("en-IN")}).`,
        "error"
      );
      return;
    }
    setSavingPayment(true);
    try {
      const res = await fetch(`/api/bills/${id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentDate,
          amount: amt,
          paymentMethod,
          referenceNumber: paymentRef,
          notes: paymentNotes,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed");
      }
      showToast("Payment recorded!");
      setPaymentAmount("");
      setPaymentRef("");
      setPaymentNotes("");
      setShowPaymentForm(false);
      await reloadBill();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to record payment", "error");
    } finally {
      setSavingPayment(false);
    }
  };

  const handleDeletePayment = async (paymentId: number) => {
    if (!confirm("Remove this payment record?")) return;
    try {
      const res = await fetch(`/api/bills/${id}/payments/${paymentId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
      showToast("Payment removed");
      await reloadBill();
    } catch {
      showToast("Failed to remove payment", "error");
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <div className="text-surface-200">Loading bill...</div>
      </div>
    );
  }

  if (!bill) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-xl text-white">Bill not found</h2>
        <Link href="/bills" className="btn-primary mt-4 inline-flex">
          Back to Bills
        </Link>
      </div>
    );
  }

  const paidAmount = bill.paidAmount ?? 0;
  const pendingAmount = bill.pendingAmount ?? bill.finalAmount;

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <Link href="/bills" className="btn-icon">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-white">
                Bill <span className="text-brand-400 font-mono">{bill.billNumber}</span>
              </h1>
              {bill.quotation && (
                <Link
                  href={`/quotations/${bill.quotation.id}`}
                  className="text-xs px-2.5 py-1 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30 flex items-center gap-1 hover:bg-blue-500/25"
                >
                  From {bill.quotation.quotationNumber}
                  <ExternalLink size={11} />
                </Link>
              )}
            </div>
            <p className="text-surface-200 text-sm">
              Created {new Date(bill.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            className="btn-secondary"
            style={{ color: "#4ade80", borderColor: "rgba(74,222,128,0.3)" }}
            onClick={handleWhatsAppShare}
          >
            <MessageCircle size={16} />
            WhatsApp
          </button>
          <Link href={`/bills/${bill.id}/edit`} className="btn-secondary">
            <PenLine size={16} />
            Edit
          </Link>
          <button className="btn-secondary" onClick={handlePrint}>
            <Printer size={16} />
            Print
          </button>
          <button className="btn-secondary" onClick={generatePDF}>
            <FileText size={16} />
            PDF
          </button>
          <button className="btn-secondary" onClick={generateDocx}>
            <FileType size={16} />
            DOCX
          </button>
          <button className="btn-danger" onClick={handleDelete}>
            <Trash2 size={16} />
            Delete
          </button>
        </div>
      </div>

      {/* Payment Tracking Card */}
      <div className="glass-card p-6">
        <div className="flex items-center justify-between flex-wrap gap-4 mb-5">
          <div className="flex items-center gap-3">
            <IndianRupee size={18} className="text-brand-400" />
            <h2 className="text-base font-semibold text-white">Payment Tracking</h2>
            <span
              className={`badge text-xs ${
                bill.paymentStatus === "Paid"
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                  : bill.paymentStatus === "Partial"
                  ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                  : "bg-red-500/15 text-red-400 border border-red-500/30"
              }`}
            >
              {bill.paymentStatus === "Paid" ? (
                <span className="flex items-center gap-1"><CheckCircle2 size={12} /> Paid</span>
              ) : (
                <span className="flex items-center gap-1"><Clock size={12} /> {bill.paymentStatus}</span>
              )}
            </span>
          </div>
          {pendingAmount > 0 && (
            <button
              onClick={() => {
                setPaymentAmount(String(pendingAmount));
                setShowPaymentForm(!showPaymentForm);
              }}
              className="btn-primary text-sm py-2"
            >
              <Plus size={15} />
              Record Payment
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <div className="rounded-xl p-4 bg-surface-800/60 border border-surface-500/20">
            <span className="text-xs text-surface-200 uppercase">Total Billed</span>
            <p className="text-xl font-bold text-white mt-1 tabular-nums">
              ₹{bill.finalAmount.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="rounded-xl p-4 bg-surface-800/60 border border-surface-500/20">
            <span className="text-xs text-surface-200 uppercase">Total Paid</span>
            <p className="text-xl font-bold text-emerald-400 mt-1 tabular-nums">
              ₹{paidAmount.toLocaleString("en-IN")}
            </p>
            {bill.lessAdvance > 0 && (
              <p className="text-[11px] text-surface-300 mt-0.5">
                Advance ₹{bill.lessAdvance.toLocaleString("en-IN")} + Payments ₹
                {Math.max(0, paidAmount - bill.lessAdvance).toLocaleString("en-IN")}
              </p>
            )}
          </div>
          <div className="rounded-xl p-4 bg-surface-800/60 border border-surface-500/20">
            <span className="text-xs text-surface-200 uppercase">Pending Due</span>
            <p className={`text-xl font-bold mt-1 tabular-nums ${pendingAmount > 0 ? "text-amber-400" : "text-emerald-400"}`}>
              ₹{pendingAmount.toLocaleString("en-IN")}
            </p>
          </div>
        </div>

        {showPaymentForm && (
          <form onSubmit={handleAddPayment} className="rounded-xl p-4 bg-surface-800/80 border border-brand-500/30 mb-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <div>
                <label className="form-label text-xs">Date</label>
                <input
                  type="date"
                  className="form-input py-1.5 text-sm"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="form-label text-xs">Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  className="form-input py-1.5 text-sm"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="form-label text-xs">Method</label>
                <select
                  className="form-input py-1.5 text-sm"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank">Bank</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>
              <div>
                <label className="form-label text-xs">Reference No</label>
                <input
                  className="form-input py-1.5 text-sm"
                  placeholder="Optional"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label text-xs">Notes</label>
                <input
                  className="form-input py-1.5 text-sm"
                  placeholder="Optional"
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowPaymentForm(false)} className="btn-secondary text-xs py-1.5">
                Cancel
              </button>
              <button type="submit" disabled={savingPayment} className="btn-primary text-xs py-1.5">
                {savingPayment ? "Saving..." : "Save Payment"}
              </button>
            </div>
          </form>
        )}

        {bill.payments && bill.payments.length > 0 && (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Method</th>
                  <th>Ref No</th>
                  <th>Notes</th>
                  <th className="text-right">Amount</th>
                  <th className="w-10"></th>
                </tr>
              </thead>
              <tbody>
                {bill.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="text-sm">{formatDate(p.paymentDate)}</td>
                    <td>
                      <span className="text-xs px-2 py-0.5 rounded bg-surface-600/50 text-surface-100">
                        {p.paymentMethod}
                      </span>
                    </td>
                    <td className="text-xs text-surface-200">{p.referenceNumber || "—"}</td>
                    <td className="text-xs text-surface-200">{p.notes || "—"}</td>
                    <td className="text-right font-semibold text-emerald-400 tabular-nums">
                      ₹{p.amount.toLocaleString("en-IN")}
                    </td>
                    <td>
                      <button
                        onClick={() => handleDeletePayment(p.id)}
                        className="btn-icon !p-1 text-red-400 hover:text-red-300"
                        title="Remove payment"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Preview */}
      <div className="bg-white rounded-2xl overflow-hidden shadow-xl">
        <BillPreview
          companySettings={companySettings}
          billNumber={bill.billNumber}
          billDate={bill.billDate}
          customerName={bill.customerName}
          customerAddress={bill.customerAddress}
          items={bill.items}
          totalAmount={bill.totalAmount}
          lessAdvance={bill.lessAdvance}
          balanceAmount={bill.balanceAmount}
          gstEnabled={bill.gstEnabled}
          gstPercent={bill.gstPercent}
          gstAmount={bill.gstAmount}
          finalAmount={bill.finalAmount}
          isDirectTotal={Boolean(bill.isDirectTotal)}
          amountInWords={bill.amountInWords}
        />
      </div>
    </div>
  );
}
