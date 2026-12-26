"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Printer,
  FileText,
  FileType,
  PenLine,
  Receipt,
  MessageCircle,
  Loader2,
  CalendarCheck2,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { QuotationPreview } from "@/components/QuotationPreview";
import { buildQuotationWhatsAppMessage, openWhatsAppShare } from "@/lib/whatsapp";
import { downloadElementAsPdf, printElementById } from "@/lib/printAndPdf";
import { useBusiness } from "@/components/BusinessContext";
import { useAppConfig } from "@/components/AppConfigContext";
import { useAuth } from "@/components/AuthContext";
import Link from "next/link";

interface SessionItemDetail {
  foodItemId: number | null;
  orderIndex: number;
  customName: string | null;
  customCategoryName: string | null;
  foodItem: { gujaratiName: string; englishName: string | null; category: { name: string } } | null;
}

interface EventSessionDetail {
  id: number;
  time: string;
  guests: number;
  ratePerPerson: number;
  items: SessionItemDetail[];
}

interface QuotationDayDetail {
  id: number;
  date: string;
  sessions: EventSessionDetail[];
}

interface QuotationDetail {
  id: number;
  businessId?: number;
  quotationNumber: string;
  client: { id: number; name: string; contact: string; address: string };
  venue: string;
  eventAddress: string;
  eventType: string;
  notes: string;
  decorationCharge: number;
  decorationItems: string;
  liveCounterCharge: number;
  otherCharges: number;
  otherChargesNote: string;
  extraNotes: string;
  terms: string;
  showPricingTotal: boolean;
  isDirectTotal?: boolean;
  directTotal?: number;
  status: string;
  quotationType: string;
  createdAt: string;
  days: QuotationDayDetail[];
}

export default function QuotationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [quotation, setQuotation] = useState<QuotationDetail | null>(null);
  const [companySettings, setCompanySettings] = useState<Record<string, string | null>>({});
  const [loading, setLoading] = useState(true);
  const [converting, setConverting] = useState(false);
  const { showToast } = useToast();
  const { forceSetBusinessId } = useBusiness();
  const { isModuleEnabled } = useAppConfig();
  const { canWrite } = useAuth();
  const router = useRouter();

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`/api/quotations/${id}`).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/settings").then((r) => r.json()),
    ]).then(([q, settings]) => {
      if (!active) return;
      if (q?.businessId) forceSetBusinessId(q.businessId);
      setQuotation(q);
      setCompanySettings(settings);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [id, forceSetBusinessId]);

  const updateStatus = async (status: string) => {
    if (!quotation) return;
    try {
      await fetch(`/api/quotations/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...quotation,
          status,
          days: quotation.days.map((d) => ({
            date: d.date,
            sessions: d.sessions.map((s) => ({
              time: s.time,
              guests: s.guests,
              ratePerPerson: s.ratePerPerson,
              items: s.items.map((i) => ({
                foodItemId: i.foodItemId,
                customName: i.customName,
                customCategoryName: i.customCategoryName,
                orderIndex: i.orderIndex,
              })),
            })),
          })),
        }),
      });
      setQuotation({ ...quotation, status });
      showToast(`Status updated to ${status}`);
    } catch {
      showToast("Failed to update status", "error");
    }
  };

  const convertToBill = async () => {
    if (!quotation || converting) return;
    setConverting(true);
    router.push(`/bills/new?quotationId=${quotation.id}`);
  };

  const handlePrint = async () => {
    const ok = await printElementById(
      "quotation-preview",
      `Quotation ${quotation?.quotationNumber || ""}`
    );
    if (!ok) {
      showToast("Preview not found", "error");
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  };

  const generatePDF = async () => {
    if (!quotation) return;
    try {
      await downloadElementAsPdf("quotation-preview", `${quotation.quotationNumber}.pdf`, 0.4);
      showToast("Choose Save as PDF in the print dialog");
    } catch (e) {
      console.error(e);
      showToast("Failed to generate PDF", "error");
    }
  };

  const generateDocx = async () => {
    if (!quotation) return;
    try {
      const docxLib = await import("docx");
      const { Document, Packer, Paragraph, TextRun, AlignmentType } = docxLib;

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
            children: [new TextRun({ text: `Tel: ${companySettings.contact1}${companySettings.contact2 ? " | " + companySettings.contact2 : ""}`, size: 18, color: "666666" })],
            alignment: AlignmentType.CENTER,
          })
        );
      }

      children.push(new Paragraph({ children: [] }));
      children.push(
        new Paragraph({
          children: [new TextRun({ text: `QUOTATION #${quotation.quotationNumber}`, bold: true, size: 28, color: "B91C3C" })],
          alignment: AlignmentType.CENTER,
        })
      );
      children.push(new Paragraph({ children: [] }));

      children.push(new Paragraph({ children: [new TextRun({ text: "Client: ", bold: true, size: 22 }), new TextRun({ text: quotation.client.name, size: 22 })] }));
      if (quotation.client.contact) {
        children.push(new Paragraph({ children: [new TextRun({ text: "Phone: ", bold: true, size: 22 }), new TextRun({ text: quotation.client.contact, size: 22 })] }));
      }
      if (quotation.venue) {
        children.push(new Paragraph({ children: [new TextRun({ text: "Venue: ", bold: true, size: 22 }), new TextRun({ text: quotation.venue, size: 22 })] }));
      }
      if (quotation.eventType) {
        children.push(new Paragraph({ children: [new TextRun({ text: "Event: ", bold: true, size: 22 }), new TextRun({ text: quotation.eventType, size: 22 })] }));
      }

      children.push(new Paragraph({ children: [] }));

      if (quotation.quotationType !== "Decoration Only") {
        quotation.days.forEach((day) => {
          day.sessions.forEach((session) => {
            const headerParts = [
              `Date: ${formatDate(day.date)}`,
              `Time: ${session.time}`,
              ...(!quotation.isDirectTotal || session.guests > 0 ? [`Persons: ${session.guests}`] : []),
              ...(!quotation.isDirectTotal ? [`Price: ₹${session.ratePerPerson}/person`] : []),
            ];
            children.push(
              new Paragraph({
                children: [new TextRun({ text: headerParts.join("  |  "), bold: true, size: 22, color: "374151" })],
                spacing: { before: 200 },
              })
            );
            children.push(new Paragraph({ children: [] }));

            session.items.forEach((item, i) => {
              const itemName = item.foodItem ? item.foodItem.gujaratiName : (item.customName || "Custom Item");
              children.push(
                new Paragraph({
                  children: [new TextRun({ text: `${i + 1}. ${itemName}`, size: 22 })],
                })
              );
            });
            children.push(new Paragraph({ children: [] }));
          });
        });
      }

      let decItems: { name: string; quantity: number; price: number }[] = [];
      try { decItems = JSON.parse(quotation.decorationItems || "[]"); } catch { /* empty */ }

      if (decItems.length > 0 || (!quotation.isDirectTotal && quotation.decorationCharge > 0)) {
        children.push(new Paragraph({ children: [] }));
        if (decItems.length > 0) {
          children.push(new Paragraph({ children: [new TextRun({ text: "Decoration / Arrangement:", bold: true, size: 22 })] }));
          decItems.forEach((item) => {
            if (quotation.isDirectTotal) {
              children.push(new Paragraph({ children: [new TextRun({ text: `  ${item.name} — Qty: ${item.quantity}`, size: 20 })] }));
            } else {
              const total = item.quantity * item.price;
              children.push(new Paragraph({ children: [new TextRun({ text: `  ${item.name} — Qty: ${item.quantity} × ₹${item.price.toLocaleString("en-IN")} = ₹${total.toLocaleString("en-IN")}`, size: 20 })] }));
            }
          });
          if (!quotation.isDirectTotal) {
            children.push(new Paragraph({ children: [new TextRun({ text: `  Decoration Total: ₹${quotation.decorationCharge.toLocaleString("en-IN")}`, bold: true, size: 22 })] }));
          }
        } else {
          children.push(new Paragraph({ children: [new TextRun({ text: `Decoration: ₹${quotation.decorationCharge.toLocaleString("en-IN")}`, size: 22 })] }));
        }
      }

      if (!quotation.isDirectTotal && ((quotation.quotationType !== "Decoration Only" && quotation.liveCounterCharge > 0) || quotation.otherCharges > 0)) {
        children.push(new Paragraph({ children: [] }));
        if (quotation.quotationType !== "Decoration Only" && quotation.liveCounterCharge > 0) {
          children.push(new Paragraph({ children: [new TextRun({ text: `Live Counter: ₹${quotation.liveCounterCharge.toLocaleString("en-IN")}`, size: 22 })] }));
        }
        if (quotation.otherCharges > 0) {
          children.push(new Paragraph({ children: [new TextRun({ text: `${quotation.otherChargesNote || "Other"}: ₹${quotation.otherCharges.toLocaleString("en-IN")}`, size: 22 })] }));
        }
      }

      if (quotation.showPricingTotal) {
        let totalAmt = quotation.directTotal || 0;
        if (!quotation.isDirectTotal) {
          totalAmt = 0;
          quotation.days.forEach((day) => {
            day.sessions.forEach((session) => {
              totalAmt += session.guests * session.ratePerPerson;
            });
          });
          totalAmt += quotation.decorationCharge + quotation.liveCounterCharge + quotation.otherCharges;
        }

        children.push(new Paragraph({ children: [] }));
        children.push(new Paragraph({ children: [new TextRun({ text: `Total: ₹${totalAmt.toLocaleString("en-IN")}`, bold: true, size: 28, color: "B91C3C" })] }));
      }

      if (quotation.terms) {
        children.push(new Paragraph({ children: [] }));
        children.push(new Paragraph({ children: [new TextRun({ text: "Terms & Conditions", bold: true, size: 20 })] }));
        children.push(new Paragraph({ children: [new TextRun({ text: quotation.terms, size: 18, color: "666666" })] }));
      }

      const docFile = new Document({ sections: [{ children }] });
      const blob = await Packer.toBlob(docFile);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${quotation.quotationNumber}.docx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Word document downloaded!");
    } catch (e) {
      console.error(e);
      showToast("Failed to generate DOCX", "error");
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <div className="text-ink-muted text-sm">Loading quotation...</div>
      </div>
    );
  }

  if (!quotation) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-lg font-semibold text-ink">Quotation not found</h2>
        <Link href="/quotations" className="btn-primary btn-sm mt-4 inline-flex">
          Back to Quotations
        </Link>
      </div>
    );
  }

  const previewDays = quotation.days.map((day) => ({
    date: day.date,
    sessions: day.sessions.map((session) => ({
      time: session.time,
      guests: session.guests,
      ratePerPerson: session.ratePerPerson,
      items: session.items.map((item) => {
        const isCustom = !item.foodItemId || !item.foodItem;
        return {
          foodItemId: item.foodItemId || 0,
          gujaratiName: isCustom ? (item.customName || "Custom Item") : item.foodItem!.gujaratiName,
          englishName: isCustom ? null : item.foodItem!.englishName,
          categoryName: isCustom ? (item.customCategoryName || "કસ્ટમ આઇટમ (Custom)") : item.foodItem!.category.name,
          orderIndex: item.orderIndex,
          isCustom,
          customName: item.customName || undefined,
          customCategoryName: item.customCategoryName || undefined,
        };
      }),
    })),
  }));

  let totalAmount = quotation.directTotal || 0;
  if (!quotation.isDirectTotal) {
    totalAmount = 0;
    quotation.days.forEach((day) => {
      day.sessions.forEach((session) => {
        totalAmount += session.guests * session.ratePerPerson;
      });
    });
    totalAmount += quotation.decorationCharge + quotation.liveCounterCharge + quotation.otherCharges;
  }

  const handleWhatsAppShare = () => {
    const msg = buildQuotationWhatsAppMessage({
      companyName: companySettings.companyName || "Catering & Decoration",
      quotationNumber: quotation.quotationNumber,
      clientName: quotation.client.name,
      eventType: quotation.eventType,
      venue: quotation.venue,
      days: quotation.days,
      totalAmount,
      showPricingTotal: quotation.showPricingTotal,
    });
    openWhatsAppShare(msg, quotation.client.contact);
  };

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <Link href="/quotations" className="btn-icon" aria-label="Back to quotations">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-semibold text-ink">
              Quotation <span className="text-forest font-mono">{quotation.quotationNumber}</span>
            </h1>
            <p className="text-ink-muted text-xs mt-0.5">
              Created {new Date(quotation.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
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

          {canWrite &&
            isModuleEnabled("catering_events") &&
            quotation.status !== "Rejected" && (
              <Link
                href={`/catering-events/new?quotationId=${quotation.id}`}
                className={quotation.status === "Accepted" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
                title="Create a Catering Event from this quotation"
              >
                <CalendarCheck2 size={14} />
                Create Event
              </Link>
            )}

          <button
            onClick={convertToBill}
            disabled={converting}
            className="btn-primary btn-sm"
            title="Convert quotation to bill"
          >
            {converting ? <Loader2 size={14} className="animate-spin" /> : <Receipt size={14} />}
            {converting ? "Opening..." : "Convert to Bill"}
          </button>

          <button
            onClick={handleWhatsAppShare}
            className="btn-secondary btn-sm !text-success-fg !border-success-border hover:!bg-success-bg"
            title="Share on WhatsApp"
          >
            <MessageCircle size={14} />
            WhatsApp
          </button>

          <Link href={`/quotations/${id}/edit`} className="btn-secondary btn-sm" title="Edit">
            <PenLine size={14} />
            Edit
          </Link>
          <button onClick={handlePrint} className="btn-secondary btn-sm" title="Print">
            <Printer size={14} />
            Print
          </button>
          <button onClick={generatePDF} className="btn-secondary btn-sm" title="Choose Save as PDF">
            <FileText size={14} />
            PDF
          </button>
          <button onClick={generateDocx} className="btn-secondary btn-sm" title="Download Word">
            <FileType size={14} />
            Word
          </button>
        </div>
      </div>

      {/* Preview (kept crisp white A4 printable layout) */}
      <div className="card overflow-hidden bg-white">
        <QuotationPreview
        companySettings={companySettings}
        clientName={quotation.client.name}
        clientContact={quotation.client.contact}
        venue={quotation.venue}
        eventAddress={quotation.eventAddress}
        eventType={quotation.eventType}
        notes={quotation.notes}
        days={previewDays}
        decorationCharge={quotation.decorationCharge}
        decorationItems={quotation.decorationItems}
        liveCounterCharge={quotation.liveCounterCharge}
        otherCharges={quotation.otherCharges}
        otherChargesNote={quotation.otherChargesNote}
        extraNotes={quotation.extraNotes}
        terms={quotation.terms}
        totalAmount={totalAmount}
        showPricingTotal={quotation.showPricingTotal}
        isDirectTotal={Boolean(quotation.isDirectTotal)}
        quotationNumber={quotation.quotationNumber}
        quotationType={quotation.quotationType}
      />
      </div>
    </div>
  );
}
