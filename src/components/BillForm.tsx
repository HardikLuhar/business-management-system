"use client";

import { useEffect, useState, useCallback } from "react";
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
import { useBusiness } from "@/components/BusinessContext";
import { useUnsavedChanges } from "@/components/UnsavedChangesContext";
import {
  CustomerConflictModal,
  type CustomerConflictState,
} from "@/components/CustomerConflictModal";

interface ClientSuggestion {
  id: number;
  name: string;
  contact: string;
  address: string;
}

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
  const { activeBusinessId, activeBusiness } = useBusiness();
  const { setDirty } = useUnsavedChanges();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(mode === "edit" || Boolean(quotationId));
  const [saving, setSaving] = useState(false);

  const [billNumber, setBillNumber] = useState("");
  const [billDate, setBillDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerContact, setCustomerContact] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [clientSuggestions, setClientSuggestions] = useState<ClientSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [clientConflict, setClientConflict] = useState<CustomerConflictState | null>(null);

  useEffect(() => {
    const isDirty = Boolean(customerName.trim() || customerContact.trim() || customerAddress.trim());
    setDirty("bill-form", !loading && isDirty);
    return () => setDirty("bill-form", false);
  }, [loading, customerName, customerContact, customerAddress, setDirty]);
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
            clientId?: number | null;
            client?: { id: number; name: string; contact: string; address: string } | null;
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
          setSelectedClientId(bill.clientId ?? bill.client?.id ?? null);
          setCustomerName(bill.customerName || "");
          setCustomerContact(bill.client?.contact || "");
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
            clientId?: number;
            client?: { id: number; name: string; contact?: string; address: string };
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
          setBillNumber("");
          setSelectedClientId(q.client?.id ?? q.clientId ?? null);
          setCustomerName(q.client?.name || "");
          setCustomerContact(q.client?.contact || "");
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

  // Suggest next business-scoped bill number for new standalone bills
  useEffect(() => {
    if (mode !== "create" || quotationId) return;
    let active = true;
    fetch(`/api/businesses/next-number?type=bill&businessId=${activeBusinessId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.nextNumber) {
          setBillNumber(data.nextNumber);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [mode, quotationId, activeBusinessId]);

  const searchClients = useCallback(async (query: string) => {
    if (!query || query.length < 2) {
      setClientSuggestions([]);
      return;
    }
    try {
      const res = await fetch(`/api/clients?search=${encodeURIComponent(query)}`);
      const data = await res.json();
      setClientSuggestions(Array.isArray(data) ? data : []);
      setShowSuggestions(Array.isArray(data) && data.length > 0);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => searchClients(customerName), 300);
    return () => clearTimeout(timer);
  }, [customerName, searchClients]);

  const selectClient = (client: ClientSuggestion) => {
    setSelectedClientId(client.id);
    setCustomerName(client.name);
    setCustomerContact(client.contact || "");
    setCustomerAddress(client.address || "");
    setShowSuggestions(false);
  };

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

  const saveBill = async (
    clientResolution?: "use_existing" | "update_name" | "create_new"
  ) => {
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
        businessId: activeBusinessId,
        clientId: selectedClientId,
        billNumber: billNumber.trim(),
        billDate,
        customerName: customerName.trim(),
        customerContact: customerContact.trim(),
        customerAddress,
        clientResolution,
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
        setDirty("bill-form", false);
        setClientConflict(null);
        const saved = await res.json();
        showToast(mode === "edit" ? "Bill updated successfully!" : "Bill created successfully!");
        router.push(mode === "edit" ? `/bills/${billId}` : `/bills/${saved.id}`);
      } else {
        const data = await res.json().catch(() => ({}));
        if (res.status === 409 && data.code === "PHONE_NAME_CONFLICT") {
          setClientConflict({
            message: data.error,
            existingClient: data.existingClient,
            incoming: data.incoming,
          });
          setSaving(false);
          return;
        }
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
      showToast("Choose Save as PDF in the print dialog");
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
        <div className="text-ink-secondary">Loading bill...</div>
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
          <h1 className="text-2xl font-bold text-ink">
            {mode === "edit" ? (
              <>
                Edit Bill <span className="text-forest font-mono">{billNumber}</span>
              </>
            ) : (
              "Create New Bill"
            )}
          </h1>
          <p className="text-ink-secondary text-sm">
            {mode === "edit" ? "Update bill details and items" : "Generate a professional invoice"}
          </p>
        </div>
      </div>

      {/* Conversion reminder banner */}
      {fromConversion && (
        <div className="mb-6 rounded-xl bg-warning-bg border border-warning-border px-4 py-3 flex items-center gap-3 text-warning-fg text-sm">
          <AlertCircle size={18} className="text-warning-fg shrink-0" />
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
                    ? "bg-forest-soft text-forest border border-[#cbd8ce]"
                    : isCompleted
                    ? "bg-success-bg text-success-fg border border-success-border"
                    : "bg-subtle/60 text-ink-secondary border border-line"
                }`}
              >
                <Icon size={16} />
                {s.label}
              </button>
              {i < STEPS.length - 1 && (
                <div
                  className={`w-8 h-0.5 ${
                    isCompleted ? "bg-success-border" : "bg-surface-500/30"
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
            <h2 className="text-base font-semibold text-ink mb-5 flex items-center gap-2">
              <FileText size={18} className="text-forest" />
              Bill Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="form-label">Bill Number</label>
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
            <h2 className="text-base font-semibold text-ink mb-5 flex items-center gap-2">
              <User size={18} className="text-forest" />
              Customer Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="relative">
                <label className="form-label">
                  Client Name <span className="text-danger-fg">*</span>
                </label>
                <input
                  className="form-input"
                  placeholder="Enter client name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  onFocus={() => clientSuggestions.length > 0 && setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                />
                {selectedClientId ? (
                  <div className="mt-1 flex items-center justify-between text-[11px] text-success-fg">
                    <span>Linked to customer #{selectedClientId}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedClientId(null)}
                      className="text-ink-muted hover:text-ink underline"
                    >
                      Unlink / Create New
                    </button>
                  </div>
                ) : (
                  customerName.trim() && (
                    <div className="mt-1 text-[11px] text-ink-muted">
                      {customerContact.trim()
                        ? `Will match by phone or create new (${activeBusiness?.name || "Catering"})`
                        : "No phone entered — pick a suggestion or a new customer will be created"}
                    </div>
                  )
                )}
                {showSuggestions && (
                  <div className="absolute z-10 top-full left-0 right-0 mt-1 bg-card border border-line-strong rounded-xl shadow-xl max-h-56 overflow-y-auto">
                    {clientSuggestions.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => selectClient(c)}
                        className="w-full text-left px-4 py-3 hover:bg-subtle transition-colors text-sm border-b border-line last:border-b-0"
                      >
                        <div className="font-medium text-ink">{c.name}</div>
                        <div className="text-ink-secondary text-xs">{c.contact || "No phone"}</div>
                        {c.address && (
                          <div className="text-ink-muted text-xs truncate">{c.address}</div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <label className="form-label">Contact Number (for customer matching)</label>
                <input
                  className="form-input"
                  placeholder="Phone number"
                  value={customerContact}
                  onChange={(e) => setCustomerContact(e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <label className="form-label">Client Address (printed on bill)</label>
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
                <h2 className="text-base font-semibold text-ink flex items-center gap-2">
                  <FileText size={18} className="text-forest" />
                  Bill Items
                </h2>
                <p className="text-xs text-ink-muted mt-1">
                  {isDirectTotal
                    ? "List all items without individual prices and enter a single direct total below."
                    : "Enter quantity and rate for each item."}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex rounded-xl bg-subtle/70 p-1 border border-line">
                  <button
                    type="button"
                    onClick={() => switchPricingMode(false)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      !isDirectTotal
                        ? "bg-forest text-white"
                        : "text-ink-secondary hover:text-ink"
                    }`}
                  >
                    Item-wise Pricing
                  </button>
                  <button
                    type="button"
                    onClick={() => switchPricingMode(true)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      isDirectTotal
                        ? "bg-forest text-white"
                        : "text-ink-secondary hover:text-ink"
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
                      <td className="text-center text-ink-secondary">{i + 1}</td>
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
                          <td className="text-right font-semibold text-ink">
                            ₹{item.amount.toLocaleString("en-IN")}
                          </td>
                        </>
                      )}
                      <td>
                        <button
                          className="btn-icon text-danger-fg hover:text-danger-fg"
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

            <div className="flex justify-end mt-4 pt-4 border-t border-line">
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
                  <span className="text-ink-secondary text-sm mr-4">Total Amount:</span>
                  <span className="text-xl font-bold text-ink">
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
            <h2 className="text-base font-semibold text-ink mb-5 flex items-center gap-2">
              <IndianRupee size={18} className="text-forest" />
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
                  <span className="text-ink font-medium">Total Amount</span>
                  <span className="text-xl font-bold text-ink">
                    ₹{totalAmount.toLocaleString("en-IN")}
                  </span>
                </div>
              )}

              <div className="pt-4 border-t border-line">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gstEnabled}
                    onChange={(e) => setGstEnabled(e.target.checked)}
                    className="w-4 h-4 rounded accent-brand-500"
                  />
                  <span className="text-ink font-medium">Apply GST</span>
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
                    <span className="text-ink-secondary text-sm">GST Amount</span>
                    <span className="text-ink font-semibold">
                      ₹{gstAmount.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex justify-between items-center py-2 border-t border-line">
                <span className="text-ink font-semibold">Final Amount</span>
                <span className="text-xl font-bold text-ink">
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

              <div className="flex justify-between items-center py-3 border-t-2 border-[#cbd8ce] mt-2">
                <span className="text-ink font-bold text-lg">
                  Balance Due
                </span>
                <span className="text-2xl font-bold text-forest">
                  ₹{balanceAmount.toLocaleString("en-IN")}
                </span>
              </div>

              <div className="bg-subtle/60 rounded-xl p-3 border border-line">
                <p className="text-xs text-ink-secondary mb-1">Amount in Words</p>
                <p className="text-sm text-ink italic">{amountInWords}</p>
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
              <button className="btn-secondary" onClick={generatePDF} title="Choose Save as PDF">
                <FileText size={16} />
                PDF
              </button>
              <button className="btn-secondary" onClick={generateDocx}>
                <FileType size={16} />
                DOCX
              </button>
              <button className="btn-primary" onClick={() => saveBill()} disabled={saving}>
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
      {clientConflict && (
        <CustomerConflictModal
          conflict={clientConflict}
          submitting={saving}
          onResolve={(action) => saveBill(action)}
          onCancel={() => setClientConflict(null)}
        />
      )}
    </div>
  );
}
