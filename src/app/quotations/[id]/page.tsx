"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Printer,
  FileText,
  FileType,
  Copy,
  Trash2,
  PenLine,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { QuotationPreview } from "@/components/QuotationPreview";
import { quotationPrintStyles } from "@/lib/printStyles";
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
  const { showToast } = useToast();
  const router = useRouter();

  useEffect(() => {
    Promise.all([
      fetch(`/api/quotations/${id}`).then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ]).then(([q, settings]) => {
      setQuotation(q);
      setCompanySettings(settings);
      setLoading(false);
    });
  }, [id]);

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

  const handlePrint = () => {
    const printContent = document.getElementById("quotation-preview");
    if (!printContent) return;
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`
      <html>
      <head>
        <title>Quotation ${quotation?.quotationNumber}</title>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
        <style>
          body { margin: 0; padding: 20px; font-family: 'Inter', sans-serif; }
          * { box-sizing: border-box; }
          ${quotationPrintStyles}
        </style>
      </head>
      <body>${printContent.innerHTML}</body>
      </html>
    `);
    win.document.close();
    setTimeout(() => {
      win.print();
      win.close();
    }, 500);
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  };

  const generatePDF = async () => {
    if (!quotation) return;
    try {
      const printContent = document.getElementById("quotation-preview");
      if (!printContent) {
        showToast("Preview not found", "error");
        return;
      }

      // Load html2pdf dynamically if it's not present
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (!(window as any).html2pdf) {
        const script = document.createElement("script");
        script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
        document.head.appendChild(script);
        
        await new Promise((resolve, reject) => {
          script.onload = resolve;
          script.onerror = reject;
        });
      }

      const opt = {
        margin: [0.5, 0.5, 0.5, 0.5],
        filename: `${quotation.quotationNumber}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["avoid-all", "css", "legacy"] },
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (window as any).html2pdf().set(opt).from(printContent).save();
      showToast("PDF downloaded!");
    } catch (e) {
      console.error(e);
      showToast("Failed to generate PDF", "error");
    }
  };

  const generateDocx = async () => {
    if (!quotation) return;
    try {
      const docxLib = await import("docx");
      const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } = docxLib;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const children: any[] = [];

      // Title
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

      // Quotation header
      children.push(
        new Paragraph({
          children: [new TextRun({ text: `QUOTATION #${quotation.quotationNumber}`, bold: true, size: 28, color: "B91C3C" })],
          alignment: AlignmentType.CENTER,
        })
      );

      children.push(new Paragraph({ children: [] }));

      // Client details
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

      // Per-session blocks
      if (quotation.quotationType !== "Decoration Only") {
        quotation.days.forEach((day) => {
          day.sessions.forEach((session) => {
            // Session header
            let headerText = `Date: ${formatDate(day.date)}  |  Time: ${session.time}  |  Persons: ${session.guests}  |  Price: ₹${session.ratePerPerson}/person`;
            children.push(
              new Paragraph({
                children: [new TextRun({ text: headerText, bold: true, size: 22, color: "374151" })],
                spacing: { before: 200 },
              })
            );

            children.push(new Paragraph({ children: [] }));

            // Menu items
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

      // Decoration Total & Items (Always exported)
      if (quotation.decorationCharge > 0) {
        children.push(new Paragraph({ children: [] }));
        // Try to parse structured decoration items
        let decItems: { name: string; quantity: number; price: number }[] = [];
        try { decItems = JSON.parse(quotation.decorationItems || "[]"); } catch { /* empty */ }

        if (decItems.length > 0) {
          children.push(new Paragraph({ children: [new TextRun({ text: "Decoration / Arrangement:", bold: true, size: 22 })] }));
          decItems.forEach((item) => {
            const total = item.quantity * item.price;
            children.push(new Paragraph({ children: [new TextRun({ text: `  ${item.name} — Qty: ${item.quantity} × ₹${item.price.toLocaleString("en-IN")} = ₹${total.toLocaleString("en-IN")}`, size: 20 })] }));
          });
          children.push(new Paragraph({ children: [new TextRun({ text: `  Decoration Total: ₹${quotation.decorationCharge.toLocaleString("en-IN")}`, bold: true, size: 22 })] }));
        } else {
          children.push(new Paragraph({ children: [new TextRun({ text: `Decoration: ₹${quotation.decorationCharge.toLocaleString("en-IN")}`, size: 22 })] }));
        }
      }

      if ((quotation.quotationType !== "Decoration Only" && quotation.liveCounterCharge > 0) || quotation.otherCharges > 0) {
        children.push(new Paragraph({ children: [] }));
        if (quotation.quotationType !== "Decoration Only" && quotation.liveCounterCharge > 0) {
          children.push(new Paragraph({ children: [new TextRun({ text: `Live Counter: ₹${quotation.liveCounterCharge.toLocaleString("en-IN")}`, size: 22 })] }));
        }
        if (quotation.otherCharges > 0) {
          children.push(new Paragraph({ children: [new TextRun({ text: `${quotation.otherChargesNote || "Other"}: ₹${quotation.otherCharges.toLocaleString("en-IN")}`, size: 22 })] }));
        }
      }

      if (quotation.showPricingTotal) {
        let totalAmt = 0;
        quotation.days.forEach((day) => {
          day.sessions.forEach((session) => {
            totalAmt += session.guests * session.ratePerPerson;
          });
        });
        totalAmt += quotation.decorationCharge + quotation.liveCounterCharge + quotation.otherCharges;

        children.push(new Paragraph({ children: [] }));
        children.push(new Paragraph({ children: [new TextRun({ text: `Total: ₹${totalAmt.toLocaleString("en-IN")}`, bold: true, size: 28, color: "B91C3C" })] }));
      }

      // Terms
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
        <div className="text-surface-200">Loading quotation...</div>
      </div>
    );
  }

  if (!quotation) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-xl text-white">Quotation not found</h2>
        <Link href="/quotations" className="btn-primary mt-4 inline-flex">
          Back to Quotations
        </Link>
      </div>
    );
  }

  // Transform data for QuotationPreview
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

  let totalAmount = 0;
  quotation.days.forEach((day) => {
    day.sessions.forEach((session) => {
      totalAmount += session.guests * session.ratePerPerson;
    });
  });
  totalAmount += quotation.decorationCharge + quotation.liveCounterCharge + quotation.otherCharges;

  return (
    <div className="p-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link href="/quotations" className="btn-icon">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-white">
              Quotation{" "}
              <span className="text-brand-400 font-mono">{quotation.quotationNumber}</span>
            </h1>
            <p className="text-surface-200 text-sm">
              Created {new Date(quotation.createdAt).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Status Dropdown */}
          <select
            value={quotation.status}
            onChange={(e) => updateStatus(e.target.value)}
            className="form-input w-auto text-sm"
          >
            <option value="Draft">Draft</option>
            <option value="Sent">Sent</option>
            <option value="Accepted">Accepted</option>
            <option value="Rejected">Rejected</option>
          </select>

          <Link href={`/quotations/${id}/edit`} className="btn-secondary" title="Edit">
            <PenLine size={16} />
            Edit
          </Link>
          <button onClick={handlePrint} className="btn-secondary" title="Print">
            <Printer size={16} />
            Print
          </button>
          <button onClick={generatePDF} className="btn-secondary" title="Download PDF">
            <FileText size={16} />
            PDF
          </button>
          <button onClick={generateDocx} className="btn-primary" title="Download Word">
            <FileType size={16} />
            Word
          </button>
        </div>
      </div>

      {/* Preview */}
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
        quotationNumber={quotation.quotationNumber}
        quotationType={quotation.quotationType}
      />
    </div>
  );
}
