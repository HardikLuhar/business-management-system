"use client";

import { useEffect, useState, useCallback, use } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Search,
  Plus,
  Minus,
  ChevronDown,
  ChevronRight,
  Save,
  Users,
  Calendar,
  User,
  ChevronUp,
  BookmarkPlus,
  BookOpen,
  Trash2,
  FileText,
  Eye,
  Clock,
  IndianRupee,
  PenLine,
  Printer,
  FileType,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { useRouter } from "next/navigation";
import { QuotationPreview } from "@/components/QuotationPreview";
import { quotationPrintStyles } from "@/lib/printStyles";

interface SubCategory {
  id: number;
  name: string;
  orderIndex: number;
  categoryId: number;
}

interface Category {
  id: number;
  name: string;
  orderIndex: number;
  subCategories: SubCategory[];
}

interface FoodItem {
  id: number;
  gujaratiName: string;
  englishName: string | null;
  categoryId: number;
  subCategoryId: number | null;
  category: Category;
  subCategory: SubCategory | null;
}

interface SelectedItem {
  foodItemId: number;
  gujaratiName: string;
  englishName: string | null;
  categoryName: string;
  subCategoryName: string | null;
  orderIndex: number;
  isCustom?: boolean;
  customName?: string;
  customCategoryName?: string;
}

interface SessionData {
  time: string;
  guests: number;
  ratePerPerson: number;
  items: SelectedItem[];
}

interface DayData {
  date: string;
  sessions: SessionData[];
}

interface MenuTemplate {
  id: number;
  name: string;
  items: { foodItemId: number; foodItem: FoodItem }[];
}

interface DecorationItem {
  name: string;
  quantity: number;
  price: number;
}

interface Client {
  id: number;
  name: string;
  contact: string;
  altContact: string | null;
  address: string;
}

const STEPS = [
  { id: 1, label: "Client", icon: User },
  { id: 2, label: "Event", icon: Calendar },
  { id: 3, label: "Sessions", icon: Clock },
  { id: 4, label: "Extras", icon: FileText },
  { id: 5, label: "Preview", icon: Eye },
];

const SESSION_PRESETS = ["Morning", "Lunch", "Evening", "Dinner"];

export default function EditQuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { showToast } = useToast();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [quotationNumber, setQuotationNumber] = useState("");
  const [quotationType, setQuotationType] = useState<string>("Catering + Decoration");

  const activeSteps = STEPS.filter((s) => {
    if (quotationType === "Decoration Only" && s.id === 3) return false;
    return true;
  });
  const currentStepIndex = activeSteps.findIndex((s) => s.id === step);

  useEffect(() => {
    if (quotationType === "Decoration Only" && step === 3) {
      setStep(4);
    }
  }, [quotationType, step]);

  // Step 1: Client
  const [clientName, setClientName] = useState("");
  const [clientContact, setClientContact] = useState("");
  const [clientSuggestions, setClientSuggestions] = useState<Client[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [venue, setVenue] = useState("");
  const [eventAddress, setEventAddress] = useState("");
  const [eventType, setEventType] = useState("");
  const [specialNotes, setSpecialNotes] = useState("");

  // Step 2: Event days with sessions
  const [days, setDays] = useState<DayData[]>([
    { date: "", sessions: [] },
  ]);

  // Step 3: Session details - active session index
  const [activeSessionKey, setActiveSessionKey] = useState<string>(""); // "dayIdx-sessionIdx"

  // Menu building state
  const [allFoodItems, setAllFoodItems] = useState<FoodItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [expandedCategories, setExpandedCategories] = useState<Set<number>>(new Set());
  const [expandedSubCategories, setExpandedSubCategories] = useState<Set<string>>(new Set());
  const [menuSearch, setMenuSearch] = useState("");
  const [templates, setTemplates] = useState<MenuTemplate[]>([]);
  const [templateName, setTemplateName] = useState("");
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);

  // Custom item input
  const [customItemName, setCustomItemName] = useState("");
  const [customItemCategory, setCustomItemCategory] = useState("");
  const [customItemCounter, setCustomItemCounter] = useState(-1);

  // Step 4: Extras
  const [decorationItems, setDecorationItems] = useState<DecorationItem[]>([]);
  const [liveCounterCharge, setLiveCounterCharge] = useState<number>(0);
  const [otherCharges, setOtherCharges] = useState<number>(0);
  const [otherChargesNote, setOtherChargesNote] = useState("");
  const [extraNotes, setExtraNotes] = useState("");
  const [terms, setTerms] = useState("");
  const [showPricingTotal, setShowPricingTotal] = useState(true);

  // Computed decoration charge from items
  const decorationCharge = decorationItems.reduce((sum, item) => sum + item.quantity * item.price, 0);

  // Step 5: Preview
  const [companySettings, setCompanySettings] = useState<Record<string, string | null>>({});

  // Load data
  useEffect(() => {
    Promise.all([
      fetch("/api/food-items?activeOnly=true").then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
      fetch("/api/templates").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
      fetch(`/api/quotations/${id}`).then((r) => r.json()),
    ]).then(([foodItems, cats, tmpls, settings, quotation]) => {
      setAllFoodItems(foodItems);
      setCategories(cats);
      setTemplates(tmpls);
      setCompanySettings(settings);
      if (settings.terms && !quotation.terms) setTerms(settings.terms);

      // Populate form from quotation
      setQuotationNumber(quotation.quotationNumber);
      setClientName(quotation.client?.name || "");
      setClientContact(quotation.client?.contact || "");
      setVenue(quotation.venue || "");
      setEventAddress(quotation.eventAddress || "");
      setEventType(quotation.eventType || "");
      setSpecialNotes(quotation.notes || "");
      setLiveCounterCharge(quotation.liveCounterCharge || 0);
      setOtherCharges(quotation.otherCharges || 0);
      setOtherChargesNote(quotation.otherChargesNote || "");
      setExtraNotes(quotation.extraNotes || "");
      setTerms(quotation.terms || "");
      setShowPricingTotal(quotation.showPricingTotal !== undefined ? quotation.showPricingTotal : true);
      setQuotationType(quotation.quotationType || "Catering + Decoration");

      // Parse decoration items
      try {
        const decItems = JSON.parse(quotation.decorationItems || "[]");
        setDecorationItems(decItems);
      } catch {
        setDecorationItems([]);
      }

      // Populate days & sessions from quotation data
      if (quotation.days && quotation.days.length > 0) {
        const loadedDays: DayData[] = quotation.days.map((day: {
          date: string;
          sessions: {
            time: string;
            guests: number;
            ratePerPerson: number;
            items: {
              foodItemId: number | null;
              customName: string | null;
              customCategoryName: string | null;
              orderIndex: number;
              foodItem: { gujaratiName: string; englishName: string | null; category: { name: string }; subCategory?: { name: string } | null } | null;
            }[];
          }[];
        }) => ({
          date: day.date,
          sessions: day.sessions.map((session) => ({
            time: session.time,
            guests: session.guests,
            ratePerPerson: session.ratePerPerson,
            items: session.items.map((item, idx) => {
              const isCustom = !item.foodItemId || !item.foodItem;
              return {
                foodItemId: isCustom ? -(idx + 1) : item.foodItemId!,
                gujaratiName: isCustom ? (item.customName || "Custom Item") : item.foodItem!.gujaratiName,
                englishName: isCustom ? null : item.foodItem!.englishName,
                categoryName: isCustom ? (item.customCategoryName || "કસ્ટમ આઇટમ (Custom)") : item.foodItem!.category.name,
                subCategoryName: isCustom ? null : (item.foodItem!.subCategory?.name || null),
                orderIndex: item.orderIndex,
                isCustom,
                customName: item.customName || undefined,
                customCategoryName: item.customCategoryName || undefined,
              };
            }),
          })),
        }));
        setDays(loadedDays);
      }

      setLoading(false);
    });
  }, [id]);

  // Client search
  const searchClients = useCallback(async (query: string) => {
    if (!query || query.length < 2) {
      setClientSuggestions([]);
      return;
    }
    try {
      const res = await fetch(`/api/clients?search=${encodeURIComponent(query)}`);
      const data = await res.json();
      setClientSuggestions(data);
      setShowSuggestions(data.length > 0);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(() => searchClients(clientName), 300);
      return () => clearTimeout(timer);
    }
  }, [clientName, searchClients, loading]);

  const selectClient = (client: Client) => {
    setClientName(client.name);
    setClientContact(client.contact);
    setEventAddress(client.address);
    setShowSuggestions(false);
  };

  // Auto-select first session when entering step 3
  useEffect(() => {
    if (step === 3 && !activeSessionKey) {
      for (let di = 0; di < days.length; di++) {
        if (days[di].sessions.length > 0) {
          setActiveSessionKey(`${di}-0`);
          return;
        }
      }
    }
  }, [step, days, activeSessionKey]);

  // Get active session
  const getActiveSession = (): { dayIdx: number; sessionIdx: number; session: SessionData } | null => {
    if (!activeSessionKey) return null;
    const [di, si] = activeSessionKey.split("-").map(Number);
    if (days[di]?.sessions[si]) {
      return { dayIdx: di, sessionIdx: si, session: days[di].sessions[si] };
    }
    return null;
  };

  // Update active session
  const updateActiveSession = (updater: (session: SessionData) => SessionData) => {
    const active = getActiveSession();
    if (!active) return;
    const newDays = [...days];
    newDays[active.dayIdx] = {
      ...newDays[active.dayIdx],
      sessions: newDays[active.dayIdx].sessions.map((s, i) =>
        i === active.sessionIdx ? updater(s) : s
      ),
    };
    setDays(newDays);
  };

  // Menu helpers for active session
  const toggleCategory = (id: number) => {
    const next = new Set(expandedCategories);
    next.has(id) ? next.delete(id) : next.add(id);
    setExpandedCategories(next);
  };

  const toggleSubCategory = (key: string) => {
    const next = new Set(expandedSubCategories);
    next.has(key) ? next.delete(key) : next.add(key);
    setExpandedSubCategories(next);
  };

  const addItemToSession = (item: FoodItem) => {
    updateActiveSession((session) => {
      if (session.items.find((s) => s.foodItemId === item.id)) return session;
      return {
        ...session,
        items: [
          ...session.items,
          {
            foodItemId: item.id,
            gujaratiName: item.gujaratiName,
            englishName: item.englishName,
            categoryName: item.category.name,
            subCategoryName: item.subCategory?.name || null,
            orderIndex: session.items.length,
          },
        ],
      };
    });
  };

  const removeItemFromSession = (foodItemId: number) => {
    updateActiveSession((session) => ({
      ...session,
      items: session.items
        .filter((s) => s.foodItemId !== foodItemId)
        .map((s, i) => ({ ...s, orderIndex: i })),
    }));
  };

  const addCustomItemToSession = () => {
    if (!customItemName.trim()) return;
    const cid = customItemCounter;
    setCustomItemCounter((prev) => prev - 1);
    updateActiveSession((session) => ({
      ...session,
      items: [
        ...session.items,
        {
          foodItemId: cid,
          gujaratiName: customItemName.trim(),
          englishName: null,
          categoryName: customItemCategory.trim() || "કસ્ટમ આઇટમ (Custom)",
          subCategoryName: null,
          orderIndex: session.items.length,
          isCustom: true,
          customName: customItemName.trim(),
          customCategoryName: customItemCategory.trim() || "કસ્ટમ આઇટમ (Custom)",
        },
      ],
    }));
    setCustomItemName("");
    showToast("Custom item added!");
  };

  const moveItemInSession = (index: number, direction: "up" | "down") => {
    updateActiveSession((session) => {
      const newItems = [...session.items];
      const swapIndex = direction === "up" ? index - 1 : index + 1;
      if (swapIndex < 0 || swapIndex >= newItems.length) return session;
      [newItems[index], newItems[swapIndex]] = [newItems[swapIndex], newItems[index]];
      return {
        ...session,
        items: newItems.map((s, i) => ({ ...s, orderIndex: i })),
      };
    });
  };

  const loadTemplate = (template: MenuTemplate) => {
    updateActiveSession((session) => ({
      ...session,
      items: template.items.map((ti, i) => ({
        foodItemId: ti.foodItemId,
        gujaratiName: ti.foodItem.gujaratiName,
        englishName: ti.foodItem.englishName,
        categoryName: ti.foodItem.category?.name || "",
        subCategoryName: ti.foodItem.subCategory?.name || null,
        orderIndex: i,
      })),
    }));
    showToast(`Template "${template.name}" loaded!`);
  };

  const saveTemplate = async () => {
    const active = getActiveSession();
    if (!templateName.trim() || !active || active.session.items.length === 0) return;
    try {
      await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: templateName.trim(),
          items: active.session.items.map((s) => ({
            foodItemId: s.foodItemId,
            orderIndex: s.orderIndex,
          })),
        }),
      });
      showToast("Template saved!");
      setShowSaveTemplate(false);
      setTemplateName("");
      const res = await fetch("/api/templates");
      setTemplates(await res.json());
    } catch {
      showToast("Failed to save template", "error");
    }
  };

  const deleteTemplate = async (tid: number) => {
    await fetch(`/api/templates/${tid}`, { method: "DELETE" });
    setTemplates((prev) => prev.filter((t) => t.id !== tid));
    showToast("Template deleted!");
  };

  // Filter food items by search
  const filteredItems = menuSearch
    ? allFoodItems.filter(
        (item) =>
          item.gujaratiName.includes(menuSearch) ||
          (item.englishName && item.englishName.toLowerCase().includes(menuSearch.toLowerCase()))
      )
    : allFoodItems;

  // Group items by category and sub-category
  const groupedItems = categories
    .map((cat) => {
      const catItems = filteredItems.filter((item) => item.categoryId === cat.id);
      const directItems = catItems.filter((item) => !item.subCategoryId);
      const subCatGroups = (cat.subCategories || []).map((sub) => ({
        ...sub,
        items: catItems.filter((item) => item.subCategoryId === sub.id),
      })).filter((g) => g.items.length > 0);

      return {
        ...cat,
        items: catItems,
        directItems,
        subCatGroups,
      };
    })
    .filter((group) => group.items.length > 0);

  // Session time input for step 2
  const addSessionToDay = (dayIdx: number, time: string) => {
    const newDays = [...days];
    if (newDays[dayIdx].sessions.find((s) => s.time === time)) {
      showToast(`"${time}" session already exists`, "error");
      return;
    }
    newDays[dayIdx] = {
      ...newDays[dayIdx],
      sessions: [...newDays[dayIdx].sessions, { time, guests: 0, ratePerPerson: 0, items: [] }],
    };
    setDays(newDays);
  };

  const removeSessionFromDay = (dayIdx: number, sessionIdx: number) => {
    const newDays = [...days];
    newDays[dayIdx] = {
      ...newDays[dayIdx],
      sessions: newDays[dayIdx].sessions.filter((_, i) => i !== sessionIdx),
    };
    setDays(newDays);
    if (activeSessionKey === `${dayIdx}-${sessionIdx}`) {
      setActiveSessionKey("");
    }
  };

  // Collect all sessions flattened for step 3 tabs
  const allSessions: { dayIdx: number; sessionIdx: number; date: string; time: string; session: SessionData }[] = [];
  days.forEach((day, di) => {
    day.sessions.forEach((session, si) => {
      if (day.date) {
        allSessions.push({ dayIdx: di, sessionIdx: si, date: day.date, time: session.time, session });
      }
    });
  });

  // Save quotation (PUT)
  const saveQuotation = async () => {
    if (!clientName.trim()) {
      showToast("Client name is required", "error");
      setStep(1);
      return;
    }

    const validDays = days.filter((d) => d.date && d.sessions.length > 0);
    if (quotationType !== "Decoration Only" && validDays.length === 0) {
      showToast("Add at least one day with sessions", "error");
      setStep(2);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        clientName,
        clientContact,
        clientAddress: eventAddress,
        venue,
        eventAddress,
        eventType,
        notes: specialNotes,
        quotationType,
        days: quotationType === "Decoration Only" ? [] : validDays.map((d) => ({
          date: d.date,
          sessions: d.sessions.map((s) => ({
            time: s.time,
            guests: s.guests,
            ratePerPerson: s.ratePerPerson,
            items: s.items.map((item) => (item.isCustom ? {
              customName: item.customName,
              customCategoryName: item.customCategoryName,
              orderIndex: item.orderIndex,
            } : {
              foodItemId: item.foodItemId,
              orderIndex: item.orderIndex,
            })),
          })),
        })),
        decorationCharge,
        decorationItems: JSON.stringify(decorationItems),
        liveCounterCharge: quotationType === "Decoration Only" ? 0 : liveCounterCharge,
        otherCharges,
        otherChargesNote,
        extraNotes,
        terms,
        showPricingTotal,
        status: "Draft",
      };

      const res = await fetch(`/api/quotations/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        showToast("Quotation updated successfully!");
        router.push(`/quotations/${id}`);
      } else {
        showToast("Failed to update quotation", "error");
      }
    } catch {
      showToast("Failed to update quotation", "error");
    }
    setSaving(false);
  };

  const handlePrint = () => {
    const printContent = document.getElementById("quotation-preview");
    if (!printContent) return;
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`
      <html>
      <head>
        <title>Quotation Preview</title>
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

  const generatePDF = async () => {
    try {
      const printContent = document.getElementById("quotation-preview");
      if (!printContent) {
        showToast("Preview not found", "error");
        return;
      }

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
        filename: `Quotation_${clientName.replace(/\s+/g, "_")}.pdf`,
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
          children: [new TextRun({ text: "QUOTATION PREVIEW", bold: true, size: 28, color: "B91C3C" })],
          alignment: AlignmentType.CENTER,
        })
      );

      children.push(new Paragraph({ children: [] }));

      // Client details
      children.push(new Paragraph({ children: [new TextRun({ text: "Client: ", bold: true, size: 22 }), new TextRun({ text: clientName, size: 22 })] }));
      if (clientContact) {
        children.push(new Paragraph({ children: [new TextRun({ text: "Phone: ", bold: true, size: 22 }), new TextRun({ text: clientContact, size: 22 })] }));
      }
      if (venue) {
        children.push(new Paragraph({ children: [new TextRun({ text: "Venue: ", bold: true, size: 22 }), new TextRun({ text: venue, size: 22 })] }));
      }
      if (eventType) {
        children.push(new Paragraph({ children: [new TextRun({ text: "Event: ", bold: true, size: 22 }), new TextRun({ text: eventType, size: 22 })] }));
      }

      children.push(new Paragraph({ children: [] }));

      // Per-session blocks
      days.forEach((day) => {
        day.sessions.forEach((session) => {
          let headerText = `Date: ${formatDate(day.date)}  |  Time: ${session.time}  |  Persons: ${session.guests}  |  Price: ₹${session.ratePerPerson}/person`;
          children.push(
            new Paragraph({
              children: [new TextRun({ text: headerText, bold: true, size: 22, color: "374151" })],
              spacing: { before: 200 },
            })
          );

          children.push(new Paragraph({ children: [] }));

          session.items.forEach((item, i) => {
            const itemName = item.gujaratiName || item.customName || "Custom Item";
            children.push(
              new Paragraph({
                children: [new TextRun({ text: `${i + 1}. ${itemName}`, size: 22 })],
              })
            );
          });

          children.push(new Paragraph({ children: [] }));
        });
      });

      // Decoration Total & Items (Always exported)
      if (decorationCharge > 0) {
        children.push(new Paragraph({ children: [] }));
        if (decorationItems.length > 0) {
          children.push(new Paragraph({ children: [new TextRun({ text: "Decoration / Arrangement:", bold: true, size: 22 })] }));
          decorationItems.forEach((item) => {
            const total = item.quantity * item.price;
            children.push(new Paragraph({ children: [new TextRun({ text: `  ${item.name} — Qty: ${item.quantity} × ₹${item.price.toLocaleString("en-IN")} = ₹${total.toLocaleString("en-IN")}`, size: 20 })] }));
          });
          children.push(new Paragraph({ children: [new TextRun({ text: `  Decoration Total: ₹${decorationCharge.toLocaleString("en-IN")}`, bold: true, size: 22 })] }));
        } else {
          children.push(new Paragraph({ children: [new TextRun({ text: `Decoration: ₹${decorationCharge.toLocaleString("en-IN")}`, size: 22 })] }));
        }
      }

      if (liveCounterCharge > 0 || otherCharges > 0) {
        children.push(new Paragraph({ children: [] }));
        if (liveCounterCharge > 0) {
          children.push(new Paragraph({ children: [new TextRun({ text: `Live Counter: ₹${liveCounterCharge.toLocaleString("en-IN")}`, size: 22 })] }));
        }
        if (otherCharges > 0) {
          children.push(new Paragraph({ children: [new TextRun({ text: `${otherChargesNote || "Other"}: ₹${otherCharges.toLocaleString("en-IN")}`, size: 22 })] }));
        }
      }
      if (showPricingTotal) {
        children.push(new Paragraph({ children: [] }));
        children.push(new Paragraph({ children: [new TextRun({ text: `Total: ₹${totalAmount.toLocaleString("en-IN")}`, bold: true, size: 28, color: "B91C3C" })] }));
      }

      // Terms
      if (terms) {
        children.push(new Paragraph({ children: [] }));
        children.push(new Paragraph({ children: [new TextRun({ text: "Terms & Conditions", bold: true, size: 20 })] }));
        children.push(new Paragraph({ children: [new TextRun({ text: terms, size: 18, color: "666666" })] }));
      }

      const docFile = new Document({ sections: [{ children }] });
      const blob = await Packer.toBlob(docFile);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Quotation_${clientName.replace(/\s+/g, "_")}.docx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Word document downloaded!");
    } catch (e) {
      console.error(e);
      showToast("Failed to generate DOCX", "error");
    }
  };

  // Calculate totals
  const totalAmount = (() => {
    let base = 0;
    days.forEach((day) => {
      day.sessions.forEach((session) => {
        base += session.guests * session.ratePerPerson;
      });
    });
    return base + decorationCharge + liveCounterCharge + otherCharges;
  })();

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  };

  const activeSessionData = getActiveSession();

  // Custom time input state per day
  const [customTimes, setCustomTimes] = useState<Record<number, string>>({});

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-surface-200">Loading quotation...</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen">
      {/* Top Steps Bar */}
      <div className="border-b border-white/5 bg-surface-800/50 px-8 py-4">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <button onClick={() => router.push(`/quotations/${id}`)} className="btn-icon">
              <ArrowLeft size={18} />
            </button>
            <h1 className="text-lg font-bold text-white">
              Edit Quotation <span className="text-brand-400 font-mono">{quotationNumber}</span>
            </h1>
            <div className="w-8" />
          </div>
          <div className="flex items-center gap-2">
            {activeSteps.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setStep(s.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  step === s.id
                    ? "bg-brand-500/15 text-brand-400 shadow-lg shadow-brand-500/10"
                    : currentStepIndex > i
                    ? "bg-green-500/10 text-green-400"
                    : "bg-surface-700 text-surface-300 hover:text-white"
                }`}
              >
                <s.icon size={16} />
                <span className="hidden md:inline">{s.label}</span>
                {i < activeSteps.length - 1 && (
                  <ChevronRight size={14} className="text-surface-500 ml-1 hidden md:block" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-8 py-8">
        <div className="max-w-5xl mx-auto">
          {/* STEP 1: Client Info */}
          {step === 1 && (
            <div className="animate-slide-up">
              <div className="flex items-center gap-3 mb-6">
                <User size={22} className="text-brand-400" />
                <h2 className="text-xl font-bold text-white">Client & Event Info</h2>
              </div>
              <div className="space-y-6">
                {/* Quotation Type Selector */}
                <div className="glass-card p-6">
                  <label className="form-label mb-2">Quotation Type</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setQuotationType("Catering + Decoration")}
                      className={`px-4 py-3 rounded-xl border text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                        quotationType === "Catering + Decoration"
                          ? "bg-brand-500/15 text-brand-400 border-brand-500/30 shadow-lg shadow-brand-500/5"
                          : "bg-surface-600 text-surface-200 border-transparent hover:border-surface-400"
                      }`}
                    >
                      🍽️ Catering + Decoration
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuotationType("Decoration Only")}
                      className={`px-4 py-3 rounded-xl border text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                        quotationType === "Decoration Only"
                          ? "bg-brand-500/15 text-brand-400 border-brand-500/30 shadow-lg shadow-brand-500/5"
                          : "bg-surface-600 text-surface-200 border-transparent hover:border-surface-400"
                      }`}
                    >
                      ✨ Decoration Only
                    </button>
                  </div>
                </div>

                <div className="glass-card p-6">
                  <h3 className="text-sm font-semibold text-surface-100 mb-4">Client Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="relative">
                      <label className="form-label">Client Name *</label>
                      <input
                        value={clientName}
                        onChange={(e) => {
                          setClientName(e.target.value);
                          setShowSuggestions(true);
                        }}
                        onFocus={() => clientSuggestions.length > 0 && setShowSuggestions(true)}
                        onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                        className="form-input"
                        placeholder="Enter client name"
                      />
                      {showSuggestions && clientSuggestions.length > 0 && (
                        <div className="absolute z-20 w-full mt-1 bg-surface-700 border border-surface-500 rounded-xl shadow-2xl max-h-48 overflow-y-auto">
                          {clientSuggestions.map((c) => (
                            <button
                              key={c.id}
                              onClick={() => selectClient(c)}
                              className="w-full text-left px-4 py-3 hover:bg-surface-600 transition-colors"
                            >
                              <p className="text-sm font-medium text-white">{c.name}</p>
                              <p className="text-xs text-surface-300">{c.contact}</p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="form-label">Contact Number</label>
                      <input
                        value={clientContact}
                        onChange={(e) => setClientContact(e.target.value)}
                        className="form-input"
                        placeholder="Phone number"
                      />
                    </div>
                  </div>
                </div>
                <div className="glass-card p-6">
                  <h3 className="text-sm font-semibold text-surface-100 mb-4">Event Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="form-label">Event Type</label>
                      <input
                        value={eventType}
                        onChange={(e) => setEventType(e.target.value)}
                        className="form-input"
                        placeholder="e.g. Wedding, Birthday"
                      />
                    </div>
                    <div>
                      <label className="form-label">Venue</label>
                      <input
                        value={venue}
                        onChange={(e) => setVenue(e.target.value)}
                        className="form-input"
                        placeholder="Event venue name"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="form-label">Event Address</label>
                      <input
                        value={eventAddress}
                        onChange={(e) => setEventAddress(e.target.value)}
                        className="form-input"
                        placeholder="Full event address"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="form-label">Special Notes</label>
                      <textarea
                        value={specialNotes}
                        onChange={(e) => setSpecialNotes(e.target.value)}
                        className="form-textarea"
                        rows={3}
                        placeholder="Any special requirements..."
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Event Schedule */}
          {step === 2 && (
            <div className="animate-slide-up">
              <div className="flex items-center gap-3 mb-6">
                <Calendar size={22} className="text-brand-400" />
                <h2 className="text-xl font-bold text-white">Event Schedule</h2>
              </div>
              <p className="text-surface-300 text-sm -mt-4 mb-6">
                Add event dates and their sessions (e.g., Morning, Lunch, Dinner).
              </p>

              <div className="space-y-6">
                {days.map((day, dayIdx) => (
                  <div key={dayIdx} className="glass-card p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold text-white">Day {dayIdx + 1}</h3>
                      {days.length > 1 && (
                        <button
                          onClick={() => setDays(days.filter((_, i) => i !== dayIdx))}
                          className="btn-icon text-red-400"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                    <div className="mb-4">
                      <label className="form-label">Event Date</label>
                      <input
                        type="date"
                        value={day.date}
                        onChange={(e) => {
                          const newDays = [...days];
                          newDays[dayIdx] = { ...newDays[dayIdx], date: e.target.value };
                          setDays(newDays);
                        }}
                        className="form-input"
                      />
                    </div>
                    {day.date && (
                      <>
                        <label className="form-label">Sessions</label>
                        <div className="flex flex-wrap gap-2 mb-3">
                          {SESSION_PRESETS.map((preset) => {
                            const exists = day.sessions.some((s) => s.time === preset);
                            return (
                              <button
                                key={preset}
                                onClick={() => !exists && addSessionToDay(dayIdx, preset)}
                                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all border ${
                                  exists
                                    ? "bg-brand-500/15 text-brand-400 border-brand-500/30"
                                    : "bg-surface-700 text-surface-200 border-surface-500 hover:border-brand-500/30 hover:text-white"
                                }`}
                              >
                                {exists ? "✓ " : "+ "}{preset}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            value={customTimes[dayIdx] || ""}
                            onChange={(e) => setCustomTimes({ ...customTimes, [dayIdx]: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && customTimes[dayIdx]?.trim()) {
                                addSessionToDay(dayIdx, customTimes[dayIdx].trim());
                                setCustomTimes({ ...customTimes, [dayIdx]: "" });
                              }
                            }}
                            className="form-input flex-1 text-sm"
                            placeholder="Custom time (e.g. 10:00 AM)"
                          />
                          <button
                            onClick={() => {
                              if (customTimes[dayIdx]?.trim()) {
                                addSessionToDay(dayIdx, customTimes[dayIdx].trim());
                                setCustomTimes({ ...customTimes, [dayIdx]: "" });
                              }
                            }}
                            className="btn-primary text-xs py-2"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        {day.sessions.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {day.sessions.map((session, si) => (
                              <div
                                key={si}
                                className="flex items-center gap-2 bg-surface-700 border border-surface-500 rounded-xl px-3 py-1.5"
                              >
                                <Clock size={12} className="text-brand-400" />
                                <span className="text-sm text-white">{session.time}</span>
                                <button
                                  onClick={() => removeSessionFromDay(dayIdx, si)}
                                  className="text-red-400 hover:text-red-300 ml-1"
                                >
                                  <Minus size={12} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
              <button
                onClick={() =>
                  setDays([...days, { date: "", sessions: [] }])
                }
                className="btn-secondary w-full justify-center mt-4"
              >
                <Plus size={16} />
                Add Another Day
              </button>
            </div>
          )}

          {/* STEP 3: Session Details */}
          {step === 3 && (
            <div className="animate-slide-up">
              <div className="flex items-center gap-3 mb-6">
                <Clock size={22} className="text-brand-400" />
                <h2 className="text-xl font-bold text-white">Session Details</h2>
              </div>
              <p className="text-surface-300 text-sm -mt-4 mb-6">
                Configure guests, price, and menu for each session individually.
              </p>

              {allSessions.length === 0 ? (
                <div className="glass-card p-12 text-center">
                  <Calendar size={48} className="mx-auto mb-4 text-surface-300 opacity-50" />
                  <h3 className="text-lg font-semibold text-white mb-2">No sessions added yet</h3>
                  <p className="text-surface-200 text-sm mb-4">
                    Go back to the Event step to add dates and sessions first.
                  </p>
                  <button onClick={() => setStep(2)} className="btn-primary">
                    <ArrowLeft size={16} />
                    Go to Event Schedule
                  </button>
                </div>
              ) : (
                <>
                  {/* Session tabs */}
                  <div className="flex gap-2 mb-6 overflow-x-auto pb-2 scrollbar-thin">
                    {allSessions.map(({ dayIdx, sessionIdx, date, time, session }) => {
                      const key = `${dayIdx}-${sessionIdx}`;
                      const isActive = activeSessionKey === key;
                      const hasItems = session.items.length > 0;
                      const hasGuests = session.guests > 0;
                      return (
                        <button
                          key={key}
                          onClick={() => setActiveSessionKey(key)}
                          className={`flex-shrink-0 px-4 py-3 rounded-xl text-sm font-medium transition-all border ${
                            isActive
                              ? "bg-brand-500/15 text-brand-400 border-brand-500/30 shadow-lg shadow-brand-500/10"
                              : "bg-surface-700 text-surface-200 border-surface-500 hover:border-surface-400 hover:text-white"
                          }`}
                        >
                          <div className="text-xs opacity-70 mb-0.5">{formatDate(date)}</div>
                          <div className="font-semibold">{time}</div>
                          <div className="flex items-center gap-2 mt-1">
                            {hasGuests && (
                              <span className="text-[10px] bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded-full">
                                {session.guests} pax
                              </span>
                            )}
                            {hasItems && (
                              <span className="text-[10px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded-full">
                                {session.items.length} items
                              </span>
                            )}
                            {!hasGuests && !hasItems && (
                              <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded-full">
                                Not configured
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active session editor */}
                  {activeSessionData && (
                    <div className="space-y-6">
                      {/* Session header info */}
                      <div className="glass-card p-4 bg-brand-500/5 border border-brand-500/10">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-brand-500/20 flex items-center justify-center">
                            <Clock size={18} className="text-brand-400" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-white">
                              {formatDate(days[activeSessionData.dayIdx].date)} — {activeSessionData.session.time}
                            </h3>
                            <p className="text-xs text-surface-300">Configure guests, rate, and menu for this session</p>
                          </div>
                        </div>
                      </div>

                      {/* Guests & Rate */}
                      <div className="glass-card p-6">
                        <h3 className="text-sm font-semibold text-surface-100 mb-4 flex items-center gap-2">
                          <Users size={16} className="text-brand-400" />
                          Guests & Pricing
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div>
                            <label className="form-label">Expected Guests</label>
                            <input
                              type="number"
                              value={activeSessionData.session.guests || ""}
                              onChange={(e) =>
                                updateActiveSession((s) => ({
                                  ...s,
                                  guests: parseInt(e.target.value) || 0,
                                }))
                              }
                              className="form-input text-2xl font-bold text-center h-16"
                              placeholder="200"
                            />
                          </div>
                          <div>
                            <label className="form-label">Rate Per Person (₹)</label>
                            <input
                              type="number"
                              value={activeSessionData.session.ratePerPerson || ""}
                              onChange={(e) =>
                                updateActiveSession((s) => ({
                                  ...s,
                                  ratePerPerson: parseFloat(e.target.value) || 0,
                                }))
                              }
                              className="form-input text-2xl font-bold text-center h-16"
                              placeholder="260"
                            />
                          </div>
                        </div>

                        {activeSessionData.session.guests > 0 && activeSessionData.session.ratePerPerson > 0 && (
                          <div className="mt-4 p-3 bg-brand-500/10 border border-brand-500/20 rounded-xl text-center">
                            <p className="text-surface-200 text-xs mb-0.5">Session Amount</p>
                            <p className="text-xl font-bold gradient-text">
                              ₹{(activeSessionData.session.guests * activeSessionData.session.ratePerPerson).toLocaleString("en-IN")}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Menu Builder */}
                      <div>
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="text-sm font-semibold text-surface-100 flex items-center gap-2">
                            <BookOpen size={16} className="text-brand-400" />
                            Menu for this Session
                          </h3>
                          <div className="flex items-center gap-2">
                            {templates.length > 0 && (
                              <div className="relative group">
                                <button className="btn-secondary text-xs py-1.5">
                                  <BookOpen size={12} />
                                  Templates
                                </button>
                                <div className="absolute right-0 top-full mt-2 bg-surface-700 border border-surface-500 rounded-xl shadow-2xl w-64 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-20">
                                  {templates.map((t) => (
                                    <div key={t.id} className="flex items-center justify-between px-4 py-2.5 hover:bg-surface-600">
                                      <button
                                        onClick={() => loadTemplate(t)}
                                        className="text-sm text-white flex-1 text-left"
                                      >
                                        {t.name}
                                        <span className="text-surface-300 text-xs ml-2">({t.items.length} items)</span>
                                      </button>
                                      <button onClick={() => deleteTemplate(t.id)} className="text-red-400 hover:text-red-300 ml-2">
                                        <Trash2 size={12} />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {activeSessionData.session.items.length > 0 && (
                              <>
                                {showSaveTemplate ? (
                                  <div className="flex items-center gap-2">
                                    <input
                                      value={templateName}
                                      onChange={(e) => setTemplateName(e.target.value)}
                                      className="form-input w-40 text-xs"
                                      placeholder="Template name"
                                      autoFocus
                                      onKeyDown={(e) => e.key === "Enter" && saveTemplate()}
                                    />
                                    <button onClick={saveTemplate} className="btn-primary text-xs py-1.5 px-3">
                                      Save
                                    </button>
                                    <button onClick={() => setShowSaveTemplate(false)} className="btn-icon">
                                      <Minus size={12} />
                                    </button>
                                  </div>
                                ) : (
                                  <button onClick={() => setShowSaveTemplate(true)} className="btn-secondary text-xs py-1.5">
                                    <BookmarkPlus size={12} />
                                    Save as Template
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                          {/* Left: Category Browser */}
                          <div className="space-y-4">
                            <div className="relative">
                              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-300" />
                              <input
                                value={menuSearch}
                                onChange={(e) => setMenuSearch(e.target.value)}
                                className="form-input pl-10"
                                placeholder="Search food items... (e.g. પનીર)"
                              />
                            </div>

                            {/* Write Your Own Custom Item */}
                            <div className="glass-card p-3 border border-dashed border-amber-500/30 bg-amber-500/5">
                              <div className="flex items-center gap-2 mb-2">
                                <PenLine size={14} className="text-amber-400" />
                                <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">Write Your Own Item</span>
                              </div>
                              <div className="flex gap-2">
                                <input
                                  value={customItemName}
                                  onChange={(e) => setCustomItemName(e.target.value)}
                                  className="form-input flex-1 text-sm"
                                  placeholder="Item name (e.g. પનીર ટિક્કા)"
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") addCustomItemToSession();
                                  }}
                                />
                                <input
                                  value={customItemCategory}
                                  onChange={(e) => setCustomItemCategory(e.target.value)}
                                  className="form-input flex-1 text-sm"
                                  placeholder="Category (optional)"
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") addCustomItemToSession();
                                  }}
                                />
                                <button
                                  onClick={addCustomItemToSession}
                                  disabled={!customItemName.trim()}
                                  className="btn-primary text-xs py-1.5 px-3 disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <Plus size={14} />
                                  Add
                                </button>
                              </div>
                            </div>

                            <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                              {groupedItems.map((group) => (
                                <div key={group.id} className="glass-card overflow-hidden">
                                  <button
                                    onClick={() => toggleCategory(group.id)}
                                    className="w-full flex items-center justify-between p-4 hover:bg-surface-600/50 transition-colors"
                                  >
                                    <div className="flex items-center gap-3">
                                      {expandedCategories.has(group.id) ? (
                                        <ChevronDown size={16} className="text-brand-400" />
                                      ) : (
                                        <ChevronRight size={16} className="text-surface-300" />
                                      )}
                                      <span className="font-medium text-white">{group.name}</span>
                                      <span className="text-xs text-surface-300 bg-surface-600 px-2 py-0.5 rounded-full">
                                        {group.items.length}
                                      </span>
                                    </div>
                                  </button>

                                  {expandedCategories.has(group.id) && (
                                    <div className="border-t border-white/5">
                                      {group.directItems.map((item) => {
                                        const isSelected = activeSessionData.session.items.some(
                                          (s) => s.foodItemId === item.id
                                        );
                                        return (
                                          <div
                                            key={item.id}
                                            className={`flex items-center justify-between px-4 py-3 hover:bg-surface-600/30 transition-colors ${
                                              isSelected ? "bg-brand-500/5" : ""
                                            }`}
                                          >
                                            <div className="pl-7">
                                              <span className="text-sm text-white">{item.gujaratiName}</span>
                                              {item.englishName && (
                                                <span className="text-xs text-surface-300 ml-2">
                                                  ({item.englishName})
                                                </span>
                                              )}
                                            </div>
                                            <button
                                              onClick={() =>
                                                isSelected
                                                  ? removeItemFromSession(item.id)
                                                  : addItemToSession(item)
                                              }
                                              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                                                isSelected
                                                  ? "bg-red-500/20 text-red-400 hover:bg-red-500/30"
                                                  : "bg-brand-500/20 text-brand-400 hover:bg-brand-500/30"
                                              }`}
                                            >
                                              {isSelected ? <Minus size={14} /> : <Plus size={14} />}
                                            </button>
                                          </div>
                                        );
                                      })}

                                      {/* Sub-category groups */}
                                      {group.subCatGroups.map((subGroup) => {
                                        const subKey = `${group.id}-${subGroup.id}`;
                                        return (
                                          <div key={subGroup.id} className="border-t border-white/5">
                                            <button
                                              onClick={() => toggleSubCategory(subKey)}
                                              className="w-full flex items-center justify-between px-4 py-2.5 pl-10 hover:bg-surface-600/30 transition-colors"
                                            >
                                              <div className="flex items-center gap-2">
                                                {expandedSubCategories.has(subKey) ? (
                                                  <ChevronDown size={14} className="text-amber-400" />
                                                ) : (
                                                  <ChevronRight size={14} className="text-surface-400" />
                                                )}
                                                <span className="text-sm font-medium text-amber-400/90">{subGroup.name}</span>
                                                <span className="text-[10px] text-surface-400 bg-surface-600/50 px-1.5 py-0.5 rounded-full">
                                                  {subGroup.items.length}
                                                </span>
                                              </div>
                                            </button>

                                            {expandedSubCategories.has(subKey) && (
                                              <div>
                                                {subGroup.items.map((item) => {
                                                  const isSelected = activeSessionData.session.items.some(
                                                    (s) => s.foodItemId === item.id
                                                  );
                                                  return (
                                                    <div
                                                      key={item.id}
                                                      className={`flex items-center justify-between px-4 py-2.5 hover:bg-surface-600/30 transition-colors ${
                                                        isSelected ? "bg-brand-500/5" : ""
                                                      }`}
                                                    >
                                                      <div className="pl-14">
                                                        <span className="text-sm text-white">{item.gujaratiName}</span>
                                                        {item.englishName && (
                                                          <span className="text-xs text-surface-300 ml-2">
                                                            ({item.englishName})
                                                          </span>
                                                        )}
                                                      </div>
                                                      <button
                                                        onClick={() =>
                                                          isSelected
                                                            ? removeItemFromSession(item.id)
                                                            : addItemToSession(item)
                                                        }
                                                        className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                                                          isSelected
                                                            ? "bg-red-500/20 text-red-400 hover:bg-red-500/30"
                                                            : "bg-brand-500/20 text-brand-400 hover:bg-brand-500/30"
                                                        }`}
                                                      >
                                                        {isSelected ? <Minus size={14} /> : <Plus size={14} />}
                                                      </button>
                                                    </div>
                                                  );
                                                })}
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Right: Selected Items */}
                          <div>
                            <div className="glass-card p-4">
                              <div className="flex items-center justify-between mb-4">
                                <h3 className="font-semibold text-white">
                                  Selected Menu
                                  <span className="text-brand-400 text-sm font-normal ml-2">
                                    ({activeSessionData.session.items.length} items)
                                  </span>
                                </h3>
                                {activeSessionData.session.items.length > 0 && (
                                  <button
                                    onClick={() =>
                                      updateActiveSession((s) => ({ ...s, items: [] }))
                                    }
                                    className="text-xs text-red-400 hover:text-red-300"
                                  >
                                    Clear All
                                  </button>
                                )}
                              </div>

                              {activeSessionData.session.items.length === 0 ? (
                                <div className="text-center py-12 text-surface-300 text-sm">
                                  <BookOpen size={32} className="mx-auto mb-3 opacity-50" />
                                  Click &quot;+&quot; on food items to add them
                                </div>
                              ) : (
                                <div className="space-y-1 max-h-[50vh] overflow-y-auto">
                                  {activeSessionData.session.items.map((item, index) => (
                                    <div
                                      key={item.foodItemId}
                                      className="flex items-center gap-2 p-2.5 rounded-lg bg-surface-700/50 hover:bg-surface-600/50 group"
                                    >
                                      <span className="text-xs text-surface-400 w-5 text-right">
                                        {index + 1}.
                                      </span>
                                      <div className="flex-1 min-w-0">
                                        <p className="text-sm text-white truncate flex items-center gap-1.5">
                                          {item.gujaratiName}
                                          {item.isCustom && (
                                            <span className="inline-flex items-center text-[9px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded-full font-medium">
                                              <PenLine size={8} className="mr-0.5" />
                                              Custom
                                            </span>
                                          )}
                                        </p>
                                        <p className="text-[10px] text-surface-300">{item.categoryName}{item.subCategoryName ? ` › ${item.subCategoryName}` : ""}</p>
                                      </div>
                                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button
                                          onClick={() => moveItemInSession(index, "up")}
                                          className="btn-icon !p-1"
                                          disabled={index === 0}
                                        >
                                          <ChevronUp size={12} />
                                        </button>
                                        <button
                                          onClick={() => moveItemInSession(index, "down")}
                                          className="btn-icon !p-1"
                                          disabled={index === activeSessionData.session.items.length - 1}
                                        >
                                          <ChevronDown size={12} />
                                        </button>
                                        <button
                                          onClick={() => removeItemFromSession(item.foodItemId)}
                                          className="btn-icon !p-1 text-red-400"
                                        >
                                          <Minus size={12} />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* STEP 4: Special Charges & Terms */}
          {step === 4 && (
            <div className="animate-slide-up space-y-6">
              <div className="flex items-center gap-3 mb-6">
                <FileText size={22} className="text-brand-400" />
                <h2 className="text-xl font-bold text-white">Additional Charges & Terms</h2>
              </div>

              {/* Decoration Items Table */}
              <div className="glass-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-surface-100 flex items-center gap-2">
                    <IndianRupee size={16} className="text-brand-400" />
                    Decoration / Arrangement Items
                  </h3>
                  <button
                    onClick={() => setDecorationItems([...decorationItems, { name: "", quantity: 1, price: 0 }])}
                    className="btn-secondary text-xs py-1.5"
                  >
                    <Plus size={14} />
                    Add Item
                  </button>
                </div>

                {decorationItems.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-white/10">
                          <th className="text-left py-2 px-2 text-surface-200 font-medium text-xs uppercase tracking-wider">Item Name</th>
                          <th className="text-center py-2 px-2 text-surface-200 font-medium text-xs uppercase tracking-wider w-24">Qty</th>
                          <th className="text-center py-2 px-2 text-surface-200 font-medium text-xs uppercase tracking-wider w-32">Price (₹)</th>
                          <th className="text-right py-2 px-2 text-surface-200 font-medium text-xs uppercase tracking-wider w-32">Total (₹)</th>
                          <th className="w-10"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {decorationItems.map((item, idx) => (
                          <tr key={idx} className="border-b border-white/5 group">
                            <td className="py-2 px-1">
                              <input
                                value={item.name}
                                onChange={(e) => {
                                  const updated = [...decorationItems];
                                  updated[idx] = { ...updated[idx], name: e.target.value };
                                  setDecorationItems(updated);
                                }}
                                className="form-input text-sm py-1.5"
                                placeholder="e.g. 50x60 Pipe Tent"
                              />
                            </td>
                            <td className="py-2 px-1">
                              <input
                                type="number"
                                value={item.quantity || ""}
                                onChange={(e) => {
                                  const updated = [...decorationItems];
                                  updated[idx] = { ...updated[idx], quantity: parseInt(e.target.value) || 0 };
                                  setDecorationItems(updated);
                                }}
                                className="form-input text-sm py-1.5 text-center"
                                placeholder="1"
                                min={0}
                              />
                            </td>
                            <td className="py-2 px-1">
                              <input
                                type="number"
                                value={item.price || ""}
                                onChange={(e) => {
                                  const updated = [...decorationItems];
                                  updated[idx] = { ...updated[idx], price: parseFloat(e.target.value) || 0 };
                                  setDecorationItems(updated);
                                }}
                                className="form-input text-sm py-1.5 text-center"
                                placeholder="0"
                                min={0}
                              />
                            </td>
                            <td className="py-2 px-2 text-right font-medium text-white">
                              ₹{(item.quantity * item.price).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2 px-1">
                              <button
                                onClick={() => setDecorationItems(decorationItems.filter((_, i) => i !== idx))}
                                className="btn-icon !p-1 text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-white/10">
                          <td colSpan={3} className="py-3 px-2 text-right font-semibold text-surface-100">Decoration Total</td>
                          <td className="py-3 px-2 text-right font-bold text-lg gradient-text">
                            ₹{decorationCharge.toLocaleString("en-IN")}
                          </td>
                          <td></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-8 text-surface-300 text-sm">
                    <IndianRupee size={32} className="mx-auto mb-3 opacity-40" />
                    <p>No decoration items added yet</p>
                    <p className="text-xs mt-1 text-surface-400">Click &quot;Add Item&quot; to add tent, chairs, etc.</p>
                  </div>
                )}
              </div>

              {/* Other Charges */}
              <div className="glass-card p-6">
                <h3 className="text-sm font-semibold text-surface-100 mb-4">Other Charges (Optional)</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="form-label">Live Counter Charge (₹)</label>
                    <input
                      type="number"
                      value={liveCounterCharge || ""}
                      onChange={(e) => setLiveCounterCharge(parseFloat(e.target.value) || 0)}
                      className="form-input"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="form-label">Other Charges (₹)</label>
                    <input
                      type="number"
                      value={otherCharges || ""}
                      onChange={(e) => setOtherCharges(parseFloat(e.target.value) || 0)}
                      className="form-input"
                      placeholder="0"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="form-label">Other Charges Note</label>
                    <input
                      value={otherChargesNote}
                      onChange={(e) => setOtherChargesNote(e.target.value)}
                      className="form-input"
                      placeholder="Description of other charges"
                    />
                  </div>
                </div>
              </div>

              {/* Pricing Total Toggle */}
              <div className="glass-card p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-surface-100">Show Pricing Total in PDF</h3>
                    <p className="text-xs text-surface-300 mt-1">
                      When disabled, pricing totals will be hidden in the generated PDF/preview
                    </p>
                  </div>
                  <button
                    onClick={() => setShowPricingTotal(!showPricingTotal)}
                    className={`w-12 h-6 rounded-full transition-all relative ${
                      showPricingTotal ? "bg-brand-500" : "bg-surface-500"
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-all ${
                        showPricingTotal ? "left-6" : "left-0.5"
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="glass-card p-6">
                <h3 className="text-sm font-semibold text-surface-100 mb-4">Extra Notes</h3>
                <textarea
                  value={extraNotes}
                  onChange={(e) => setExtraNotes(e.target.value)}
                  className="form-textarea"
                  placeholder="Any additional notes for the quotation"
                  rows={3}
                />
              </div>

              <div className="glass-card p-6">
                <h3 className="text-sm font-semibold text-surface-100 mb-4">Terms & Conditions</h3>
                <textarea
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  className="form-textarea"
                  rows={6}
                  placeholder="Terms and conditions..."
                />
              </div>

              {/* Total Summary */}
              <div className="glass-card p-6 glow-brand">
                <h3 className="text-sm font-semibold text-surface-100 mb-4">Quotation Summary</h3>
                <div className="space-y-2 text-sm">
                  {allSessions.map(({ dayIdx, sessionIdx, date, time, session }) => {
                    const sessionAmount = session.guests * session.ratePerPerson;
                    if (sessionAmount <= 0) return null;
                    return (
                      <div key={`${dayIdx}-${sessionIdx}`} className="flex justify-between">
                        <span className="text-surface-200">
                          {formatDate(date)} {time} ({session.guests} × ₹{session.ratePerPerson})
                        </span>
                        <span className="text-white">₹{sessionAmount.toLocaleString("en-IN")}</span>
                      </div>
                    );
                  })}
                  {decorationCharge > 0 && (
                    <div className="flex justify-between">
                      <span className="text-surface-200">Decoration</span>
                      <span className="text-white">₹{decorationCharge.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  {liveCounterCharge > 0 && (
                    <div className="flex justify-between">
                      <span className="text-surface-200">Live Counter</span>
                      <span className="text-white">₹{liveCounterCharge.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  {otherCharges > 0 && (
                    <div className="flex justify-between">
                      <span className="text-surface-200">Other Charges</span>
                      <span className="text-white">₹{otherCharges.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  <div className="border-t border-white/10 pt-2 flex justify-between">
                    <span className="font-semibold text-white">Total</span>
                    <span className="text-xl font-bold gradient-text">
                      ₹{totalAmount.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: Preview */}
          {step === 5 && (
            <div className="animate-slide-up">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <Eye size={22} className="text-brand-400" />
                  <h2 className="text-xl font-bold text-white">Preview & Save</h2>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={handlePrint} className="btn-secondary" title="Print">
                    <Printer size={16} />
                    Print
                  </button>
                  <button onClick={generatePDF} className="btn-secondary" title="Download PDF">
                    <FileText size={16} />
                    PDF
                  </button>
                  <button onClick={generateDocx} className="btn-secondary" title="Download Word">
                    <FileType size={16} />
                    Word
                  </button>
                  <button onClick={saveQuotation} className="btn-primary" disabled={saving}>
                    <Save size={16} />
                    {saving ? "Saving..." : "Update Quotation"}
                  </button>
                </div>
              </div>

              <QuotationPreview
                companySettings={companySettings}
                clientName={clientName}
                clientContact={clientContact}
                venue={venue}
                eventAddress={eventAddress}
                eventType={eventType}
                notes={specialNotes}
                days={days}
                decorationCharge={decorationCharge}
                decorationItems={decorationItems}
                liveCounterCharge={liveCounterCharge}
                otherCharges={otherCharges}
                otherChargesNote={otherChargesNote}
                extraNotes={extraNotes}
                terms={terms}
                totalAmount={totalAmount}
                showPricingTotal={showPricingTotal}
                quotationNumber={quotationNumber}
                quotationType={quotationType}
              />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Navigation */}
      <div className="border-t border-white/5 bg-surface-800/50 px-8 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <button
            onClick={() => {
              const prevIndex = currentStepIndex - 1;
              if (prevIndex >= 0) {
                setStep(activeSteps[prevIndex].id);
              }
            }}
            className="btn-secondary"
            disabled={currentStepIndex === 0}
          >
            <ArrowLeft size={16} />
            Previous
          </button>

          <div className="text-sm text-surface-300">
            Step {currentStepIndex + 1} of {activeSteps.length}
          </div>

          {currentStepIndex < activeSteps.length - 1 ? (
            <button
              onClick={() => {
                const nextIndex = currentStepIndex + 1;
                if (nextIndex < activeSteps.length) {
                  setStep(activeSteps[nextIndex].id);
                }
              }}
              className="btn-primary"
            >
              Next
              <ArrowRight size={16} />
            </button>
          ) : (
            <button onClick={saveQuotation} className="btn-primary" disabled={saving}>
              <Save size={16} />
              {saving ? "Saving..." : "Update Quotation"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
