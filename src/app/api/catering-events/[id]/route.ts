import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";
import { writeAuditLog, computeChanges } from "@/lib/auditLog";
import { checkDailyCapacity } from "../route";

const VALID_STATUSES = ["Tentative", "Confirmed", "Completed", "Cancelled"];

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("catering_events");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const eventId = parseInt(id, 10);
    if (Number.isNaN(eventId)) return NextResponse.json({ error: "Invalid event ID" }, { status: 400 });

    const event = await prisma.cateringEvent.findUnique({
      where: { id: eventId },
      include: {
        client: true,
        quotation: { select: { id: true, quotationNumber: true, status: true } },
        bills: {
          where: { deletedAt: null },
          select: { id: true, billNumber: true, finalAmount: true, lessAdvance: true },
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
    });
    if (!event || event.deletedAt) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const dates = event.days.map((d) => d.date);
    const capacity = await checkDailyCapacity(dates, event.id);

    // Enrich food item names if linked
    const foodIds = new Set<number>();
    for (const d of event.days) {
      for (const s of d.sessions) {
        for (const it of s.items) {
          if (it.foodItemId) foodIds.add(it.foodItemId);
        }
      }
    }
    const foodMap = new Map<number, { gujaratiName: string; englishName: string | null }>();
    if (foodIds.size > 0) {
      const items = await prisma.foodItem.findMany({
        where: { id: { in: Array.from(foodIds) } },
        select: { id: true, gujaratiName: true, englishName: true },
      });
      items.forEach((f) => foodMap.set(f.id, { gujaratiName: f.gujaratiName, englishName: f.englishName }));
    }

    return NextResponse.json({
      event: {
        ...event,
        days: event.days.map((d) => ({
          ...d,
          sessions: d.sessions.map((s) => ({
            ...s,
            items: s.items.map((it) => ({
              ...it,
              foodItem: it.foodItemId ? foodMap.get(it.foodItemId) || null : null,
            })),
          })),
        })),
      },
      capacityWarnings: capacity.warnings,
      maxCateringEventsPerDay: capacity.limit,
    });
  } catch (error) {
    console.error("[CateringEvent] GET error:", error);
    return NextResponse.json({ error: "Failed to load event" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("catering_events");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const eventId = parseInt(id, 10);
    if (Number.isNaN(eventId)) return NextResponse.json({ error: "Invalid event ID" }, { status: 400 });

    const existing = await prisma.cateringEvent.findUnique({
      where: { id: eventId },
      include: { days: true },
    });
    if (!existing || existing.deletedAt) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const body = await request.json();
    let nextEventNumber = existing.eventNumber;
    if (body.eventNumber !== undefined) {
      const trimmed = typeof body.eventNumber === "string" ? body.eventNumber.trim() : "";
      if (!trimmed) {
        return NextResponse.json({ error: "Event number cannot be empty." }, { status: 400 });
      }
      if (trimmed !== existing.eventNumber) {
        const dup = await prisma.cateringEvent.findFirst({
          where: { eventNumber: trimmed, id: { not: eventId } },
          select: { id: true },
        });
        if (dup) {
          return NextResponse.json(
            { error: "This event number already exists. Please use a different number." },
            { status: 409 }
          );
        }
        nextEventNumber = trimmed;
      }
    }
    const nextStatus =
      body.status && VALID_STATUSES.includes(body.status) ? body.status : existing.status;

    const rawDays = Array.isArray(body.days) ? body.days : null;
    if (rawDays) {
      await prisma.cateringEventDay.deleteMany({ where: { cateringEventId: eventId } });
    }

    const updated = await prisma.cateringEvent.update({
      where: { id: eventId },
      data: {
        eventNumber: nextEventNumber,
        venue: body.venue ?? existing.venue,
        eventAddress: body.eventAddress ?? existing.eventAddress,
        eventType: body.eventType ?? existing.eventType,
        status: nextStatus,
        advanceAmount:
          body.advanceAmount !== undefined
            ? Math.max(0, Number(body.advanceAmount) || 0)
            : existing.advanceAmount,
        advanceDate: body.advanceDate ?? existing.advanceDate,
        advanceMethod: body.advanceMethod ?? existing.advanceMethod,
        advanceRef: body.advanceRef ?? existing.advanceRef,
        decorationCharge:
          body.decorationCharge !== undefined
            ? Math.max(0, Number(body.decorationCharge) || 0)
            : existing.decorationCharge,
        liveCounterCharge:
          body.liveCounterCharge !== undefined
            ? Math.max(0, Number(body.liveCounterCharge) || 0)
            : existing.liveCounterCharge,
        otherCharges:
          body.otherCharges !== undefined
            ? Math.max(0, Number(body.otherCharges) || 0)
            : existing.otherCharges,
        otherChargesNote: body.otherChargesNote ?? existing.otherChargesNote,
        notes: body.notes ?? existing.notes,
        ...(rawDays
          ? {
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
            }
          : {}),
      },
      include: {
        client: true,
        days: { include: { sessions: { include: { items: true } } }, orderBy: { date: "asc" } },
      },
    });

    const dates = updated.days.map((d) => d.date);
    const capacity = await checkDailyCapacity(dates, eventId);

    const changes = computeChanges(
      existing as unknown as Record<string, unknown>,
      updated as unknown as Record<string, unknown>,
      ["status", "advanceAmount", "venue", "eventType"]
    );
    await writeAuditLog({
      entityType: "CateringEvent",
      entityId: eventId,
      action: "UPDATE",
      description: `Updated Catering Event ${updated.eventNumber} (${updated.status})`,
      changes,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ event: updated, capacityWarnings: capacity.warnings });
  } catch (error) {
    console.error("[CateringEvent] PUT error:", error);
    return NextResponse.json({ error: "Failed to update event" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("delete:any", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("catering_events");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const eventId = parseInt(id, 10);
    if (Number.isNaN(eventId)) return NextResponse.json({ error: "Invalid event ID" }, { status: 400 });

    const existing = await prisma.cateringEvent.findUnique({ where: { id: eventId } });
    if (!existing || existing.deletedAt) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    await prisma.cateringEvent.update({
      where: { id: eventId },
      data: { deletedAt: new Date() },
    });

    await writeAuditLog({
      entityType: "CateringEvent",
      entityId: eventId,
      action: "DELETE",
      description: `Deleted (soft) Catering Event ${existing.eventNumber}`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[CateringEvent] DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete event" }, { status: 500 });
  }
}
