"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Eye,
  FileText,
  User,
  IndianRupee,
  Printer,
  FileType,
  AlertCircle,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useRouter } from "next/navigation";
import { BillPreview } from "@/components/BillPreview";
import { calculateBillAmounts, roundCurrency } from "@/lib/billCalculations";
import { numberToWords } from "@/lib/amountInWords";
import { downloadElementAsPdf, printElementById } from "@/lib/printAndPdf";
import Link from "next/link";

export interface BillItemRow {
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

interface BillFormProps {
  mode: "create" | "edit";
  billId?: string;
  quotationId?: string;
  fromConversion?: boolean;
}

const STEPS = [
  { id: 1, label: "Details", icon: User },
  { id: 2, label: "Items", icon: FileText },
  { id: 3, label: "Summary", icon: IndianRupee },
  { id: 4, label: "Preview", icon: Eye },
];

export function BillForm({ mode, billId, quotationId, fromConversion = false }: BillFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(mode === "edit" || Boolean(quotationId));
  const [saving, setSaving] = useState(false);

  const [billNumber, setBillNumber] = useState("");
  const [billDate, setBillDate] = useState(new Date().toISOString().slice(0, 10));
  const [customerName, setCustomerName] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [linkedQuotationId, setLinkedQuotationId] = useState<number | null>(
    quotationId ? parseInt(quotationId, 10) || null : null
  );
  const [items, setItems] = useState<BillItemRow[]>([
    { description: "", quantity: 1, rate: 0, amount: 0 },
  ]);
  const [lessAdvance, setLessAdvance] = useState<number>(0);
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstPercent, setGstPercent] = useState<number>(0);
  const [isDirectTotal, setIsDirectTotal] = useState(false);
  const [directTotal, setDirectTotal] = useState<number>(0);
  const [recordedPaymentsTotal, setRecordedPaymentsTotal] = useState<number>(0);
  const [companySettings, setCompanySettings] = useState<Record<string, string | null>>({});

  useEffect(() => {
    let active = true;
    const requests: Promise<unknown>[] = [fetch("/api/settings").then((r) => r.json())];
    if (mode === "edit" && billId) {
      requests.push(fetch(`/api/bills/${billId}`).then((r) => r.json()));
    } else if (mode === "create" && quotationId) {
      requests.push(fetch(`/api/quotations/${quotationId}`).then((r) => r.json()));
    }

    Promise.all(requests)
      .then(([settings, entity]) => {
        if (!active) return;
        setCompanySettings((settings as Record<string, string | null>) || {});

        if (mode === "edit" && entity) {
          const bill = entity as {
            billNumber: string;
            billDate: string;
            customerName: string;
            customerAddress: string;
            quotationId?: number | null;
            totalAmount?: number;
            lessAdvance?: number;
            gstEnabled?: boolean;
            gstPercent?: number;
            isDirectTotal?: boolean;
            payments?: { amount: number }[];
            items?: BillItemRow[];
          };
          setBillNumber(bill.billNumber || "");
          setBillDate(bill.billDate || "");
          setCustomerName(bill.customerName || "");
          setCustomerAddress(bill.customerAddress || "");
          setLinkedQuotationId(bill.quotationId ?? null);
          setLessAdvance(bill.lessAdvance || 0);
          setGstEnabled(Boolean(bill.gstEnabled));
          setGstPercent(bill.gstPercent || 0);
          setIsDirectTotal(Boolean(bill.isDirectTotal));
          setDirectTotal(bill.totalAmount || 0);
          setRecordedPaymentsTotal(
            roundCurrency((bill.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0))
          );
          setItems(
            bill.items && bill.items.length > 0
              ? bill.items.map((item) => ({
                  description: item.description,
                  quantity: item.quantity,
                  rate: item.rate,
                  amount: item.amount,
                }))
              : [{ description: "", quantity: 1, rate: 0, amount: 0 }]
          );
        } else if (mode === "create" && quotationId && entity) {
          const q = entity as {
            id: number;
            quotationNumber: string;
            quotationType: string;
            isDirectTotal?: boolean;
            directTotal?: number;
            client?: { name: string; address: string };
            eventAddress?: string;
            venue?: string;
            decorationCharge?: number;
            decorationItems?: string;
            liveCounterCharge?: number;
            otherCharges?: number;
            otherChargesNote?: string;
            days?: {
              date: string;
              sessions: { time: string; guests: number; ratePerPerson: number }[];
            }[];
          };
          setBillNumber(`INV-${q.quotationNumber || q.id}`);
          setCustomerName(q.client?.name || "");
          setCustomerAddress(q.eventAddress || q.client?.address || q.venue || "");
          setLinkedQuotationId(q.id);
          if (q.isDirectTotal) {
            setIsDirectTotal(true);
            setDirectTotal(q.directTotal || 0);
          }

          const generatedItems: BillItemRow[] = [];
          if (q.quotationType !== "Decoration Only" && q.days) {
            for (const day of q.days) {
              for (const session of day.sessions) {
                if (session.guests > 0 || session.ratePerPerson > 0) {
                  generatedItems.push({
                    description: `Catering — ${day.date} (${session.time})`,
                    quantity: session.guests || 1,
                    rate: session.ratePerPerson || 0,
                    amount: (session.guests || 1) * (session.ratePerPerson || 0),
                  });
                }
              }
            }
          }
          let decItems: { name: string; quantity: number; price: number }[] = [];
          try {
            decItems = JSON.parse(q.decorationItems || "[]");
          } catch {
            decItems = [];
          }
          if (decItems.length > 0) {
            for (const d of decItems) {
              generatedItems.push({
                description: d.name || "Decoration Item",
                quantity: d.quantity || 1,
                rate: d.price || 0,
                amount: (d.quantity || 1) * (d.price || 0),
              });
            }
          } else if (q.decorationCharge && q.decorationCharge > 0) {
            generatedItems.push({
              description: "Decoration & Arrangement Charges",
              quantity: 1,
              rate: q.decorationCharge,
              amount: q.decorationCharge,
            });
          }
          if (q.liveCounterCharge && q.liveCounterCharge > 0) {
            generatedItems.push({
              description: "Live Counter Charges",
              quantity: 1,
              rate: q.liveCounterCharge,
              amount: q.liveCounterCharge,
            });
          }
          if (q.otherCharges && q.otherCharges > 0) {
            generatedItems.push({
              description: q.otherChargesNote || "Other Charges",
              quantity: 1,
              rate: q.otherCharges,
              amount: q.otherCharges,
            });
          }
          if (generatedItems.length > 0) {
            setItems(generatedItems);
          }
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          showToast("Failed to load data", "error");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [mode, billId, quotationId, showToast]);

  const itemsTotalAmount = items.reduce((sum, item) => sum + item.amount, 0);
  const rawTotalAmount = isDirectTotal ? directTotal : itemsTotalAmount;
  const {
    totalAmount,
    gstAmount,
    finalAmount,
    balanceAmount,
  } = calculateBillAmounts({
    totalAmount: rawTotalAmount,
    gstEnabled,
    gstPercent,
    lessAdvance,
  });
  const amountInWords = numberToWords(Math.round(finalAmount));

  const switchPricingMode = (direct: boolean) => {
    if (direct && !isDirectTotal && directTotal === 0 && itemsTotalAmount > 0) {
      setDirectTotal(itemsTotalAmount);
    }
    setIsDirectTotal(direct);
  };

  const addRow = () => {
    setItems([...items, { description: "", quantity: 1, rate: 0, amount: 0 }]);
  };

  const removeRow = (index: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (
    index: number,
    field: keyof BillItemRow,
    value: string | number
  ) => {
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
      showToast("Bill number is required.", "error");
      setStep(1);
      return;
    }
    if (!customerName.trim()) {
      showToast("Customer name is required.", "error");
      setStep(1);
      return;
    }
    if (lessAdvance < 0) {
      showToast("Advance amount cannot be negative.", "error");
      setStep(3);
      return;
    }
    if (lessAdvance > finalAmount + 0.001) {
      showToast(
        `Advance amount (₹${lessAdvance.toLocaleString("en-IN")}) cannot exceed final amount (₹${finalAmount.toLocaleString("en-IN")}).`,
        "error"
      );
      setStep(3);
      return;
    }
    const coveredAmount = roundCurrency(lessAdvance + recordedPaymentsTotal);
    if (mode === "edit" && finalAmount < coveredAmount - 0.001) {
      showToast(
        `Final amount (₹${finalAmount.toLocaleString("en-IN")}) cannot be less than advance plus recorded payments (₹${coveredAmount.toLocaleString("en-IN")}).`,
        "error"
      );
      setStep(3);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        billNumber: billNumber.trim(),
        billDate,
        customerName: customerName.trim(),
        customerAddress,
        quotationId: linkedQuotationId,
        totalAmount,
        lessAdvance,
        balanceAmount,
        gstEnabled,
        gstPercent,
        gstAmount,
        finalAmount,
        isDirectTotal,
        amountInWords,
        items: items
          .filter((item) => item.description.trim())
          .map((item, i) => ({
            description: item.description,
            quantity: isDirectTotal ? 1 : item.quantity,
            rate: isDirectTotal ? 0 : item.rate,
            amount: isDirectTotal ? 0 : item.amount,
            orderIndex: i,
          })),
      };

      const url = mode === "edit" ? `/api/bills/${billId}` : "/api/bills";
      const method = mode === "edit" ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const saved = await res.json();
        showToast(mode === "edit" ? "Bill updated successfully!" : "Bill created successfully!");
        router.push(mode === "edit" ? `/bills/${billId}` : `/bills/${saved.id}`);
      } else {
        const data = await res.json().catch(() => ({}));
        const msg = data.error || "Failed to save bill";
        showToast(msg, "error");
        if (res.status === 409 || String(msg).toLowerCase().includes("bill number")) {
          setStep(1);
        }
      }
    } catch {
      showToast("Failed to save bill", "error");
    }
    setSaving(false);
  };

  const handlePrint = async () => {
    const ok = await printElementById("bill-preview", `Bill ${billNumber}`);
    if (!ok) {
      showToast("Preview not found", "error");
    }
  };

  const generatePDF = async () => {
    try {
      await downloadElementAsPdf("bill-preview", `Bill-${billNumber || "draft"}.pdf`, 0.3);
      showToast("PDF downloaded!");
    } catch (e) {
      console.error(e);
      showToast("Failed to generate PDF", "error");
    }
  };

  const generateDocx = async () => {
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
            children: [
              new TextRun({
                text: companySettings.address,
                size: 18,
                color: "666666",
              }),
            ],
            alignment: AlignmentType.CENTER,
          })
        );
      }
      if (companySettings.contact1) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `Tel: ${companySettings.contact1}${
                  companySettings.contact2 ? " | " + companySettings.contact2 : ""
                }`,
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
            children: [
              new TextRun({
                text: `GSTIN: ${companySettings.gst}`,
                size: 18,
                color: "666666",
              }),
            ],
            alignment: AlignmentType.CENTER,
          })
        );
      }

      children.push(new Paragraph({ children: [] }));
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: "INVOICE / BILL", bold: true, size: 28, color: "B91C3C" }),
          ],
          alignment: AlignmentType.CENTER,
        })
      );
      children.push(new Paragraph({ children: [] }));

      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: "Bill No: ", bold: true, size: 22 }),
            new TextRun({ text: billNumber, size: 22 }),
          ],
        })
      );
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: "Date: ", bold: true, size: 22 }),
            new TextRun({
              text: billDate
                ? new Date(billDate + "T00:00:00").toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                : "",
              size: 22,
            }),
          ],
        })
      );
      children.push(new Paragraph({ children: [] }));

      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: "Bill To: ", bold: true, size: 22 }),
            new TextRun({ text: customerName, size: 22 }),
          ],
        })
      );
      if (customerAddress) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: customerAddress, size: 20, color: "555555" }),
            ],
          })
        );
      }
      children.push(new Paragraph({ children: [] }));

      const thinBorder = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };
      const cellBorders = {
        top: thinBorder,
        bottom: thinBorder,
        left: thinBorder,
        right: thinBorder,
      };

      const headerRow = new TableRow({
        children: [
          new TableCell({
            children: [
              new Paragraph({
                children: [new TextRun({ text: "Sr.", bold: true, size: 18 })],
                alignment: AlignmentType.CENTER,
              }),
            ],
            width: { size: 600, type: WidthType.DXA },
            borders: cellBorders,
          }),
          new TableCell({
            children: [
              new Paragraph({
                children: [new TextRun({ text: "Description", bold: true, size: 18 })],
              }),
            ],
            width: { size: isDirectTotal ? 8000 : 5000, type: WidthType.DXA },
            borders: cellBorders,
          }),
          ...(isDirectTotal
            ? []
            : [
                new TableCell({
                  children: [
                    new Paragraph({
                      children: [new TextRun({ text: "Qty", bold: true, size: 18 })],
                      alignment: AlignmentType.CENTER,
                    }),
                  ],
                  width: { size: 1000, type: WidthType.DXA },
                  borders: cellBorders,
                }),
                new TableCell({
                  children: [
                    new Paragraph({
                      children: [new TextRun({ text: "Rate", bold: true, size: 18 })],
                      alignment: AlignmentType.RIGHT,
                    }),
                  ],
                  width: { size: 1200, type: WidthType.DXA },
                  borders: cellBorders,
                }),
                new TableCell({
                  children: [
                    new Paragraph({
                      children: [new TextRun({ text: "Amount", bold: true, size: 18 })],
                      alignment: AlignmentType.RIGHT,
                    }),
                  ],
                  width: { size: 1400, type: WidthType.DXA },
                  borders: cellBorders,
                }),
              ]),
        ],
      });

      const dataRows = items
        .filter((item) => item.description.trim())
        .map(
          (item, i) =>
            new TableRow({
              children: [
                new TableCell({
                  children: [
                    new Paragraph({
                      children: [new TextRun({ text: String(i + 1), size: 20 })],
                      alignment: AlignmentType.CENTER,
                    }),
                  ],
                  borders: cellBorders,
                }),
                new TableCell({
                  children: [
                    new Paragraph({
                      children: [new TextRun({ text: item.description, size: 20 })],
                    }),
                  ],
                  borders: cellBorders,
                }),
                ...(isDirectTotal
                  ? []
                  : [
                      new TableCell({
                        children: [
                          new Paragraph({
                            children: [new TextRun({ text: String(item.quantity), size: 20 })],
                            alignment: AlignmentType.CENTER,
                          }),
                        ],
                        borders: cellBorders,
                      }),
                      new TableCell({
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({
                                text: `₹${item.rate.toLocaleString("en-IN")}`,
                                size: 20,
                              }),
                            ],
                            alignment: AlignmentType.RIGHT,
                          }),
                        ],
                        borders: cellBorders,
                      }),
                      new TableCell({
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({
                                text: `₹${item.amount.toLocaleString("en-IN")}`,
                                size: 20,
                                bold: true,
                              }),
                            ],
                            alignment: AlignmentType.RIGHT,
                          }),
                        ],
                        borders: cellBorders,
                      }),
                    ]),
              ],
            })
        );

      children.push(
        new Table({
          rows: [headerRow, ...dataRows],
          width: { size: 100, type: WidthType.PERCENTAGE },
        })
      );

      children.push(new Paragraph({ children: [] }));
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `Total Amount: ₹${totalAmount.toLocaleString("en-IN")}`,
              bold: true,
              size: 22,
            }),
          ],
          alignment: AlignmentType.RIGHT,
        })
      );

      if (gstEnabled && (gstPercent > 0 || gstAmount > 0)) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `GST (${gstPercent}%): ₹${gstAmount.toLocaleString("en-IN")}`,
                size: 22,
              }),
            ],
            alignment: AlignmentType.RIGHT,
          })
        );
      }

      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `Final Amount: ₹${finalAmount.toLocaleString("en-IN")}`,
              bold: true,
              size: 24,
            }),
          ],
          alignment: AlignmentType.RIGHT,
        })
      );

      if (lessAdvance > 0) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `Less Advance: ₹${lessAdvance.toLocaleString("en-IN")}`,
                size: 22,
              }),
            ],
            alignment: AlignmentType.RIGHT,
          })
        );
      }

      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `Balance Due: ₹${balanceAmount.toLocaleString("en-IN")}`,
              bold: true,
              size: 28,
              color: "B91C3C",
            }),
          ],
          alignment: AlignmentType.RIGHT,
        })
      );

      children.push(new Paragraph({ children: [] }));
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: "Amount in Words: ", bold: true, size: 20 }),
            new TextRun({ text: amountInWords, italics: true, size: 20 }),
          ],
        })
      );

      if (companySettings.bankName) {
        children.push(new Paragraph({ children: [] }));
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: "Bank / Payment Details", bold: true, size: 20 }),
            ],
          })
        );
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
            children.push(
              new Paragraph({
                children: [
                  new TextRun({ text: `${label}: `, bold: true, size: 18, color: "666666" }),
                  new TextRun({ text: value, size: 18 }),
                ],
              })
            );
          }
        });
      }

      const docFile = new Document({ sections: [{ children }] });
      const blob = await Packer.toBlob(docFile);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Bill-${billNumber || "draft"}.docx`;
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
        <div className="text-surface-200">Loading bill...</div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link href={mode === "edit" && billId ? `/bills/${billId}` : "/bills"} className="btn-icon">
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-white">
            {mode === "edit" ? (
              <>
                Edit Bill <span className="text-brand-400 font-mono">{billNumber}</span>
              </>
            ) : (
              "Create New Bill"
            )}
          </h1>
          <p className="text-surface-200 text-sm">
            {mode === "edit" ? "Update bill details and items" : "Generate a professional invoice"}
          </p>
        </div>
      </div>

      {/* Conversion reminder banner */}
      {fromConversion && (
        <div className="mb-6 rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 flex items-center gap-3 text-amber-200 text-sm">
          <AlertCircle size={18} className="text-amber-400 shrink-0" />
          <span>
            Bill created from quotation. Please check <strong>GST settings</strong>, advance amount, and bill details before saving.
          </span>
        </div>
      )}

      {/* Step Indicator */}
      <div className="flex items-center gap-2 mb-8 flex-wrap">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const isActive = step === s.id;
          const isCompleted = step > s.id;
          return (
            <div key={s.id} className="flex items-center gap-2">
              <button
                onClick={() => setStep(s.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? "bg-brand-600/20 text-brand-400 border border-brand-500/30"
                    : isCompleted
                    ? "bg-emerald-600/10 text-emerald-400 border border-emerald-500/20"
                    : "bg-surface-700/50 text-surface-200 border border-surface-500/20"
                }`}
              >
                <Icon size={16} />
                {s.label}
              </button>
              {i < STEPS.length - 1 && (
                <div
                  className={`w-8 h-0.5 ${
                    isCompleted ? "bg-emerald-500/30" : "bg-surface-500/30"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Step 1: Details */}
      {step === 1 && (
        <div className="animate-fade-in space-y-6">
          <div className="glass-card p-6">
            <h2 className="text-base font-semibold text-white mb-5 flex items-center gap-2">
              <FileText size={18} className="text-brand-400" />
              Bill Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="form-label">
                  Bill Number <span className="text-red-400">*</span>
                </label>
                <input
                  className="form-input"
                  placeholder="Enter bill number"
                  value={billNumber}
                  onChange={(e) => setBillNumber(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label">Bill Date</label>
                <input
                  type="date"
                  className="form-input"
                  value={billDate}
                  onChange={(e) => setBillDate(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="glass-card p-6">
            <h2 className="text-base font-semibold text-white mb-5 flex items-center gap-2">
              <User size={18} className="text-brand-400" />
              Customer Information
            </h2>
            <div className="grid grid-cols-1 gap-5">
              <div>
                <label className="form-label">
                  Client Name <span className="text-red-400">*</span>
                </label>
                <input
                  className="form-input"
                  placeholder="Enter client name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label">Client Address</label>
                <textarea
                  className="form-textarea"
                  placeholder="Enter client address"
                  rows={2}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button className="btn-primary" onClick={() => setStep(2)}>
              Next: Items
              <FileText size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Items */}
      {step === 2 && (
        <div className="animate-fade-in space-y-6">
          <div className="glass-card p-6">
            <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
              <div>
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <FileText size={18} className="text-brand-400" />
                  Bill Items
                </h2>
                <p className="text-xs text-surface-300 mt-1">
                  {isDirectTotal
                    ? "List all items without individual prices and enter a single direct total below."
                    : "Enter quantity and rate for each item."}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex rounded-xl bg-surface-800/80 p-1 border border-surface-500/20">
                  <button
                    type="button"
                    onClick={() => switchPricingMode(false)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      !isDirectTotal
                        ? "bg-brand-500 text-white"
                        : "text-surface-200 hover:text-white"
                    }`}
                  >
                    Item-wise Pricing
                  </button>
                  <button
                    type="button"
                    onClick={() => switchPricingMode(true)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      isDirectTotal
                        ? "bg-brand-500 text-white"
                        : "text-surface-200 hover:text-white"
                    }`}
                  >
                    Direct Total Bill
                  </button>
                </div>
                <button className="btn-secondary" onClick={addRow}>
                  <Plus size={16} />
                  Add Row
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: "50px" }}>Sr.</th>
                    <th>Description</th>
                    {!isDirectTotal && (
                      <>
                        <th style={{ width: "100px" }}>Qty</th>
                        <th style={{ width: "120px" }}>Rate (₹)</th>
                        <th style={{ width: "130px" }}>Amount (₹)</th>
                      </>
                    )}
                    <th style={{ width: "50px" }}></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, i) => (
                    <tr key={i}>
                      <td className="text-center text-surface-200">{i + 1}</td>
                      <td>
                        <input
                          className="form-input"
                          placeholder="Item description"
                          value={item.description}
                          onChange={(e) => updateItem(i, "description", e.target.value)}
                        />
                      </td>
                      {!isDirectTotal && (
                        <>
                          <td>
                            <input
                              type="number"
                              className="form-input text-center"
                              value={item.quantity || ""}
                              min="0"
                              onChange={(e) => updateItem(i, "quantity", e.target.value)}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              className="form-input text-right"
                              value={item.rate || ""}
                              min="0"
                              onChange={(e) => updateItem(i, "rate", e.target.value)}
                            />
                          </td>
                          <td className="text-right font-semibold text-white">
                            ₹{item.amount.toLocaleString("en-IN")}
                          </td>
                        </>
                      )}
                      <td>
                        <button
                          className="btn-icon text-red-400 hover:text-red-300"
                          onClick={() => removeRow(i)}
                          disabled={items.length <= 1}
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end mt-4 pt-4 border-t border-surface-500/20">
              {isDirectTotal ? (
                <div className="w-full max-w-xs">
                  <label className="form-label text-right block">
                    Direct Total Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="form-input text-right text-lg font-bold"
                    placeholder="Enter direct total"
                    value={directTotal || ""}
                    onChange={(e) => setDirectTotal(parseFloat(e.target.value) || 0)}
                  />
                </div>
              ) : (
                <div className="text-right">
                  <span className="text-surface-200 text-sm mr-4">Total Amount:</span>
                  <span className="text-xl font-bold text-white">
                    ₹{totalAmount.toLocaleString("en-IN")}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-between">
            <button className="btn-secondary" onClick={() => setStep(1)}>
              <ArrowLeft size={16} />
              Back
            </button>
            <button className="btn-primary" onClick={() => setStep(3)}>
              Next: Summary
              <IndianRupee size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Summary */}
      {step === 3 && (
        <div className="animate-fade-in space-y-6">
          <div className="glass-card p-6">
            <h2 className="text-base font-semibold text-white mb-5 flex items-center gap-2">
              <IndianRupee size={18} className="text-brand-400" />
              Amount Summary
            </h2>

            <div className="space-y-4 max-w-md">
              {isDirectTotal ? (
                <div>
                  <label className="form-label">Direct Total Amount (₹)</label>
                  <input
                    type="number"
                    className="form-input text-lg font-bold"
                    placeholder="0"
                    value={directTotal || ""}
                    min="0"
                    onChange={(e) => setDirectTotal(parseFloat(e.target.value) || 0)}
                  />
                </div>
              ) : (
                <div className="flex justify-between items-center py-2">
                  <span className="text-surface-100 font-medium">Total Amount</span>
                  <span className="text-xl font-bold text-white">
                    ₹{totalAmount.toLocaleString("en-IN")}
                  </span>
                </div>
              )}

              <div className="pt-4 border-t border-surface-500/20">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gstEnabled}
                    onChange={(e) => setGstEnabled(e.target.checked)}
                    className="w-4 h-4 rounded accent-brand-500"
                  />
                  <span className="text-surface-100 font-medium">Apply GST</span>
                </label>
              </div>

              {gstEnabled && (
                <div className="animate-fade-in space-y-3 pl-7">
                  <div>
                    <label className="form-label">GST %</label>
                    <input
                      type="number"
                      className="form-input"
                      placeholder="18"
                      value={gstPercent || ""}
                      min="0"
                      max="100"
                      onChange={(e) => setGstPercent(parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div className="flex justify-between items-center py-1">
                    <span className="text-surface-200 text-sm">GST Amount</span>
                    <span className="text-white font-semibold">
                      ₹{gstAmount.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex justify-between items-center py-2 border-t border-surface-500/20">
                <span className="text-surface-100 font-semibold">Final Amount</span>
                <span className="text-xl font-bold text-white">
                  ₹{finalAmount.toLocaleString("en-IN")}
                </span>
              </div>

              <div>
                <label className="form-label">Less Advance (₹)</label>
                <input
                  type="number"
                  className="form-input"
                  placeholder="0"
                  value={lessAdvance || ""}
                  min="0"
                  onChange={(e) => setLessAdvance(parseFloat(e.target.value) || 0)}
                />
              </div>

              <div className="flex justify-between items-center py-3 border-t-2 border-brand-500/30 mt-2">
                <span className="text-white font-bold text-lg">
                  Balance Due
                </span>
                <span className="text-2xl font-bold text-brand-400">
                  ₹{balanceAmount.toLocaleString("en-IN")}
                </span>
              </div>

              <div className="bg-surface-700/50 rounded-xl p-3 border border-surface-500/20">
                <p className="text-xs text-surface-200 mb-1">Amount in Words</p>
                <p className="text-sm text-white italic">{amountInWords}</p>
              </div>
            </div>
          </div>

          <div className="flex justify-between">
            <button className="btn-secondary" onClick={() => setStep(2)}>
              <ArrowLeft size={16} />
              Back
            </button>
            <button className="btn-primary" onClick={() => setStep(4)}>
              Next: Preview
              <Eye size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Preview */}
      {step === 4 && (
        <div className="animate-fade-in space-y-6">
          <div className="glass-card p-4 flex items-center justify-between flex-wrap gap-3">
            <button className="btn-secondary" onClick={() => setStep(3)}>
              <ArrowLeft size={16} />
              Back
            </button>
            <div className="flex items-center gap-2">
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
              <button className="btn-primary" onClick={saveBill} disabled={saving}>
                <Save size={16} />
                {saving ? "Saving..." : mode === "edit" ? "Update Bill" : "Save Bill"}
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl overflow-hidden">
            <BillPreview
              companySettings={companySettings}
              billNumber={billNumber}
              billDate={billDate}
              customerName={customerName}
              customerAddress={customerAddress}
              items={items
                .filter((item) => item.description.trim())
                .map((item, idx) => ({ ...item, orderIndex: idx }))}
              totalAmount={totalAmount}
              lessAdvance={lessAdvance}
              balanceAmount={balanceAmount}
              gstEnabled={gstEnabled}
              gstPercent={gstPercent}
              gstAmount={gstAmount}
              finalAmount={finalAmount}
              isDirectTotal={isDirectTotal}
              amountInWords={amountInWords}
            />
          </div>
        </div>
      )}
    </div>
  );
}
