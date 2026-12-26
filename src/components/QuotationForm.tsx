"use client";

import { useEffect, useState, useCallback } from "react";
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
import { downloadElementAsPdf, printElementById } from "@/lib/printAndPdf";
import { useBusiness } from "@/components/BusinessContext";
import { useUnsavedChanges } from "@/components/UnsavedChangesContext";
import {
  CustomerConflictModal,
  type CustomerConflictState,
} from "@/components/CustomerConflictModal";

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

interface QuotationFormProps {
  mode: "create" | "edit";
  quotationId?: string;
}

const STEPS = [
  { id: 1, label: "Client", icon: User },
  { id: 2, label: "Event", icon: Calendar },
  { id: 3, label: "Sessions", icon: Clock },
  { id: 4, label: "Extras", icon: FileText },
  { id: 5, label: "Preview", icon: Eye },
];

const SESSION_PRESETS = ["Morning", "Lunch", "Evening", "Dinner"];

export function QuotationForm({ mode, quotationId }: QuotationFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { activeBusinessId, activeBusiness } = useBusiness();
  const { setDirty } = useUnsavedChanges();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(mode === "edit");
  const [quotationNumber, setQuotationNumber] = useState("");
  const [quotationType, setQuotationType] = useState<string>("Catering + Decoration");
  const [status, setStatus] = useState<string>("Draft");

  const activeSteps = STEPS.filter((s) => {
    if (quotationType === "Decoration Only" && s.id === 3) return false;
    return true;
  });
  const effectiveStep = quotationType === "Decoration Only" && step === 3 ? 4 : step;
  const currentStepIndex = activeSteps.findIndex((s) => s.id === effectiveStep);

  // Step 1: Client
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [clientName, setClientName] = useState("");
  const [clientContact, setClientContact] = useState("");
  const [clientSuggestions, setClientSuggestions] = useState<Client[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [clientConflict, setClientConflict] = useState<CustomerConflictState | null>(null);
  const [venue, setVenue] = useState("");
  const [eventAddress, setEventAddress] = useState("");
  const [eventType, setEventType] = useState("");
  const [specialNotes, setSpecialNotes] = useState("");

  useEffect(() => {
    const isDirty = Boolean(
      clientName.trim() || clientContact.trim() || venue.trim() || eventAddress.trim()
    );
    setDirty("quotation-form", !loading && isDirty);
    return () => setDirty("quotation-form", false);
  }, [loading, clientName, clientContact, venue, eventAddress, setDirty]);

  // Step 2: Event days with sessions
  const [days, setDays] = useState<DayData[]>([{ date: "", sessions: [] }]);
  const [customTimes, setCustomTimes] = useState<Record<number, string>>({});

  // Step 3: Session details
  const [activeSessionKey, setActiveSessionKey] = useState<string>("");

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
  const [isDirectTotal, setIsDirectTotal] = useState(false);
  const [directTotal, setDirectTotal] = useState<number>(0);

  const decorationCharge = isDirectTotal
    ? 0
    : decorationItems.reduce((sum, item) => sum + item.quantity * item.price, 0);

  // Step 5: Preview
  const [companySettings, setCompanySettings] = useState<Record<string, string | null>>({});

  useEffect(() => {
    let active = true;
    const requests: Promise<unknown>[] = [
      fetch("/api/food-items?activeOnly=true").then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
      fetch("/api/templates").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ];
    if (mode === "edit" && quotationId) {
      requests.push(fetch(`/api/quotations/${quotationId}`).then((r) => r.json()));
    }

    Promise.all(requests)
      .then(([foodItems, cats, tmpls, settings, quotation]) => {
        if (!active) return;
        setAllFoodItems(foodItems as FoodItem[]);
        setCategories(cats as Category[]);
        setTemplates(tmpls as MenuTemplate[]);
        const typedSettings = settings as Record<string, string | null>;
        setCompanySettings(typedSettings);

        if (mode === "create") {
          if (typedSettings.terms) setTerms(typedSettings.terms);
        } else if (quotation) {
          const q = quotation as {
            quotationNumber: string;
            clientId?: number;
            client?: { id: number; name: string; contact: string; address?: string };
            venue?: string;
            eventAddress?: string;
            eventType?: string;
            notes?: string;
            liveCounterCharge?: number;
            otherCharges?: number;
            otherChargesNote?: string;
            extraNotes?: string;
            terms?: string;
            showPricingTotal?: boolean;
            isDirectTotal?: boolean;
            directTotal?: number;
            quotationType?: string;
            status?: string;
            decorationItems?: string;
            days?: {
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
                  foodItem: {
                    gujaratiName: string;
                    englishName: string | null;
                    category: { name: string };
                    subCategory?: { name: string } | null;
                  } | null;
                }[];
              }[];
            }[];
          };
          setQuotationNumber(q.quotationNumber || "");
          setSelectedClientId(q.client?.id ?? q.clientId ?? null);
          setClientName(q.client?.name || "");
          setClientContact(q.client?.contact || "");
          setVenue(q.venue || "");
          setEventAddress(q.eventAddress || "");
          setEventType(q.eventType || "");
          setSpecialNotes(q.notes || "");
          setLiveCounterCharge(q.liveCounterCharge || 0);
          setOtherCharges(q.otherCharges || 0);
          setOtherChargesNote(q.otherChargesNote || "");
          setExtraNotes(q.extraNotes || "");
          setTerms(q.terms || typedSettings.terms || "");
          setShowPricingTotal(q.showPricingTotal !== undefined ? q.showPricingTotal : true);
          setIsDirectTotal(Boolean(q.isDirectTotal));
          setDirectTotal(q.directTotal || 0);
          setQuotationType(q.quotationType || "Catering + Decoration");
          setStatus(q.status || "Draft");

          try {
            setDecorationItems(JSON.parse(q.decorationItems || "[]"));
          } catch {
            setDecorationItems([]);
          }

          if (q.days && q.days.length > 0) {
            let nextCustomCounter = -1;
            const loadedDays: DayData[] = q.days.map((day) => ({
              date: day.date,
              sessions: day.sessions.map((session) => ({
                time: session.time,
                guests: session.guests,
                ratePerPerson: session.ratePerPerson,
                items: session.items.map((item) => {
                  const isCustom = !item.foodItemId || !item.foodItem;
                  const customId = nextCustomCounter--;
                  return {
                    foodItemId: isCustom ? customId : item.foodItemId!,
                    gujaratiName: isCustom ? (item.customName || "Custom Item") : item.foodItem!.gujaratiName,
                    englishName: isCustom ? null : item.foodItem!.englishName,
                    categoryName: isCustom
                      ? (item.customCategoryName || "કસ્ટમ આઇટમ (Custom)")
                      : item.foodItem!.category.name,
                    subCategoryName: isCustom ? null : (item.foodItem!.subCategory?.name || null),
                    orderIndex: item.orderIndex,
                    isCustom,
                    customName: item.customName || undefined,
                    customCategoryName: item.customCategoryName || undefined,
                  };
                }),
              })),
            }));
            setCustomItemCounter(nextCustomCounter);
            setDays(loadedDays);
            for (let di = 0; di < loadedDays.length; di++) {
              if (loadedDays[di].sessions.length > 0) {
                setActiveSessionKey(`${di}-0`);
                break;
              }
            }
          }
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          showToast("Failed to load quotation form data", "error");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [mode, quotationId, showToast]);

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
    const timer = setTimeout(() => searchClients(clientName), 300);
    return () => clearTimeout(timer);
  }, [clientName, searchClients]);

  const selectClient = (client: Client) => {
    setSelectedClientId(client.id);
    setClientName(client.name);
    setClientContact(client.contact);
    setEventAddress(client.address);
    setShowSuggestions(false);
  };

  // Resolve active session: explicit selection or first available session
  const resolvedActiveKey = (() => {
    if (activeSessionKey) {
      const [di, si] = activeSessionKey.split("-").map(Number);
      if (days[di]?.sessions[si]) return activeSessionKey;
    }
    for (let di = 0; di < days.length; di++) {
      if (days[di].sessions.length > 0) return `${di}-0`;
    }
    return "";
  })();

  const getActiveSession = (): { dayIdx: number; sessionIdx: number; session: SessionData } | null => {
    if (!resolvedActiveKey) return null;
    const [di, si] = resolvedActiveKey.split("-").map(Number);
    if (days[di]?.sessions[si]) {
      return { dayIdx: di, sessionIdx: si, session: days[di].sessions[si] };
    }
    return null;
  };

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

  const toggleCategory = (id: number) => {
    const next = new Set(expandedCategories);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setExpandedCategories(next);
  };

  const toggleSubCategory = (key: string) => {
    const next = new Set(expandedSubCategories);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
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
    const id = customItemCounter;
    setCustomItemCounter((prev) => prev - 1);
    updateActiveSession((session) => ({
      ...session,
      items: [
        ...session.items,
        {
          foodItemId: id,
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
          items: active.session.items
            .filter((s) => !s.isCustom && s.foodItemId > 0)
            .map((s) => ({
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

  const deleteTemplate = async (id: number) => {
    await fetch(`/api/templates/${id}`, { method: "DELETE" });
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    showToast("Template deleted!");
  };

  const filteredItems = menuSearch
    ? allFoodItems.filter(
        (item) =>
          item.gujaratiName.includes(menuSearch) ||
          (item.englishName && item.englishName.toLowerCase().includes(menuSearch.toLowerCase()))
      )
    : allFoodItems;

  const groupedItems = categories
    .map((cat) => {
      const catItems = filteredItems.filter((item) => item.categoryId === cat.id);
      const directItems = catItems.filter((item) => !item.subCategoryId);
      const subCatGroups = (cat.subCategories || [])
        .map((sub) => ({
          ...sub,
          items: catItems.filter((item) => item.subCategoryId === sub.id),
        }))
        .filter((g) => g.items.length > 0);

      return { ...cat, items: catItems, directItems, subCatGroups };
    })
    .filter((group) => group.items.length > 0);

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

  const allSessions: { dayIdx: number; sessionIdx: number; date: string; time: string; session: SessionData }[] = [];
  days.forEach((day, di) => {
    day.sessions.forEach((session, si) => {
      if (day.date) {
        allSessions.push({ dayIdx: di, sessionIdx: si, date: day.date, time: session.time, session });
      }
    });
  });

  const saveQuotation = async (
    clientResolution?: "use_existing" | "update_name" | "create_new"
  ) => {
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
        businessId: activeBusinessId,
        quotationNumber: quotationNumber.trim(),
        clientId: selectedClientId,
        clientName,
        clientContact,
        clientAddress: eventAddress,
        clientResolution,
        venue,
        eventAddress,
        eventType,
        notes: specialNotes,
        quotationType,
        days:
          quotationType === "Decoration Only"
            ? []
            : validDays.map((d) => ({
                date: d.date,
                sessions: d.sessions.map((s) => ({
                  time: s.time,
                  guests: s.guests,
                  ratePerPerson: isDirectTotal ? 0 : s.ratePerPerson,
                  items: s.items.map((item) =>
                    item.isCustom
                      ? {
                          customName: item.customName,
                          customCategoryName: item.customCategoryName,
                          orderIndex: item.orderIndex,
                        }
                      : {
                          foodItemId: item.foodItemId,
                          orderIndex: item.orderIndex,
                        }
                  ),
                })),
              })),
        decorationCharge,
        decorationItems: JSON.stringify(
          isDirectTotal
            ? decorationItems.map((d) => ({ ...d, price: 0 }))
            : decorationItems
        ),
        liveCounterCharge: quotationType === "Decoration Only" || isDirectTotal ? 0 : liveCounterCharge,
        otherCharges: isDirectTotal ? 0 : otherCharges,
        otherChargesNote: isDirectTotal ? "" : otherChargesNote,
        extraNotes,
        terms,
        showPricingTotal,
        isDirectTotal,
        directTotal: isDirectTotal ? directTotal : 0,
        status,
      };

      const url = mode === "edit" && quotationId ? `/api/quotations/${quotationId}` : "/api/quotations";
      const method = mode === "edit" ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setDirty("quotation-form", false);
        setClientConflict(null);
        showToast(mode === "edit" ? "Quotation updated successfully!" : "Quotation created successfully!");
        router.push(mode === "edit" && quotationId ? `/quotations/${quotationId}` : "/quotations");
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
        showToast(data.error || "Failed to save quotation", "error");
      }
    } catch {
      showToast("Failed to save quotation", "error");
    }
    setSaving(false);
  };

  const handlePrint = async () => {
    const ok = await printElementById(
      "quotation-preview",
      quotationNumber ? `Quotation ${quotationNumber}` : "Quotation Preview"
    );
    if (!ok) {
      showToast("Preview not found", "error");
    }
  };

  const generatePDF = async () => {
    try {
      const filename = `${quotationNumber || `Quotation_${clientName.replace(/\s+/g, "_")}`}.pdf`;
      await downloadElementAsPdf("quotation-preview", filename, 0.4);
      showToast("Choose Save as PDF in the print dialog");
    } catch (e) {
      console.error(e);
      showToast("Failed to generate PDF", "error");
    }
  };

  const generateDocx = async () => {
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
          children: [new TextRun({ text: quotationNumber ? `QUOTATION #${quotationNumber}` : "QUOTATION PREVIEW", bold: true, size: 28, color: "B91C3C" })],
          alignment: AlignmentType.CENTER,
        })
      );
      children.push(new Paragraph({ children: [] }));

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

      days.forEach((day) => {
        day.sessions.forEach((session) => {
          const headerParts = [
            `Date: ${formatDate(day.date)}`,
            `Time: ${session.time}`,
            ...(!isDirectTotal || session.guests > 0 ? [`Persons: ${session.guests}`] : []),
            ...(!isDirectTotal ? [`Price: ₹${session.ratePerPerson}/person`] : []),
          ];
          const headerText = headerParts.join("  |  ");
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

      if (decorationItems.length > 0 || (!isDirectTotal && decorationCharge > 0)) {
        children.push(new Paragraph({ children: [] }));
        if (decorationItems.length > 0) {
          children.push(new Paragraph({ children: [new TextRun({ text: "Decoration / Arrangement:", bold: true, size: 22 })] }));
          decorationItems.forEach((item) => {
            if (isDirectTotal) {
              children.push(new Paragraph({ children: [new TextRun({ text: `  ${item.name} — Qty: ${item.quantity}`, size: 20 })] }));
            } else {
              const total = item.quantity * item.price;
              children.push(new Paragraph({ children: [new TextRun({ text: `  ${item.name} — Qty: ${item.quantity} × ₹${item.price.toLocaleString("en-IN")} = ₹${total.toLocaleString("en-IN")}`, size: 20 })] }));
            }
          });
          if (!isDirectTotal) {
            children.push(new Paragraph({ children: [new TextRun({ text: `  Decoration Total: ₹${decorationCharge.toLocaleString("en-IN")}`, bold: true, size: 22 })] }));
          }
        } else {
          children.push(new Paragraph({ children: [new TextRun({ text: `Decoration: ₹${decorationCharge.toLocaleString("en-IN")}`, size: 22 })] }));
        }
      }

      if (!isDirectTotal && (liveCounterCharge > 0 || otherCharges > 0)) {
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
      a.download = `${quotationNumber || `Quotation_${clientName.replace(/\s+/g, "_")}`}.docx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Word document downloaded!");
    } catch (e) {
      console.error(e);
      showToast("Failed to generate DOCX", "error");
    }
  };

  const detailedTotalAmount = (() => {
    let base = 0;
    days.forEach((day) => {
      day.sessions.forEach((session) => {
        base += session.guests * session.ratePerPerson;
      });
    });
    const decTotal = decorationItems.reduce((sum, item) => sum + item.quantity * item.price, 0);
    return base + decTotal + (quotationType === "Decoration Only" ? 0 : liveCounterCharge) + otherCharges;
  })();

  const totalAmount = isDirectTotal ? directTotal : detailedTotalAmount;

  const switchPricingMode = (direct: boolean) => {
    if (direct && !isDirectTotal && directTotal === 0 && detailedTotalAmount > 0) {
      setDirectTotal(detailedTotalAmount);
    }
    setIsDirectTotal(direct);
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  };

  const activeSessionData = getActiveSession();

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <div className="text-ink-secondary">Loading quotation...</div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Step Indicator */}
      <div className="border-b border-line bg-sidebar px-8 py-4">
        <div className="flex items-center justify-between max-w-5xl mx-auto">
          {activeSteps.map((s, i) => {
            const isActive = effectiveStep === s.id;
            const isDone = currentStepIndex > i;
            return (
              <button
                key={s.id}
                onClick={() => setStep(s.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${
                  isActive
                    ? "bg-forest-soft text-forest border border-[#cbd8ce]"
                    : isDone
                    ? "text-green-400"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${
                    isActive
                      ? "bg-forest text-white"
                      : isDone
                      ? "bg-green-500/20 text-green-400"
                      : "bg-subtle text-ink-muted"
                  }`}
                >
                  {isDone ? "✓" : i + 1}
                </div>
                <span className="text-sm font-medium hidden lg:inline">{s.label}</span>
                {i < activeSteps.length - 1 && (
                  <div className="w-8 h-px bg-surface-500 ml-2 hidden xl:block" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <div className="flex-1 overflow-y-auto p-8">
        <div className="max-w-5xl mx-auto">
          {effectiveStep === 1 && (
            <div className="animate-slide-up space-y-6">
              <div className="flex items-center gap-3 mb-6">
                <User size={22} className="text-forest" />
                <h2 className="text-xl font-bold text-ink">
                  {mode === "edit" ? `Edit Quotation #${quotationNumber}` : "Client Details"}
                </h2>
              </div>

              <div className="glass-card p-6 space-y-5">
                <div className="border-b border-line pb-5">
                  <label className="form-label">Quotation Number</label>
                  <input
                    value={quotationNumber}
                    onChange={(e) => setQuotationNumber(e.target.value)}
                    className="form-input max-w-sm"
                    placeholder="Enter quotation number"
                  />
                </div>

                <div className="border-b border-line pb-5">
                  <label className="form-label mb-2">Quotation Type</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setQuotationType("Catering + Decoration")}
                      className={`px-4 py-3 rounded-xl border text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                        quotationType === "Catering + Decoration"
                          ? "bg-forest-soft text-forest border-[#cbd8ce] shadow-lg shadow-brand-500/5"
                          : "bg-subtle text-ink-secondary border-transparent hover:border-surface-400"
                      }`}
                    >
                      🍽️ Catering + Decoration
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuotationType("Decoration Only")}
                      className={`px-4 py-3 rounded-xl border text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                        quotationType === "Decoration Only"
                          ? "bg-forest-soft text-forest border-[#cbd8ce] shadow-lg shadow-brand-500/5"
                          : "bg-subtle text-ink-secondary border-transparent hover:border-surface-400"
                      }`}
                    >
                      ✨ Decoration Only
                    </button>
                  </div>
                </div>

                <div className="border-b border-line pb-5">
                  <label className="form-label mb-2">Pricing Mode</label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => switchPricingMode(false)}
                      className={`px-4 py-3 rounded-xl border text-left transition-all ${
                        !isDirectTotal
                          ? "bg-forest-soft text-forest border-[#cbd8ce] shadow-lg shadow-brand-500/5"
                          : "bg-subtle text-ink-secondary border-transparent hover:border-surface-400"
                      }`}
                    >
                      <div className="text-sm font-semibold">Item-wise / Per-Plate Pricing</div>
                      <div className="text-xs opacity-75 mt-0.5">
                        Enter rate per person and individual decoration prices
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => switchPricingMode(true)}
                      className={`px-4 py-3 rounded-xl border text-left transition-all ${
                        isDirectTotal
                          ? "bg-forest-soft text-forest border-[#cbd8ce] shadow-lg shadow-brand-500/5"
                          : "bg-subtle text-ink-secondary border-transparent hover:border-surface-400"
                      }`}
                    >
                      <div className="text-sm font-semibold">Direct Total Quotation</div>
                      <div className="text-xs opacity-75 mt-0.5">
                        Add menu &amp; decoration items without rates and enter one direct total
                      </div>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="relative">
                    <label className="form-label">
                      Client Name <span className="text-danger-fg">*</span>
                    </label>
                    <input
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      className="form-input"
                      placeholder="Enter client name"
                      onFocus={() => clientSuggestions.length > 0 && setShowSuggestions(true)}
                      onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                    />
                    {selectedClientId ? (
                      <div className="mt-1 flex items-center justify-between text-[11px] text-success-fg">
                        <span>Linked to existing customer #{selectedClientId}</span>
                        <button
                          type="button"
                          onClick={() => setSelectedClientId(null)}
                          className="text-ink-muted hover:text-ink underline"
                        >
                          Unlink / Create New
                        </button>
                      </div>
                    ) : (
                      clientName.trim() && (
                        <div className="mt-1 text-[11px] text-ink-muted">
                          {clientContact.trim()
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
                            <div className="text-ink-secondary text-xs">
                              {c.contact || "No phone"}
                            </div>
                            {c.address && (
                              <div className="text-ink-muted text-xs truncate">{c.address}</div>
                            )}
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
                      placeholder="Phone number (used to match customers)"
                    />
                  </div>
                </div>

                <div>
                  <label className="form-label">Event Venue</label>
                  <input
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    className="form-input"
                    placeholder="e.g. Garden Hall, Royal Palace"
                  />
                </div>

                <div>
                  <label className="form-label">Event Address</label>
                  <textarea
                    value={eventAddress}
                    onChange={(e) => setEventAddress(e.target.value)}
                    className="form-textarea"
                    placeholder="Full address of the event"
                    rows={2}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="form-label">Event Type</label>
                    <select
                      value={eventType}
                      onChange={(e) => setEventType(e.target.value)}
                      className="form-input appearance-none cursor-pointer"
                    >
                      <option value="">Select Event Type</option>
                      <option value="Wedding">Wedding</option>
                      <option value="Reception">Reception</option>
                      <option value="Engagement">Engagement</option>
                      <option value="Birthday">Birthday</option>
                      <option value="Anniversary">Anniversary</option>
                      <option value="Corporate">Corporate Event</option>
                      <option value="Festival">Festival</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Special Notes</label>
                    <input
                      value={specialNotes}
                      onChange={(e) => setSpecialNotes(e.target.value)}
                      className="form-input"
                      placeholder="Any special requirements"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {effectiveStep === 2 && (
            <div className="animate-slide-up space-y-6">
              <div className="flex items-center gap-3 mb-6">
                <Calendar size={22} className="text-forest" />
                <h2 className="text-xl font-bold text-ink">Event Schedule</h2>
              </div>
              <p className="text-ink-muted text-sm -mt-4 mb-4">
                Add dates and select the time sessions for each day. You&apos;ll configure menu and guest details in the next step.
              </p>

              {days.map((day, i) => (
                <div key={i} className="glass-card p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-ink">Day {i + 1}</h3>
                    {days.length > 1 && (
                      <button
                        onClick={() => {
                          setDays(days.filter((_, j) => j !== i));
                          setActiveSessionKey("");
                        }}
                        className="btn-icon text-danger-fg"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="form-label">Date</label>
                    <input
                      type="date"
                      value={day.date}
                      onChange={(e) => {
                        const newDays = [...days];
                        newDays[i] = { ...newDays[i], date: e.target.value };
                        setDays(newDays);
                      }}
                      className="form-input"
                    />
                  </div>

                  <div>
                    <label className="form-label">Quick Add Sessions</label>
                    <div className="flex gap-2 flex-wrap">
                      {SESSION_PRESETS.map((preset) => {
                        const exists = day.sessions.some((s) => s.time === preset);
                        return (
                          <button
                            key={preset}
                            onClick={() => {
                              if (exists) {
                                const idx = day.sessions.findIndex((s) => s.time === preset);
                                removeSessionFromDay(i, idx);
                              } else {
                                addSessionToDay(i, preset);
                              }
                            }}
                            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                              exists
                                ? "bg-forest-soft text-forest border border-[#cbd8ce]"
                                : "bg-subtle text-ink-secondary border border-transparent hover:border-surface-400"
                            }`}
                          >
                            {preset}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="form-label">Custom Time</label>
                    <div className="flex gap-2">
                      <input
                        value={customTimes[i] || ""}
                        onChange={(e) => setCustomTimes({ ...customTimes, [i]: e.target.value })}
                        className="form-input flex-1"
                        placeholder="e.g. 10:00 AM, 4:00 PM"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && customTimes[i]?.trim()) {
                            addSessionToDay(i, customTimes[i].trim());
                            setCustomTimes({ ...customTimes, [i]: "" });
                          }
                        }}
                      />
                      <button
                        onClick={() => {
                          if (customTimes[i]?.trim()) {
                            addSessionToDay(i, customTimes[i].trim());
                            setCustomTimes({ ...customTimes, [i]: "" });
                          }
                        }}
                        className="btn-primary"
                      >
                        <Plus size={16} />
                        Add
                      </button>
                    </div>
                  </div>

                  {day.sessions.length > 0 && (
                    <div>
                      <label className="form-label">Added Sessions</label>
                      <div className="flex flex-wrap gap-2">
                        {day.sessions.map((session, si) => (
                          <div
                            key={si}
                            className="flex items-center gap-2 bg-subtle rounded-xl px-3 py-2 text-sm"
                          >
                            <Clock size={12} className="text-forest" />
                            <span className="text-ink font-medium">{session.time}</span>
                            <button
                              onClick={() => removeSessionFromDay(i, si)}
                              className="text-danger-fg hover:text-danger-fg transition-colors"
                            >
                              <Minus size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              <button
                onClick={() => setDays([...days, { date: "", sessions: [] }])}
                className="btn-secondary w-full justify-center"
              >
                <Plus size={16} />
                Add Another Day
              </button>
            </div>
          )}

          {effectiveStep === 3 && (
            <div className="animate-slide-up">
              <div className="flex items-center gap-3 mb-6">
                <Clock size={22} className="text-forest" />
                <h2 className="text-xl font-bold text-ink">Session Details</h2>
              </div>
              <p className="text-ink-muted text-sm -mt-4 mb-6">
                Configure guests, price, and menu for each session individually.
              </p>

              {allSessions.length === 0 ? (
                <div className="glass-card p-12 text-center">
                  <Calendar size={48} className="mx-auto mb-4 text-ink-muted opacity-50" />
                  <h3 className="text-lg font-semibold text-ink mb-2">No sessions added yet</h3>
                  <p className="text-ink-secondary text-sm mb-4">
                    Go back to the Event step to add dates and sessions first.
                  </p>
                  <button onClick={() => setStep(2)} className="btn-primary">
                    <ArrowLeft size={16} />
                    Go to Event Schedule
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex gap-2 mb-6 overflow-x-auto pb-2 scrollbar-thin">
                    {allSessions.map(({ dayIdx, sessionIdx, date, time, session }) => {
                      const key = `${dayIdx}-${sessionIdx}`;
                      const isActive = resolvedActiveKey === key;
                      const hasItems = session.items.length > 0;
                      const hasGuests = session.guests > 0;
                      return (
                        <button
                          key={key}
                          onClick={() => setActiveSessionKey(key)}
                          className={`flex-shrink-0 px-4 py-3 rounded-xl text-sm font-medium transition-all border ${
                            isActive
                              ? "bg-forest-soft text-forest border-[#cbd8ce] shadow-lg shadow-brand-500/10"
                              : "bg-card text-ink-secondary border-line-strong hover:border-surface-400 hover:text-ink"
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
                              <span className="text-[10px] bg-info-bg text-info-fg px-1.5 py-0.5 rounded-full">
                                {session.items.length} items
                              </span>
                            )}
                            {!hasGuests && !hasItems && (
                              <span className="text-[10px] bg-warning-bg text-warning-fg px-1.5 py-0.5 rounded-full">
                                Not configured
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {activeSessionData && (
                    <div className="space-y-6">
                      <div className="glass-card p-4 bg-forest-soft/40 border border-brand-500/10">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-forest-soft flex items-center justify-center">
                            <Clock size={18} className="text-forest" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-ink">
                              {formatDate(days[activeSessionData.dayIdx].date)} — {activeSessionData.session.time}
                            </h3>
                            <p className="text-xs text-ink-muted">Configure guests, rate, and menu for this session</p>
                          </div>
                        </div>
                      </div>

                      <div className="glass-card p-6">
                        <h3 className="text-sm font-semibold text-ink mb-4 flex items-center gap-2">
                          <Users size={16} className="text-forest" />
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
                            {isDirectTotal ? (
                              <div className="h-16 rounded-xl bg-card/60 border border-[#cbd8ce] px-4 flex items-center justify-center text-center text-xs text-ink-secondary">
                                Direct Total mode active — per-person rate not needed (enter total in Extras step)
                              </div>
                            ) : (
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
                            )}
                          </div>
                        </div>

                        {!isDirectTotal && activeSessionData.session.guests > 0 && activeSessionData.session.ratePerPerson > 0 && (
                          <div className="mt-4 p-3 bg-forest-soft/70 border border-[#cbd8ce] rounded-xl text-center">
                            <p className="text-ink-secondary text-xs mb-0.5">Session Amount</p>
                            <p className="text-xl font-bold gradient-text">
                              ₹{(activeSessionData.session.guests * activeSessionData.session.ratePerPerson).toLocaleString("en-IN")}
                            </p>
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
                            <BookOpen size={16} className="text-forest" />
                            Menu for this Session
                          </h3>
                          <div className="flex items-center gap-2">
                            {templates.length > 0 && (
                              <div className="relative group">
                                <button className="btn-secondary text-xs py-1.5">
                                  <BookOpen size={12} />
                                  Templates
                                </button>
                                <div className="absolute right-0 top-full mt-2 bg-card border border-line-strong rounded-xl shadow-2xl w-64 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-20">
                                  {templates.map((t) => (
                                    <div key={t.id} className="flex items-center justify-between px-4 py-2.5 hover:bg-subtle">
                                      <button
                                        onClick={() => loadTemplate(t)}
                                        className="text-sm text-ink flex-1 text-left"
                                      >
                                        {t.name}
                                        <span className="text-ink-muted text-xs ml-2">({t.items.length} items)</span>
                                      </button>
                                      <button onClick={() => deleteTemplate(t.id)} className="text-danger-fg hover:text-danger-fg ml-2">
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
                          <div className="space-y-4">
                            <div className="relative">
                              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                              <input
                                value={menuSearch}
                                onChange={(e) => setMenuSearch(e.target.value)}
                                className="form-input pl-10"
                                placeholder="Search food items... (e.g. પનીર)"
                              />
                            </div>

                            <div className="glass-card p-3 border border-dashed border-warning-border bg-warning-bg/60">
                              <div className="flex items-center gap-2 mb-2">
                                <PenLine size={14} className="text-warning-fg" />
                                <span className="text-xs font-semibold text-warning-fg uppercase tracking-wider">Write Your Own Item</span>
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
                                    className="w-full flex items-center justify-between p-4 hover:bg-subtle transition-colors"
                                  >
                                    <div className="flex items-center gap-3">
                                      {expandedCategories.has(group.id) ? (
                                        <ChevronDown size={16} className="text-forest" />
                                      ) : (
                                        <ChevronRight size={16} className="text-ink-muted" />
                                      )}
                                      <span className="font-medium text-ink">{group.name}</span>
                                      <span className="text-xs text-ink-muted bg-subtle px-2 py-0.5 rounded-full">
                                        {group.items.length}
                                      </span>
                                    </div>
                                  </button>

                                  {expandedCategories.has(group.id) && (
                                    <div className="border-t border-line">
                                      {group.directItems.map((item) => {
                                        const isSelected = activeSessionData.session.items.some(
                                          (s) => s.foodItemId === item.id
                                        );
                                        return (
                                          <div
                                            key={item.id}
                                            className={`flex items-center justify-between px-4 py-3 hover:bg-subtle/60 transition-colors ${
                                              isSelected ? "bg-forest-soft/40" : ""
                                            }`}
                                          >
                                            <div className="pl-7">
                                              <span className="text-sm text-ink">{item.gujaratiName}</span>
                                              {item.englishName && (
                                                <span className="text-xs text-ink-muted ml-2">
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
                                                  ? "bg-danger-bg text-danger-fg hover:bg-[#fee2e2]"
                                                  : "bg-forest-soft text-forest hover:bg-[#d8e3da]"
                                              }`}
                                            >
                                              {isSelected ? <Minus size={14} /> : <Plus size={14} />}
                                            </button>
                                          </div>
                                        );
                                      })}

                                      {group.subCatGroups.map((subGroup) => {
                                        const subKey = `${group.id}-${subGroup.id}`;
                                        return (
                                          <div key={subGroup.id} className="border-t border-line">
                                            <button
                                              onClick={() => toggleSubCategory(subKey)}
                                              className="w-full flex items-center justify-between px-4 py-2.5 pl-10 hover:bg-subtle/60 transition-colors"
                                            >
                                              <div className="flex items-center gap-2">
                                                {expandedSubCategories.has(subKey) ? (
                                                  <ChevronDown size={14} className="text-warning-fg" />
                                                ) : (
                                                  <ChevronRight size={14} className="text-ink-muted" />
                                                )}
                                                <span className="text-sm font-medium text-warning-fg">{subGroup.name}</span>
                                                <span className="text-[10px] text-ink-muted bg-subtle px-1.5 py-0.5 rounded-full">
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
                                                      className={`flex items-center justify-between px-4 py-2.5 hover:bg-subtle/60 transition-colors ${
                                                        isSelected ? "bg-forest-soft/40" : ""
                                                      }`}
                                                    >
                                                      <div className="pl-14">
                                                        <span className="text-sm text-ink">{item.gujaratiName}</span>
                                                        {item.englishName && (
                                                          <span className="text-xs text-ink-muted ml-2">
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
                                                            ? "bg-danger-bg text-danger-fg hover:bg-[#fee2e2]"
                                                            : "bg-forest-soft text-forest hover:bg-[#d8e3da]"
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

                          <div>
                            <div className="glass-card p-4">
                              <div className="flex items-center justify-between mb-4">
                                <h3 className="font-semibold text-ink">
                                  Selected Menu
                                  <span className="text-forest text-sm font-normal ml-2">
                                    ({activeSessionData.session.items.length} items)
                                  </span>
                                </h3>
                                {activeSessionData.session.items.length > 0 && (
                                  <button
                                    onClick={() => updateActiveSession((s) => ({ ...s, items: [] }))}
                                    className="text-xs text-danger-fg hover:text-danger-fg"
                                  >
                                    Clear All
                                  </button>
                                )}
                              </div>

                              {activeSessionData.session.items.length === 0 ? (
                                <div className="text-center py-12 text-ink-muted text-sm">
                                  <BookOpen size={32} className="mx-auto mb-3 opacity-50" />
                                  Click &quot;+&quot; on food items to add them
                                </div>
                              ) : (
                                <div className="space-y-1 max-h-[50vh] overflow-y-auto">
                                  {activeSessionData.session.items.map((item, index) => (
                                    <div
                                      key={item.foodItemId}
                                      className="flex items-center gap-2 p-2.5 rounded-lg bg-subtle/60 hover:bg-subtle group"
                                    >
                                      <span className="text-xs text-ink-muted w-5 text-right">{index + 1}.</span>
                                      <div className="flex-1 min-w-0">
                                        <p className="text-sm text-ink truncate flex items-center gap-1.5">
                                          {item.gujaratiName}
                                          {item.isCustom && (
                                            <span className="inline-flex items-center text-[9px] bg-warning-bg text-warning-fg px-1.5 py-0.5 rounded-full font-medium">
                                              <PenLine size={8} className="mr-0.5" />
                                              Custom
                                            </span>
                                          )}
                                        </p>
                                        <p className="text-[10px] text-ink-muted">
                                          {item.categoryName}
                                          {item.subCategoryName ? ` › ${item.subCategoryName}` : ""}
                                        </p>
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
                                          className="btn-icon !p-1 text-danger-fg"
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

          {effectiveStep === 4 && (
            <div className="animate-slide-up space-y-6">
              <div className="flex items-center justify-between flex-wrap gap-3 mb-6">
                <div className="flex items-center gap-3">
                  <FileText size={22} className="text-forest" />
                  <h2 className="text-xl font-bold text-ink">Additional Charges & Terms</h2>
                </div>
                <div className="inline-flex rounded-xl bg-subtle/70 p-1 border border-line">
                  <button
                    type="button"
                    onClick={() => switchPricingMode(false)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      !isDirectTotal ? "bg-forest text-white" : "text-ink-secondary hover:text-ink"
                    }`}
                  >
                    Detailed Pricing
                  </button>
                  <button
                    type="button"
                    onClick={() => switchPricingMode(true)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      isDirectTotal ? "bg-forest text-white" : "text-ink-secondary hover:text-ink"
                    }`}
                  >
                    Direct Total
                  </button>
                </div>
              </div>

              <div className="glass-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
                    <IndianRupee size={16} className="text-forest" />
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
                        <tr className="border-b border-line">
                          <th className="text-left py-2 px-2 text-ink-secondary font-medium text-xs uppercase tracking-wider">Item Name</th>
                          <th className="text-center py-2 px-2 text-ink-secondary font-medium text-xs uppercase tracking-wider w-24">Qty</th>
                          {!isDirectTotal && (
                            <>
                              <th className="text-center py-2 px-2 text-ink-secondary font-medium text-xs uppercase tracking-wider w-32">Price (₹)</th>
                              <th className="text-right py-2 px-2 text-ink-secondary font-medium text-xs uppercase tracking-wider w-32">Total (₹)</th>
                            </>
                          )}
                          <th className="w-10"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {decorationItems.map((item, idx) => (
                          <tr key={idx} className="border-b border-line group">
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
                            {!isDirectTotal && (
                              <>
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
                                <td className="py-2 px-2 text-right font-medium text-ink">
                                  ₹{(item.quantity * item.price).toLocaleString("en-IN")}
                                </td>
                              </>
                            )}
                            <td className="py-2 px-1">
                              <button
                                onClick={() => setDecorationItems(decorationItems.filter((_, i) => i !== idx))}
                                className="btn-icon !p-1 text-danger-fg opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      {!isDirectTotal && (
                        <tfoot>
                          <tr className="border-t border-line">
                            <td colSpan={3} className="py-3 px-2 text-right font-semibold text-ink">Decoration Total</td>
                            <td className="py-3 px-2 text-right font-bold text-lg gradient-text">
                              ₹{decorationCharge.toLocaleString("en-IN")}
                            </td>
                            <td></td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-8 text-ink-muted text-sm">
                    <IndianRupee size={32} className="mx-auto mb-3 opacity-40" />
                    <p>No decoration items added yet</p>
                    <p className="text-xs mt-1 text-ink-muted">Click &quot;Add Item&quot; to add tent, chairs, etc.</p>
                  </div>
                )}
              </div>

              {isDirectTotal ? (
                <div className="glass-card p-6 ">
                  <h3 className="text-sm font-semibold text-ink mb-2">Direct Quotation Total (₹)</h3>
                  <p className="text-xs text-ink-muted mb-4">
                    Enter the direct lump-sum total for all selected menu and decoration items.
                  </p>
                  <input
                    type="number"
                    min={0}
                    value={directTotal || ""}
                    onChange={(e) => setDirectTotal(parseFloat(e.target.value) || 0)}
                    className="form-input text-2xl font-bold"
                    placeholder="Enter direct quotation total"
                  />
                </div>
              ) : (
                <div className="glass-card p-6">
                  <h3 className="text-sm font-semibold text-ink mb-4">Other Charges (Optional)</h3>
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
              )}

              <div className="glass-card p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">Show Pricing Total in PDF</h3>
                    <p className="text-xs text-ink-muted mt-1">
                      When disabled, pricing totals will be hidden in the generated PDF/preview
                    </p>
                  </div>
                  <button
                    onClick={() => setShowPricingTotal(!showPricingTotal)}
                    className={`w-12 h-6 rounded-full transition-all relative ${
                      showPricingTotal ? "bg-forest" : "bg-surface-500"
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
                <h3 className="text-sm font-semibold text-ink mb-4">Extra Notes</h3>
                <textarea
                  value={extraNotes}
                  onChange={(e) => setExtraNotes(e.target.value)}
                  className="form-textarea"
                  placeholder="Any additional notes for the quotation"
                  rows={3}
                />
              </div>

              <div className="glass-card p-6">
                <h3 className="text-sm font-semibold text-ink mb-4">Terms & Conditions</h3>
                <textarea
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  className="form-textarea"
                  rows={6}
                  placeholder="Terms and conditions..."
                />
              </div>

              <div className="glass-card p-6 ">
                <h3 className="text-sm font-semibold text-ink mb-4">Quotation Summary</h3>
                <div className="space-y-2 text-sm">
                  {!isDirectTotal && allSessions.map(({ dayIdx, sessionIdx, date, time, session }) => {
                    const sessionAmount = session.guests * session.ratePerPerson;
                    if (sessionAmount <= 0) return null;
                    return (
                      <div key={`${dayIdx}-${sessionIdx}`} className="flex justify-between">
                        <span className="text-ink-secondary">
                          {formatDate(date)} {time} ({session.guests} × ₹{session.ratePerPerson})
                        </span>
                        <span className="text-ink">₹{sessionAmount.toLocaleString("en-IN")}</span>
                      </div>
                    );
                  })}
                  {!isDirectTotal && decorationCharge > 0 && (
                    <div className="flex justify-between">
                      <span className="text-ink-secondary">Decoration</span>
                      <span className="text-ink">₹{decorationCharge.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  {!isDirectTotal && liveCounterCharge > 0 && (
                    <div className="flex justify-between">
                      <span className="text-ink-secondary">Live Counter</span>
                      <span className="text-ink">₹{liveCounterCharge.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  {!isDirectTotal && otherCharges > 0 && (
                    <div className="flex justify-between">
                      <span className="text-ink-secondary">Other Charges</span>
                      <span className="text-ink">₹{otherCharges.toLocaleString("en-IN")}</span>
                    </div>
                  )}
                  <div className={`${!isDirectTotal ? "border-t border-line pt-2 " : ""}flex justify-between`}>
                    <span className="font-semibold text-ink">
                      {isDirectTotal ? "Direct Total" : "Total"}
                    </span>
                    <span className="text-xl font-bold gradient-text">
                      ₹{totalAmount.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {effectiveStep === 5 && (
            <div className="animate-slide-up">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <Eye size={22} className="text-forest" />
                  <h2 className="text-xl font-bold text-ink">
                    {mode === "edit" ? "Preview & Save" : "Preview & Download"}
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={handlePrint} className="btn-secondary" title="Print">
                    <Printer size={16} />
                    Print
                  </button>
                  <button onClick={generatePDF} className="btn-secondary" title="Choose Save as PDF">
                    <FileText size={16} />
                    PDF
                  </button>
                  <button onClick={generateDocx} className="btn-secondary" title="Download Word">
                    <FileType size={16} />
                    Word
                  </button>
                  <button onClick={() => saveQuotation()} className="btn-primary" disabled={saving}>
                    <Save size={16} />
                    {saving ? "Saving..." : mode === "edit" ? "Update Quotation" : "Save Quotation"}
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
                isDirectTotal={isDirectTotal}
                quotationNumber={quotationNumber || undefined}
                quotationType={quotationType}
              />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Navigation */}
      <div className="border-t border-line bg-sidebar px-8 py-4">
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

          <div className="text-sm text-ink-muted">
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
            <button onClick={() => saveQuotation()} className="btn-primary" disabled={saving}>
              <Save size={16} />
              {saving ? "Saving..." : mode === "edit" ? "Update Quotation" : "Save Quotation"}
            </button>
          )}
        </div>
      </div>

      {clientConflict && (
        <CustomerConflictModal
          conflict={clientConflict}
          submitting={saving}
          onResolve={(action) => saveQuotation(action)}
          onCancel={() => setClientConflict(null)}
        />
      )}
    </div>
  );
}
