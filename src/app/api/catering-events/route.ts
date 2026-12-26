import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { getAppConfig, requireModule } from "@/lib/modules";
import { resolveClient } from "@/lib/clientMatching";
import { writeAuditLog } from "@/lib/auditLog";
import { resolveOptionalDocNumber } from "@/lib/optionalNumber";

const VALID_STATUSES = ["Tentative", "Confirmed", "Completed", "Cancelled"];

export async function checkDailyCapacity(dates: string[], excludeEventId?: number) {
  const cfg = await getAppConfig();
  const limit = cfg.maxCateringEventsPerDay || 3;
  const uniqueDates = Array.from(new Set(dates.filter(Boolean)));
  const warnings: { date: string; existingCount: number; limit: number }[] = [];

  for (const date of uniqueDates) {
    const count = await prisma.cateringEvent.count({
      where: {
        deletedAt: null,
        status: { not: "Cancelled" },
        ...(excludeEventId ? { id: { not: excludeEventId } } : {}),
        days: { some: { date } },
      },
    });
    if (count >= limit) {
      warnings.push({ date, existingCount: count, limit });
    }
  }
  return { limit, warnings };
}

// GET - list catering events (or ?checkDates=YYYY-MM-DD,YYYY-MM-DD&excludeId=...)
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("catering_events");
  if (!mod.ok) return mod.response;

  try {
    const checkDates = request.nextUrl.searchParams.get("checkDates");
    if (checkDates !== null) {
      const excludeId = parseInt(request.nextUrl.searchParams.get("excludeId") || "0", 10) || undefined;
      const dates = checkDates.split(",").map((d) => d.trim()).filter(Boolean);
      const result = await checkDailyCapacity(dates, excludeId);
      return NextResponse.json(result);
    }

    const status = request.nextUrl.searchParams.get("status") || "";
    const search = (request.nextUrl.searchParams.get("search") || "").trim();

    const where: Record<string, unknown> = { deletedAt: null };
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { eventNumber: { contains: search } },
        { venue: { contains: search } },
        { eventType: { contains: search } },
        { client: { name: { contains: search } } },
        { client: { contact: { contains: search } } },
      ];
    }

    const events = await prisma.cateringEvent.findMany({
      where,
      include: {
        client: { select: { id: true, name: true, contact: true, address: true } },
        quotation: { select: { id: true, quotationNumber: true, status: true } },
        bills: {
          where: { deletedAt: null },
          select: { id: true, billNumber: true, finalAmount: true },
        },
        days: {
          include: {
            sessions: {
              include: { items: { orderBy: { orderIndex: "asc" } } },
            },
          },
          orderBy: { date: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      events,
      maxCateringEventsPerDay: mod.config.maxCateringEventsPerDay,
    });
  } catch (error) {
    console.error("[CateringEvents] GET error:", error);
    return NextResponse.json({ error: "Failed to fetch catering events" }, { status: 500 });
  }
}

// POST - create a catering event directly OR from an accepted quotation
export async function POST(request: NextRequest) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("catering_events");
  if (!mod.ok) return mod.response;

  try {
    const body = await request.json();

    // Quick create directly from a quotation ID if requested
    if (body.fromQuotationId) {
      const qId = parseInt(String(body.fromQuotationId), 10);
      const q = await prisma.quotation.findUnique({
        where: { id: qId },
        include: {
          client: true,
          days: {
            include: {
              sessions: {
                include: { items: { orderBy: { orderIndex: "asc" } } },
              },
            },
            orderBy: { date: "asc" },
          },
        },
      });
      if (!q || q.deletedAt || q.businessId !== 1) {
        return NextResponse.json({ error: "Catering quotation not found" }, { status: 404 });
      }
      if (q.status === "Rejected") {
        return NextResponse.json({ error: "Cannot create an event from a rejected quotation." }, { status: 400 });
      }

      const existingForQ = await prisma.cateringEvent.findFirst({
        where: { quotationId: q.id, deletedAt: null },
      });
      if (existingForQ) {
        return NextResponse.json({ event: existingForQ, alreadyExists: true }, { status: 200 });
      }

      const dates = q.days.map((d) => d.date);
      const capacity = await checkDailyCapacity(dates);
      const eventNumber = resolveOptionalDocNumber(body.eventNumber, "DRAFT-CE");
      const dupEv = await prisma.cateringEvent.findUnique({
        where: { eventNumber },
        select: { id: true },
      });
      if (dupEv) {
        return NextResponse.json(
          { error: "This event number already exists. Please use a different number." },
          { status: 409 }
        );
      }

      const event = await prisma.cateringEvent.create({
        data: {
          businessId: 1,
          eventNumber,
          quotationId: q.id,
          clientId: q.clientId,
          venue: q.venue,
          eventAddress: q.eventAddress,
          eventType: q.eventType,
          status: VALID_STATUSES.includes(body.status) ? body.status : "Tentative",
          advanceAmount: Math.max(0, Number(body.advanceAmount) || 0),
          advanceDate: body.advanceDate || "",
          advanceMethod: body.advanceMethod || "Cash",
          advanceRef: body.advanceRef || "",
          decorationCharge: q.decorationCharge,
          liveCounterCharge: q.liveCounterCharge,
          otherCharges: q.otherCharges,
          otherChargesNote: q.otherChargesNote,
          notes: q.notes,
          days: {
            create: q.days.map((d) => ({
              date: d.date,
              sessions: {
                create: d.sessions.map((s) => ({
                  time: s.time,
                  guests: s.guests,
                  ratePerPerson: s.ratePerPerson,
                  items: {
                    create: s.items.map((it) => ({
                      foodItemId: it.foodItemId,
                      customName: it.customName,
                      customCategoryName: it.customCategoryName,
                      orderIndex: it.orderIndex,
                    })),
                  },
                })),
              },
            })),
          },
        },
        include: {
          client: true,
          days: { include: { sessions: { include: { items: true } } } },
        },
      });

      await writeAuditLog({
        entityType: "CateringEvent",
        entityId: event.id,
        action: "CREATE",
        description: `Created Catering Event ${event.eventNumber} from Quotation ${q.quotationNumber}`,
        userId: perm.session.uid,
        username: perm.session.sub,
      });

      return NextResponse.json({ event, capacityWarnings: capacity.warnings }, { status: 201 });
    }

    // Direct event creation
    const clientResult = await resolveClient({
      clientId: body.clientId ? Number(body.clientId) : null,
      name: body.clientName || "",
      contact: body.clientContact || "",
      address: body.eventAddress || "",
      resolution: body.clientResolution || null,
      contextLabel: "Catering Event",
    });

    if (!clientResult.ok) {
      return NextResponse.json(
        {
          error: clientResult.error,
          code: clientResult.code,
          existingClient: clientResult.existingClient,
          incoming: clientResult.incoming,
        },
        { status: clientResult.status }
      );
    }

    const rawDays = Array.isArray(body.days) ? body.days : [];
    const dates = rawDays.map((d: { date?: string }) => d.date || "").filter(Boolean);
    const capacity = await checkDailyCapacity(dates);
    const eventNumber = resolveOptionalDocNumber(body.eventNumber, "DRAFT-CE");
    const dupEv = await prisma.cateringEvent.findUnique({
      where: { eventNumber },
      select: { id: true },
    });
    if (dupEv) {
      return NextResponse.json(
        { error: "This event number already exists. Please use a different number." },
        { status: 409 }
      );
    }
    const status = VALID_STATUSES.includes(body.status) ? body.status : "Tentative";

    const event = await prisma.cateringEvent.create({
      data: {
        businessId: 1,
        eventNumber,
        quotationId: body.quotationId ? Number(body.quotationId) : null,
        clientId: clientResult.clientId,
        venue: body.venue || "",
        eventAddress: body.eventAddress || "",
        eventType: body.eventType || "",
        status,
        advanceAmount: Math.max(0, Number(body.advanceAmount) || 0),
        advanceDate: body.advanceDate || "",
        advanceMethod: body.advanceMethod || "Cash",
        advanceRef: body.advanceRef || "",
        decorationCharge: Math.max(0, Number(body.decorationCharge) || 0),
        liveCounterCharge: Math.max(0, Number(body.liveCounterCharge) || 0),
        otherCharges: Math.max(0, Number(body.otherCharges) || 0),
        otherChargesNote: body.otherChargesNote || "",
        notes: body.notes || "",
        days: {
          create: rawDays
            .filter((d: { date?: string }) => Boolean(d.date))
            .map((d: {
              date: string;
              sessions?: {
                time?: string;
                guests?: number;
                ratePerPerson?: number;
                items?: { foodItemId?: number | null; customName?: string | null; customCategoryName?: string | null; orderIndex?: number }[];
              }[];
            }) => ({
              date: d.date,
              sessions: {
                create: (d.sessions || []).map((s) => ({
                  time: s.time || "Event",
                  guests: Number(s.guests) || 0,
                  ratePerPerson: Number(s.ratePerPerson) || 0,
                  items: {
                    create: (s.items || []).map((it, idx) => ({
                      foodItemId: it.foodItemId && it.foodItemId > 0 ? it.foodItemId : null,
                      customName: it.customName || null,
                      customCategoryName: it.customCategoryName || null,
                      orderIndex: it.orderIndex ?? idx,
                    })),
                  },
                })),
              },
            })),
        },
      },
      include: {
        client: true,
        days: { include: { sessions: { include: { items: true } } } },
      },
    });

    await writeAuditLog({
      entityType: "CateringEvent",
      entityId: event.id,
      action: "CREATE",
      description: `Created Catering Event ${event.eventNumber} (${event.status}) for ${clientResult.client.name}`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ event, capacityWarnings: capacity.warnings }, { status: 201 });
  } catch (error) {
    console.error("[CateringEvents] POST error:", error);
    return NextResponse.json({ error: "Failed to create catering event" }, { status: 500 });
  }
}
