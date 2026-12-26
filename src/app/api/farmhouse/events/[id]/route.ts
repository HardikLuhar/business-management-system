import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";
import { writeAuditLog, computeChanges } from "@/lib/auditLog";
import {
  calculateStayDays,
  checkPropertyAvailability,
  computeFarmhouseTotals,
  parseFacilitiesJson,
  type FacilityChoice,
} from "@/lib/farmhouseAvailability";

const VALID_STATUSES = ["Tentative", "Confirmed", "Checked-in", "Completed", "Cancelled"];

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_events");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const eventId = parseInt(id, 10);
    if (Number.isNaN(eventId)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

    const event = await prisma.farmhouseEvent.findUnique({
      where: { id: eventId },
      include: {
        client: true,
        property: { include: { facilities: { orderBy: { id: "asc" } } } },
        farmhouseQuotation: { select: { id: true, quotationNumber: true } },
        securityDeposits: { where: { deletedAt: null }, orderBy: { id: "desc" } },
        bills: {
          where: { deletedAt: null },
          select: { id: true, billNumber: true, finalAmount: true, lessAdvance: true },
        },
      },
    });
    if (!event || event.deletedAt) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    return NextResponse.json({
      event: {
        ...event,
        facilities: parseFacilitiesJson(event.facilitiesJson),
      },
    });
  } catch (error) {
    console.error("[FarmhouseEvent] GET error:", error);
    return NextResponse.json({ error: "Failed to load event" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_events");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const eventId = parseInt(id, 10);
    if (Number.isNaN(eventId)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

    const existing = await prisma.farmhouseEvent.findUnique({ where: { id: eventId } });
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
        const dup = await prisma.farmhouseEvent.findFirst({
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
    const propertyId =
      body.propertyId !== undefined ? parseInt(String(body.propertyId), 10) : existing.propertyId;
    const checkInDate =
      typeof body.checkInDate === "string" ? body.checkInDate.trim() : existing.checkInDate;
    const checkOutDate =
      typeof body.checkOutDate === "string" ? body.checkOutDate.trim() : existing.checkOutDate;
    const nextStatus =
      body.status && VALID_STATUSES.includes(body.status) ? body.status : existing.status;

    if (!checkInDate || checkOutDate < checkInDate) {
      return NextResponse.json({ error: "Invalid check-in/check-out dates." }, { status: 400 });
    }

    // Re-check overlap when confirming, checking in, or changing dates/property
    const needsCheck =
      nextStatus !== "Cancelled" &&
      (propertyId !== existing.propertyId ||
        checkInDate !== existing.checkInDate ||
        checkOutDate !== existing.checkOutDate ||
        (["Confirmed", "Checked-in"].includes(nextStatus) &&
          !["Confirmed", "Checked-in"].includes(existing.status)));
    if (needsCheck) {
      const avail = await checkPropertyAvailability({
        propertyId,
        checkInDate,
        checkOutDate,
        excludeEventId: eventId,
      });
      if (!avail.available) {
        return NextResponse.json(
          {
            error: `Selected dates overlap with: ${avail.conflicts.map((c) => c.label).join(", ")}`,
            code: "AVAILABILITY_CONFLICT",
            conflicts: avail.conflicts,
          },
          { status: 409 }
        );
      }
    }

    const facilities: FacilityChoice[] = Array.isArray(body.facilities)
      ? body.facilities
          .filter((f: { name?: string }) => typeof f?.name === "string" && f.name.trim())
          .map((f: { name: string; charge?: number }) => ({
            name: f.name.trim(),
            charge: Math.max(0, Number(f.charge) || 0),
          }))
      : parseFacilitiesJson(existing.facilitiesJson);

    const daysCount = calculateStayDays(checkInDate, checkOutDate);
    const pricePerDay =
      body.pricePerDay !== undefined ? Math.max(0, Number(body.pricePerDay) || 0) : existing.pricePerDay;
    const extraCharges =
      body.extraCharges !== undefined ? Math.max(0, Number(body.extraCharges) || 0) : existing.extraCharges;
    const discountAmount =
      body.discountAmount !== undefined ? Math.max(0, Number(body.discountAmount) || 0) : existing.discountAmount;
    const taxPercent =
      body.taxPercent !== undefined ? Math.max(0, Number(body.taxPercent) || 0) : existing.taxPercent;

    const totals = computeFarmhouseTotals({
      daysCount,
      pricePerDay,
      facilities,
      extraCharges,
      discountAmount,
      taxPercent,
    });

    const updated = await prisma.farmhouseEvent.update({
      where: { id: eventId },
      data: {
        eventNumber: nextEventNumber,
        propertyId,
        checkInDate,
        checkInTime: typeof body.checkInTime === "string" ? body.checkInTime : existing.checkInTime,
        checkOutDate,
        checkOutTime: typeof body.checkOutTime === "string" ? body.checkOutTime : existing.checkOutTime,
        guests: body.guests !== undefined ? Math.max(0, parseInt(String(body.guests), 10) || 0) : existing.guests,
        actualGuests:
          body.actualGuests !== undefined
            ? body.actualGuests === null || body.actualGuests === ""
              ? null
              : Math.max(0, parseInt(String(body.actualGuests), 10) || 0)
            : existing.actualGuests,
        actualCheckInTime:
          typeof body.actualCheckInTime === "string"
            ? body.actualCheckInTime
            : existing.actualCheckInTime,
        actualCheckOutTime:
          typeof body.actualCheckOutTime === "string"
            ? body.actualCheckOutTime
            : existing.actualCheckOutTime,
        daysCount: totals.daysCount,
        pricePerDay: totals.pricePerDay,
        rentAmount: totals.rentAmount,
        facilitiesJson: JSON.stringify(facilities),
        facilitiesAmount: totals.facilitiesAmount,
        extraCharges: totals.extraCharges,
        extraChargesNote:
          typeof body.extraChargesNote === "string"
            ? body.extraChargesNote
            : existing.extraChargesNote,
        damageDeduction:
          body.damageDeduction !== undefined
            ? Math.max(0, Number(body.damageDeduction) || 0)
            : existing.damageDeduction,
        discountAmount: totals.discountAmount,
        taxPercent: totals.taxPercent,
        taxAmount: totals.taxAmount,
        totalAmount: totals.totalAmount,
        advanceAmount:
          body.advanceAmount !== undefined
            ? Math.max(0, Number(body.advanceAmount) || 0)
            : existing.advanceAmount,
        advanceDate: typeof body.advanceDate === "string" ? body.advanceDate : existing.advanceDate,
        advanceMethod:
          typeof body.advanceMethod === "string" ? body.advanceMethod : existing.advanceMethod,
        advanceRef: typeof body.advanceRef === "string" ? body.advanceRef : existing.advanceRef,
        status: nextStatus,
        terms: typeof body.terms === "string" ? body.terms : existing.terms,
        notes: typeof body.notes === "string" ? body.notes : existing.notes,
      },
      include: {
        client: true,
        property: true,
        securityDeposits: { where: { deletedAt: null }, orderBy: { id: "desc" } },
        bills: {
          where: { deletedAt: null },
          select: { id: true, billNumber: true, finalAmount: true, lessAdvance: true },
        },
      },
    });

    const changes = computeChanges(
      existing as unknown as Record<string, unknown>,
      updated as unknown as Record<string, unknown>,
      ["status", "actualGuests", "extraCharges", "damageDeduction", "advanceAmount", "totalAmount"]
    );
    await writeAuditLog({
      entityType: "FarmhouseEvent",
      entityId: eventId,
      action: "UPDATE",
      description: `Updated Farmhouse Event ${updated.eventNumber} (${updated.status})`,
      changes,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ event: { ...updated, facilities } });
  } catch (error) {
    console.error("[FarmhouseEvent] PUT error:", error);
    return NextResponse.json({ error: "Failed to update event" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("delete:any", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_events");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const eventId = parseInt(id, 10);
    if (Number.isNaN(eventId)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

    const existing = await prisma.farmhouseEvent.findUnique({ where: { id: eventId } });
    if (!existing || existing.deletedAt) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    await prisma.farmhouseEvent.update({
      where: { id: eventId },
      data: { deletedAt: new Date() },
    });
    await writeAuditLog({
      entityType: "FarmhouseEvent",
      entityId: eventId,
      action: "DELETE",
      description: `Deleted (soft) Farmhouse Event ${existing.eventNumber}`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[FarmhouseEvent] DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete event" }, { status: 500 });
  }
}
