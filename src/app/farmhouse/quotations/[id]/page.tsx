"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  PenLine,
  Printer,
  FileText,
  FileType,
  MessageCircle,
  CalendarCheck2,
  Trash2,
  Loader2,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/components/AuthContext";
import { useBusiness } from "@/components/BusinessContext";
import { useAppConfig } from "@/components/AppConfigContext";
import { useConfirm } from "@/components/ui";
import { downloadElementAsPdf, printElementById } from "@/lib/printAndPdf";
import { buildFarmhouseQuotationWhatsAppMessage, openWhatsAppShare } from "@/lib/whatsapp";

interface FHQuotationDetail {
  id: number;
  quotationNumber: string;
  status: string;
  checkInDate: string;
  checkInTime: string;
  checkOutDate: string;
  checkOutTime: string;
  guests: number;
  daysCount: number;
  pricePerDay: number;
  rentAmount: number;
  facilities: { name: string; charge: number }[];
  facilitiesAmount: number;
  discountAmount: number;
  taxPercent: number;
  taxAmount: number;
  totalAmount: number;
  terms: string;
  notes: string;
  createdAt: string;
  client: { id: number; name: string; contact: string; address: string };
  property: { id: number; name: string; address: string };
  events: { id: number; eventNumber: string; status: string }[];
}

export default function FarmhouseQuotationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const { canWrite, canDelete } = useAuth();
  const { forceSetBusinessId } = useBusiness();
  const { isModuleEnabled } = useAppConfig();

  const [quotation, setQuotation] = useState<FHQuotationDetail | null>(null);
  const [settings, setSettings] = useState<Record<string, string | null>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    forceSetBusinessId(2);
    let active = true;
    Promise.all([
      fetch(`/api/farmhouse/quotations/${id}`).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/settings").then((r) => (r.ok ? r.json() : {})),
    ]).then(([qData, sData]) => {
      if (!active) return;
      setQuotation(qData?.quotation || null);
      setSettings(sData || {});
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [id, forceSetBusinessId]);

  const updateStatus = async (status: string) => {
    if (!quotation) return;
    const res = await fetch(`/api/farmhouse/quotations/${quotation.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Failed to update status", "error");
      return;
    }
    setQuotation({ ...quotation, status });
    showToast(`Status updated to ${status}`);
  };

  const handlePrint = async () => {
    if (!quotation) return;
    const ok = await printElementById(
      "farmhouse-quotation-preview",
      `Farmhouse Quotation ${quotation.quotationNumber}`
    );
    if (!ok) showToast("Preview not found", "error");
  };

  const handlePDF = async () => {
    if (!quotation) return;
    try {
      await downloadElementAsPdf("farmhouse-quotation-preview", `${quotation.quotationNumber}.pdf`, 0.4);
      showToast("Choose Save as PDF in the print dialog");
    } catch {
      showToast("Failed to generate PDF", "error");
    }
  };

  const handleDocx = async () => {
    if (!quotation) return;
    try {
      const { Document, Packer, Paragraph, TextRun, AlignmentType } = await import("docx");
      const children = [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: settings.companyName || "Farmhouse Bookings", bold: true, size: 34, color: "0F766E" })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: `FARMHOUSE QUOTATION #${quotation.quotationNumber}`, bold: true, size: 24 })],
          spacing: { after: 200 },
        }),
        new Paragraph({ children: [new TextRun({ text: `Customer: ${quotation.client.name}`, size: 22 })] }),
        ...(quotation.client.contact
          ? [new Paragraph({ children: [new TextRun({ text: `Phone: ${quotation.client.contact}`, size: 22 })] })]
          : []),
        new Paragraph({ children: [new TextRun({ text: `Property: ${quotation.property.name}`, bold: true, size: 22 })], spacing: { before: 150 } }),
        new Paragraph({ children: [new TextRun({ text: `Check-in: ${quotation.checkInDate} at ${quotation.checkInTime}`, size: 22 })] }),
        new Paragraph({ children: [new TextRun({ text: `Check-out: ${quotation.checkOutDate} at ${quotation.checkOutTime}`, size: 22 })] }),
        new Paragraph({ children: [new TextRun({ text: `Guests: ${quotation.guests}  |  Duration: ${quotation.daysCount} day(s)`, size: 22 })], spacing: { after: 150 } }),
        new Paragraph({ children: [new TextRun({ text: `Property Rent (${quotation.daysCount} × ₹${quotation.pricePerDay}): ₹${quotation.rentAmount.toLocaleString("en-IN")}`, size: 22 })] }),
        ...quotation.facilities.map(
          (f) => new Paragraph({ children: [new TextRun({ text: `Facility — ${f.name}: ₹${f.charge.toLocaleString("en-IN")}`, size: 20 })] })
        ),
        ...(quotation.discountAmount > 0
          ? [new Paragraph({ children: [new TextRun({ text: `Discount: -₹${quotation.discountAmount.toLocaleString("en-IN")}`, size: 20 })] })]
          : []),
        ...(quotation.taxPercent > 0
          ? [new Paragraph({ children: [new TextRun({ text: `Tax (${quotation.taxPercent}%): ₹${quotation.taxAmount.toLocaleString("en-IN")}`, size: 20 })] })]
          : []),
        new Paragraph({
          spacing: { before: 180 },
          children: [new TextRun({ text: `TOTAL: ₹${quotation.totalAmount.toLocaleString("en-IN")}`, bold: true, size: 28, color: "0F766E" })],
        }),
        ...(quotation.terms
          ? [
              new Paragraph({ spacing: { before: 240 }, children: [new TextRun({ text: "Terms & Conditions", bold: true, size: 20 })] }),
              new Paragraph({ children: [new TextRun({ text: quotation.terms, size: 18, color: "555555" })] }),
            ]
          : []),
      ];
      const doc = new Document({ sections: [{ children }] });
      const blob = await Packer.toBlob(doc);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${quotation.quotationNumber}.docx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Word document downloaded!");
    } catch {
      showToast("Failed to generate Word document", "error");
    }
  };

  const handleWhatsApp = () => {
    if (!quotation) return;
    const msg = buildFarmhouseQuotationWhatsAppMessage({
      companyName: settings.companyName || "Farmhouse Bookings",
      quotationNumber: quotation.quotationNumber,
      clientName: quotation.client.name,
      propertyName: quotation.property.name,
      checkInDate: quotation.checkInDate,
      checkInTime: quotation.checkInTime,
      checkOutDate: quotation.checkOutDate,
      checkOutTime: quotation.checkOutTime,
      guests: quotation.guests,
      totalAmount: quotation.totalAmount,
    });
    openWhatsAppShare(msg, quotation.client.contact);
  };

  const handleDelete = async () => {
    if (!quotation) return;
    const ok = await confirm({
      title: "Delete quotation",
      message: `Delete ${quotation.quotationNumber}?`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    const res = await fetch(`/api/farmhouse/quotations/${quotation.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Quotation deleted");
      router.push("/farmhouse/quotations");
    } else {
      showToast("Failed to delete quotation", "error");
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center text-ink-muted text-sm">
        <Loader2 size={18} className="animate-spin mr-2" />
        Loading quotation...
      </div>
    );
  }

  if (!quotation) {
    return (
      <div className="p-8 text-center space-y-3">
        <h2 className="text-lg font-semibold text-ink">Farmhouse quotation not found</h2>
        <Link href="/farmhouse/quotations" className="btn-primary btn-sm inline-flex">
          Back to Quotations
        </Link>
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-5">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Link href="/farmhouse/quotations" className="btn-icon" aria-label="Back to quotations">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-semibold text-ink font-mono">{quotation.quotationNumber}</h1>
            <p className="text-xs text-ink-muted">{quotation.property.name} · {quotation.client.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {canWrite && (
            <select
              value={quotation.status}
              onChange={(e) => updateStatus(e.target.value)}
              className="form-select !w-auto !py-1.5 text-xs"
            >
              <option value="Draft">Draft</option>
              <option value="Sent">Sent</option>
              <option value="Accepted">Accepted</option>
              <option value="Rejected">Rejected</option>
            </select>
          )}
          {canWrite && isModuleEnabled("farmhouse_events") && quotation.status !== "Rejected" && (
            quotation.events.length > 0 ? (
              <Link href={`/farmhouse/events/${quotation.events[0].id}`} className="btn-primary btn-sm">
                <CalendarCheck2 size={14} /> View Event
              </Link>
            ) : (
              <Link
                href={`/farmhouse/events/new?quotationId=${quotation.id}`}
                className={quotation.status === "Accepted" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
              >
                <CalendarCheck2 size={14} /> Create Event
              </Link>
            )
          )}
          <button
            type="button"
            onClick={handleWhatsApp}
            className="btn-secondary btn-sm !text-success-fg !border-success-border hover:!bg-success-bg"
          >
            <MessageCircle size={14} /> WhatsApp
          </button>
          {canWrite && (
            <Link href={`/farmhouse/quotations/${quotation.id}/edit`} className="btn-secondary btn-sm">
              <PenLine size={14} /> Edit
            </Link>
          )}
          <button type="button" onClick={handlePrint} className="btn-secondary btn-sm">
            <Printer size={14} /> Print
          </button>
          <button type="button" onClick={handlePDF} className="btn-secondary btn-sm" title="Choose Save as PDF">
            <FileText size={14} /> PDF
          </button>
          <button type="button" onClick={handleDocx} className="btn-secondary btn-sm">
            <FileType size={14} /> Word
          </button>
          {canDelete && (
            <button type="button" onClick={handleDelete} className="btn-danger btn-sm" aria-label="Delete quotation">
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Printable Farmhouse Quotation Layout (preserved crisp white) */}
      <div
        id="farmhouse-quotation-preview"
        className="card bg-white text-gray-900 p-8 space-y-6"
      >
        <div className="border-b-2 border-teal-700 pb-4 flex items-start justify-between flex-wrap gap-4">
          <div>
            <h2 className="text-2xl font-bold text-teal-800">
              {settings.companyName || "Farmhouse Bookings"}
            </h2>
            {settings.address && <p className="text-xs text-gray-600 mt-1">{settings.address}</p>}
            {settings.contact1 && (
              <p className="text-xs text-gray-600">
                Tel: {settings.contact1}{settings.contact2 ? ` | ${settings.contact2}` : ""}
              </p>
            )}
          </div>
          <div className="text-right">
            <div className="text-xs uppercase tracking-widest text-teal-700 font-semibold">
              Farmhouse Quotation
            </div>
            <div className="text-lg font-mono font-bold text-gray-900">{quotation.quotationNumber}</div>
            <div className="text-xs text-gray-500">
              {new Date(quotation.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="bg-gray-50 rounded-xl p-4 space-y-1">
            <div className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">Guest / Client</div>
            <div className="font-bold text-gray-900">{quotation.client.name}</div>
            {quotation.client.contact && <div className="text-gray-700">{quotation.client.contact}</div>}
            {quotation.client.address && <div className="text-gray-600 text-xs">{quotation.client.address}</div>}
          </div>
          <div className="bg-teal-50 rounded-xl p-4 space-y-1">
            <div className="text-[11px] uppercase tracking-wider text-teal-700 font-semibold">Property & Stay</div>
            <div className="font-bold text-gray-900">{quotation.property.name}</div>
            <div className="text-xs text-gray-700">
              <strong>Check-in:</strong> {quotation.checkInDate} at {quotation.checkInTime}
            </div>
            <div className="text-xs text-gray-700">
              <strong>Check-out:</strong> {quotation.checkOutDate} at {quotation.checkOutTime}
            </div>
            <div className="text-xs text-gray-700">
              <strong>Duration:</strong> {quotation.daysCount} day(s) · <strong>Guests:</strong> {quotation.guests}
            </div>
          </div>
        </div>

        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-teal-700 text-white">
              <th className="text-left py-2.5 px-3 rounded-tl-lg">Description</th>
              <th className="text-right py-2.5 px-3">Qty / Days</th>
              <th className="text-right py-2.5 px-3">Rate</th>
              <th className="text-right py-2.5 px-3 rounded-tr-lg">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-gray-200">
              <td className="py-2.5 px-3 font-medium">Property Rent — {quotation.property.name}</td>
              <td className="py-2.5 px-3 text-right">{quotation.daysCount}</td>
              <td className="py-2.5 px-3 text-right">₹{quotation.pricePerDay.toLocaleString("en-IN")}</td>
              <td className="py-2.5 px-3 text-right font-semibold">₹{quotation.rentAmount.toLocaleString("en-IN")}</td>
            </tr>
            {quotation.facilities.map((f, i) => (
              <tr key={`${f.name}-${i}`} className="border-b border-gray-100">
                <td className="py-2 px-3">Facility: {f.name}</td>
                <td className="py-2 px-3 text-right">1</td>
                <td className="py-2 px-3 text-right">₹{f.charge.toLocaleString("en-IN")}</td>
                <td className="py-2 px-3 text-right">₹{f.charge.toLocaleString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end">
          <div className="w-72 space-y-1.5 text-sm">
            {quotation.discountAmount > 0 && (
              <div className="flex justify-between text-gray-700">
                <span>Discount</span>
                <span>-₹{quotation.discountAmount.toLocaleString("en-IN")}</span>
              </div>
            )}
            {quotation.taxPercent > 0 && (
              <div className="flex justify-between text-gray-700">
                <span>Tax / GST ({quotation.taxPercent}%)</span>
                <span>₹{quotation.taxAmount.toLocaleString("en-IN")}</span>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-teal-700 pt-2 text-lg font-bold text-teal-800">
              <span>Total</span>
              <span>₹{quotation.totalAmount.toLocaleString("en-IN")}</span>
            </div>
          </div>
        </div>

        {quotation.notes && (
          <div className="text-xs text-gray-700 bg-gray-50 rounded-lg p-3">
            <strong>Notes:</strong> {quotation.notes}
          </div>
        )}
        {quotation.terms && (
          <div className="border-t border-gray-200 pt-3 text-xs text-gray-600">
            <div className="font-semibold text-gray-800 mb-1">Terms & Conditions</div>
            <p className="whitespace-pre-line">{quotation.terms}</p>
          </div>
        )}
      </div>
    </div>
  );
}
