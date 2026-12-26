import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requireModule } from "@/lib/modules";
import { requirePermission } from "@/lib/rbac";

export interface UnifiedCalendarItem {
  id: string;
  kind: "catering_event" | "catering_quotation" | "farmhouse_event" | "farmhouse_blocked";
  businessId: 1 | 2;
  businessSlug: "catering" | "farmhouse";
  businessLabel: "Catering" | "Farmhouse";
  date: string;
  startDate: string;
  endDate: string;
  refNumber: string;
  title: string;
  subtitle: string;
  status: string;
  isTentative: boolean;
  totalGuests: number;
  href: string;
  sessions?: { time: string; guests: number }[];
}

function getMonthRange(month: string): { start: string; end: string; daysInMonth: number } {
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  return {
    start: `${month}-01`,
    end: `${month}-${String(daysInMonth).padStart(2, "0")}`,
    daysInMonth,
  };
}

function enumerateDatesInMonth(startDate: string, endDate: string, monthStart: string, monthEnd: string): string[] {
  const from = startDate > monthStart ? startDate : monthStart;
  const to = endDate < monthEnd ? endDate : monthEnd;
  if (to < from) return [];
  const dates: string[] = [];
  const cur = new Date(from + "T00:00:00Z");
  const last = new Date(to + "T00:00:00Z");
  while (cur <= last) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return dates;
}

// GET /api/calendar?month=YYYY-MM&scope=all|catering|farmhouse
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("calendar");
  if (!mod.ok) return mod.response;

  try {
    const cfg = mod.config;
    const rawMonth = request.nextUrl.searchParams.get("month") || "";
    const month = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : new Date().toISOString().slice(0, 7);
    const { start: monthStart, end: monthEnd } = getMonthRange(month);

    const requestedScope = (request.nextUrl.searchParams.get("scope") || "all").toLowerCase();
    const includeCatering =
      cfg.cateringEnabled && (requestedScope === "all" || requestedScope === "catering" || !cfg.farmhouseEnabled);
    const includeFarmhouse =
      cfg.farmhouseEnabled && (requestedScope === "all" || requestedScope === "farmhouse" || !cfg.cateringEnabled);

    const items: UnifiedCalendarItem[] = [];

    // ─── CATERING ────────────────────────────────────────────────────────────────
    if (includeCatering) {
      // Find all quotationIds already linked to an active (non-deleted) CateringEvent so we never duplicate
      const linkedEvents = await prisma.cateringEvent.findMany({
        where: { deletedAt: null, quotationId: { not: null } },
        select: { quotationId: true },
      });
      const coveredQuotationIds = new Set<number>(
        linkedEvents.map((e) => e.quotationId).filter((id): id is number => id !== null)
      );

      // 1. Catering Events (exclude Cancelled)
      const cEventDays = await prisma.cateringEventDay.findMany({
        where: {
          date: { startsWith: month },
          cateringEvent: {
            deletedAt: null,
            status: { not: "Cancelled" },
          },
        },
        include: {
          cateringEvent: {
            select: {
              id: true,
              eventNumber: true,
              venue: true,
              eventType: true,
              status: true,
              client: { select: { name: true } },
            },
          },
          sessions: { select: { time: true, guests: true } },
        },
        orderBy: { date: "asc" },
      });

      for (const d of cEventDays) {
        const ev = d.cateringEvent;
        const totalGuests = d.sessions.reduce((sum, s) => sum + (s.guests || 0), 0);
        items.push({
          id: `ce-${d.id}`,
          kind: "catering_event",
          businessId: 1,
          businessSlug: "catering",
          businessLabel: "Catering",
          date: d.date,
          startDate: d.date,
          endDate: d.date,
          refNumber: ev.eventNumber,
          title: ev.client.name,
          subtitle: ev.venue || ev.eventType || "Catering Event",
          status: ev.status,
          isTentative: ev.status === "Tentative",
          totalGuests,
          href: `/catering-events/${ev.id}`,
          sessions: d.sessions,
        });
      }

      // 2. Older Catering Quotations WITHOUT an event record (exclude Rejected & duplicates)
      const qDays = await prisma.quotationDay.findMany({
        where: {
          date: { startsWith: month },
          quotation: {
            deletedAt: null,
            businessId: 1,
            status: { not: "Rejected" },
          },
        },
        include: {
          quotation: {
            select: {
              id: true,
              quotationNumber: true,
              venue: true,
              eventType: true,
              status: true,
              client: { select: { name: true } },
            },
          },
          sessions: { select: { time: true, guests: true } },
        },
        orderBy: { date: "asc" },
      });

      for (const d of qDays) {
        if (coveredQuotationIds.has(d.quotation.id)) continue;
        const q = d.quotation;
        const totalGuests = d.sessions.reduce((sum, s) => sum + (s.guests || 0), 0);
        items.push({
          id: `cq-${d.id}`,
          kind: "catering_quotation",
          businessId: 1,
          businessSlug: "catering",
          businessLabel: "Catering",
          date: d.date,
          startDate: d.date,
          endDate: d.date,
          refNumber: q.quotationNumber,
          title: q.client.name,
          subtitle: q.venue || q.eventType || "Catering Quotation",
          status: q.status,
          isTentative: q.status !== "Accepted",
          totalGuests,
          href: `/quotations/${q.id}`,
          sessions: d.sessions,
        });
      }
    }

    // ─── FARMHOUSE ───────────────────────────────────────────────────────────────
    if (includeFarmhouse) {
      // 3. Farmhouse Events (exclude Cancelled)
      const fhEvents = await prisma.farmhouseEvent.findMany({
        where: {
          deletedAt: null,
          status: { not: "Cancelled" },
          checkInDate: { lte: monthEnd },
          checkOutDate: { gte: monthStart },
        },
        include: {
          client: { select: { name: true } },
          property: { select: { id: true, name: true } },
        },
        orderBy: { checkInDate: "asc" },
      });

      for (const ev of fhEvents) {
        const covered = enumerateDatesInMonth(ev.checkInDate, ev.checkOutDate, monthStart, monthEnd);
        for (const dateStr of covered) {
          items.push({
            id: `fe-${ev.id}-${dateStr}`,
            kind: "farmhouse_event",
            businessId: 2,
            businessSlug: "farmhouse",
            businessLabel: "Farmhouse",
            date: dateStr,
            startDate: ev.checkInDate,
            endDate: ev.checkOutDate,
            refNumber: ev.eventNumber,
            title: ev.client.name,
            subtitle: ev.property.name,
            status: ev.status,
            isTentative: ev.status === "Tentative",
            totalGuests: ev.actualGuests ?? ev.guests ?? 0,
            href: `/farmhouse/events/${ev.id}`,
          });
        }
      }

      // 4. Blocked Farmhouse Property Dates
      const blocks = await prisma.propertyBlockedDate.findMany({
        where: {
          deletedAt: null,
          property: { deletedAt: null },
          startDate: { lte: monthEnd },
          endDate: { gte: monthStart },
        },
        include: {
          property: { select: { id: true, name: true } },
        },
        orderBy: { startDate: "asc" },
      });

      for (const b of blocks) {
        const covered = enumerateDatesInMonth(b.startDate, b.endDate, monthStart, monthEnd);
        for (const dateStr of covered) {
          items.push({
            id: `fb-${b.id}-${dateStr}`,
            kind: "farmhouse_blocked",
            businessId: 2,
            businessSlug: "farmhouse",
            businessLabel: "Farmhouse",
            date: dateStr,
            startDate: b.startDate,
            endDate: b.endDate,
            refNumber: "Blocked",
            title: b.property.name,
            subtitle: b.reason + (b.notes ? ` — ${b.notes}` : ""),
            status: "Blocked",
            isTentative: false,
            totalGuests: 0,
            href: `/farmhouse/properties/${b.property.id}`,
          });
        }
      }
    }

    items.sort((a, b) => a.date.localeCompare(b.date) || a.businessLabel.localeCompare(b.businessLabel));

    return NextResponse.json({
      month,
      cateringEnabled: cfg.cateringEnabled,
      farmhouseEnabled: cfg.farmhouseEnabled,
      items,
    });
  } catch (error) {
    console.error("[Calendar] GET error:", error);
    return NextResponse.json({ error: "Failed to fetch calendar items" }, { status: 500 });
  }
}
