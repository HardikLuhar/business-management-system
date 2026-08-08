"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Printer,
  FileText,
  FileType,
  Trash2,
  PenLine,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { BillPreview } from "@/components/BillPreview";
import { billPrintStyles } from "@/lib/printStyles";
import Link from "next/link";

interface BillItemDetail {
  id: number;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
  orderIndex: number;
}

interface BillDetail {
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
  createdAt: string;
  items: BillItemDetail[];
}

export default function BillDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [bill, setBill] = useState<BillDetail | null>(null);
  const [companySettings, setCompanySettings] = useState<
    Record<string, string | null>
  >({});
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();
  const router = useRouter();

  useEffect(() => {
    Promise.all([
      fetch(`/api/bills/${id}`).then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ]).then(([b, settings]) => {
      setBill(b);
      setCompanySettings(settings);
      setLoading(false);
    });
  }, [id]);

  const handlePrint = () => {
    const printContent = document.getElementById("bill-preview");
    if (!printContent) return;
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`
      <html>
      <head>
        <title>Bill ${bill?.billNumber}</title>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
        <style>
          body { margin: 0; padding: 20px; font-family: 'Inter', sans-serif; }
          * { box-sizing: border-box; }
          ${billPrintStyles}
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
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const generatePDF = async () => {
    if (!bill) return;
    try {
      const printContent = document.getElementById("bill-preview");
      if (!printContent) {
        showToast("Preview not found", "error");
        return;
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (!(window as any).html2pdf) {
        const script = document.createElement("script");
        script.src =
          "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
        document.head.appendChild(script);
        await new Promise((resolve, reject) => {
          script.onload = resolve;
          script.onerror = reject;
        });
      }
      const opt = {
        margin: [0.3, 0.3, 0.3, 0.3],
        filename: `Bill-${bill.billNumber}.pdf`,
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

      // Company header
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: companySettings.companyName || "My Company",
              bold: true,
              size: 36,
              color: "B91C3C",
            }),
          ],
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

      // Bill & customer info
      children.push(new Paragraph({ children: [new TextRun({ text: "Bill No: ", bold: true, size: 22 }), new TextRun({ text: bill.billNumber, size: 22 })] }));
      children.push(new Paragraph({ children: [new TextRun({ text: "Date: ", bold: true, size: 22 }), new TextRun({ text: formatDate(bill.billDate), size: 22 })] }));
      children.push(new Paragraph({ children: [] }));
      children.push(new Paragraph({ children: [new TextRun({ text: "Bill To: ", bold: true, size: 22 }), new TextRun({ text: bill.customerName, size: 22 })] }));
      if (bill.customerAddress) {
        children.push(new Paragraph({ children: [new TextRun({ text: bill.customerAddress, size: 20, color: "555555" })] }));
      }
      children.push(new Paragraph({ children: [] }));

      // Items table
      const thinBorder = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };
      const cellBorders = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };

      const headerRow = new TableRow({
        children: [
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Sr.", bold: true, size: 18 })], alignment: AlignmentType.CENTER })], width: { size: 600, type: WidthType.DXA }, borders: cellBorders }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Description", bold: true, size: 18 })] })], width: { size: 5000, type: WidthType.DXA }, borders: cellBorders }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Qty", bold: true, size: 18 })], alignment: AlignmentType.CENTER })], width: { size: 1000, type: WidthType.DXA }, borders: cellBorders }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Rate", bold: true, size: 18 })], alignment: AlignmentType.RIGHT })], width: { size: 1200, type: WidthType.DXA }, borders: cellBorders }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Amount", bold: true, size: 18 })], alignment: AlignmentType.RIGHT })], width: { size: 1400, type: WidthType.DXA }, borders: cellBorders }),
        ],
      });

      const dataRows = bill.items.map(
        (item, i) =>
          new TableRow({
            children: [
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: String(i + 1), size: 20 })], alignment: AlignmentType.CENTER })], borders: cellBorders }),
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: item.description, size: 20 })] })], borders: cellBorders }),
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: String(item.quantity), size: 20 })], alignment: AlignmentType.CENTER })], borders: cellBorders }),
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: `₹${item.rate.toLocaleString("en-IN")}`, size: 20 })], alignment: AlignmentType.RIGHT })], borders: cellBorders }),
              new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: `₹${item.amount.toLocaleString("en-IN")}`, size: 20, bold: true })], alignment: AlignmentType.RIGHT })], borders: cellBorders }),
            ],
          })
      );

      children.push(new Table({ rows: [headerRow, ...dataRows], width: { size: 100, type: WidthType.PERCENTAGE } }));
      children.push(new Paragraph({ children: [] }));

      // Totals
      children.push(new Paragraph({ children: [new TextRun({ text: `Total Amount: ₹${bill.totalAmount.toLocaleString("en-IN")}`, bold: true, size: 22 })], alignment: AlignmentType.RIGHT }));
      if (bill.lessAdvance > 0) {
        children.push(new Paragraph({ children: [new TextRun({ text: `Less Advance: ₹${bill.lessAdvance.toLocaleString("en-IN")}`, size: 22 })], alignment: AlignmentType.RIGHT }));
        children.push(new Paragraph({ children: [new TextRun({ text: `Balance: ₹${bill.balanceAmount.toLocaleString("en-IN")}`, size: 22 })], alignment: AlignmentType.RIGHT }));
      }
      if (bill.gstEnabled && bill.gstPercent > 0) {
        children.push(new Paragraph({ children: [new TextRun({ text: `GST (${bill.gstPercent}%): ₹${bill.gstAmount.toLocaleString("en-IN")}`, size: 22 })], alignment: AlignmentType.RIGHT }));
      }
      children.push(new Paragraph({ children: [new TextRun({ text: `${bill.gstEnabled ? "Final Amount" : "Grand Total"}: ₹${bill.finalAmount.toLocaleString("en-IN")}`, bold: true, size: 28, color: "B91C3C" })], alignment: AlignmentType.RIGHT }));
      children.push(new Paragraph({ children: [] }));
      children.push(new Paragraph({ children: [new TextRun({ text: "Amount in Words: ", bold: true, size: 20 }), new TextRun({ text: bill.amountInWords, italics: true, size: 20 })] }));
      children.push(new Paragraph({ children: [] }));

      // Bank details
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

  return (
    <div className="p-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link href="/bills" className="btn-icon">
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-white">
              Bill{" "}
              <span className="text-brand-400 font-mono">
                {bill.billNumber}
              </span>
            </h1>
            <p className="text-surface-200 text-sm">
              Created{" "}
              {new Date(bill.createdAt).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/bills/${bill.id}/edit`}
            className="btn-secondary"
          >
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
          amountInWords={bill.amountInWords}
        />
      </div>
    </div>
  );
}
