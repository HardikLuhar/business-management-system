import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";
import { resolveClient } from "@/lib/clientMatching";
import { writeAuditLog } from "@/lib/auditLog";
import { resolveOptionalDocNumber } from "@/lib/optionalNumber";
import {
  calculateStayDays,
  checkPropertyAvailability,
  computeFarmhouseTotals,
  parseFacilitiesJson,
  type FacilityChoice,
} from "@/lib/farmhouseAvailability";

const VALID_STATUSES = ["Tentative", "Confirmed", "Checked-in", "Completed", "Cancelled"];

export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_events");
  if (!mod.ok) return mod.response;

  try {
    const status = request.nextUrl.searchParams.get("status") || "";
    const search = (request.nextUrl.searchParams.get("search") || "").trim();

    const where: Record<string, unknown> = { deletedAt: null };
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { eventNumber: { contains: search } },
        { client: { name: { contains: search } } },
        { client: { contact: { contains: search } } },
        { property: { name: { contains: search } } },
      ];
    }

    const events = await prisma.farmhouseEvent.findMany({
      where,
      include: {
        client: { select: { id: true, name: true, contact: true, address: true } },
        property: { select: { id: true, name: true } },
        farmhouseQuotation: { select: { id: true, quotationNumber: true } },
        securityDeposits: { where: { deletedAt: null }, orderBy: { id: "desc" } },
        bills: {
          where: { deletedAt: null },
          select: { id: true, billNumber: true, finalAmount: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      events: events.map((ev) => ({
        ...ev,
        facilities: parseFacilitiesJson(ev.facilitiesJson),
      })),
    });
  } catch (error) {
    console.error("[FarmhouseEvents] GET error:", error);
    return NextResponse.json({ error: "Failed to fetch farmhouse events" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_events");
  if (!mod.ok) return mod.response;

  try {
    const body = await request.json();

    let clientId: number;
    let propertyId: number;
    let farmhouseQuotationId: number | null = null;
    let checkInDate: string;
    let checkInTime: string;
    let checkOutDate: string;
    let checkOutTime: string;
    let guests: number;
    let pricePerDay: number;
    let facilities: FacilityChoice[];
    let discountAmount: number;
    let taxPercent: number;
    let terms: string;
    let notes: string;

    if (body.fromQuotationId) {
      const q = await prisma.farmhouseQuotation.findUnique({
        where: { id: parseInt(String(body.fromQuotationId), 10) },
      });
      if (!q || q.deletedAt) {
        return NextResponse.json({ error: "Farmhouse quotation not found." }, { status: 404 });
      }
      if (q.status === "Rejected") {
        return NextResponse.json({ error: "Cannot create an event from a rejected quotation." }, { status: 400 });
      }
      const existingEv = await prisma.farmhouseEvent.findFirst({
        where: { farmhouseQuotationId: q.id, deletedAt: null },
      });
      if (existingEv) {
        return NextResponse.json({ event: existingEv, alreadyExists: true }, { status: 200 });
      }
      clientId = q.clientId;
      propertyId = q.propertyId;
      farmhouseQuotationId = q.id;
      checkInDate = q.checkInDate;
      checkInTime = q.checkInTime;
      checkOutDate = q.checkOutDate;
      checkOutTime = q.checkOutTime;
      guests = q.guests;
      pricePerDay = q.pricePerDay;
      facilities = parseFacilitiesJson(q.facilitiesJson);
      discountAmount = q.discountAmount;
      taxPercent = q.taxPercent;
      terms = q.terms;
      notes = q.notes;
    } else {
      propertyId = parseInt(String(body.propertyId), 10);
      checkInDate = typeof body.checkInDate === "string" ? body.checkInDate.trim() : "";
      checkOutDate = typeof body.checkOutDate === "string" ? body.checkOutDate.trim() || checkInDate : checkInDate;
      if (Number.isNaN(propertyId)) {
        return NextResponse.json({ error: "Please select a property." }, { status: 400 });
      }
      if (!checkInDate || checkOutDate < checkInDate) {
        return NextResponse.json({ error: "Invalid check-in/check-out dates." }, { status: 400 });
      }
      const prop = await prisma.farmhouseProperty.findUnique({ where: { id: propertyId } });
      if (!prop || prop.deletedAt) {
        return NextResponse.json({ error: "Property not found." }, { status: 404 });
      }

      const clientResult = await resolveClient({
        clientId: body.clientId ? Number(body.clientId) : null,
        name: body.clientName || "",
        contact: body.clientContact || "",
        address: body.clientAddress || "",
        resolution: body.clientResolution || null,
        contextLabel: "Farmhouse Event",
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

      clientId = clientResult.clientId;
      farmhouseQuotationId = body.farmhouseQuotationId ? Number(body.farmhouseQuotationId) : null;
      checkInTime = typeof body.checkInTime === "string" && body.checkInTime ? body.checkInTime : "12:00";
      checkOutTime = typeof body.checkOutTime === "string" && body.checkOutTime ? body.checkOutTime : "10:00";
      guests = Math.max(0, parseInt(String(body.guests ?? 0), 10) || 0);
      pricePerDay =
        body.pricePerDay !== undefined ? Math.max(0, Number(body.pricePerDay) || 0) : prop.pricePerDay;
      facilities = Array.isArray(body.facilities)
        ? body.facilities
            .filter((f: { name?: string }) => typeof f?.name === "string" && f.name.trim())
            .map((f: { name: string; charge?: number }) => ({
              name: f.name.trim(),
              charge: Math.max(0, Number(f.charge) || 0),
            }))
        : [];
      discountAmount = Number(body.discountAmount) || 0;
      taxPercent = Number(body.taxPercent) || 0;
      terms = typeof body.terms === "string" ? body.terms : "";
      notes = typeof body.notes === "string" ? body.notes : "";
    }

    const status = VALID_STATUSES.includes(body.status) ? body.status : "Tentative";

    // Strictly enforce availability overlap check when booking is not Cancelled
    if (status !== "Cancelled") {
      const avail = await checkPropertyAvailability({ propertyId, checkInDate, checkOutDate });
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

    const daysCount = calculateStayDays(checkInDate, checkOutDate);
    const totals = computeFarmhouseTotals({
      daysCount,
      pricePerDay,
      facilities,
      extraCharges: Number(body.extraCharges) || 0,
      discountAmount,
      taxPercent,
    });

    const eventNumber = resolveOptionalDocNumber(body.eventNumber, "DRAFT-FHE");
    const dupEv = await prisma.farmhouseEvent.findUnique({
      where: { eventNumber },
      select: { id: true },
    });
    if (dupEv) {
      return NextResponse.json(
        { error: "This event number already exists. Please use a different number." },
        { status: 409 }
      );
    }
    const advanceAmount = Math.max(0, Number(body.advanceAmount) || 0);
    const depositAmount = Math.max(0, Number(body.securityDepositAmount) || 0);

    const event = await prisma.farmhouseEvent.create({
      data: {
        businessId: 2,
        eventNumber,
        farmhouseQuotationId,
        clientId,
        propertyId,
        checkInDate,
        checkInTime,
        checkOutDate,
        checkOutTime,
        guests,
        daysCount: totals.daysCount,
        pricePerDay: totals.pricePerDay,
        rentAmount: totals.rentAmount,
        facilitiesJson: JSON.stringify(facilities),
        facilitiesAmount: totals.facilitiesAmount,
        extraCharges: totals.extraCharges,
        extraChargesNote: typeof body.extraChargesNote === "string" ? body.extraChargesNote : "",
        damageDeduction: Math.max(0, Number(body.damageDeduction) || 0),
        discountAmount: totals.discountAmount,
        taxPercent: totals.taxPercent,
        taxAmount: totals.taxAmount,
        totalAmount: totals.totalAmount,
        advanceAmount,
        advanceDate: body.advanceDate || (advanceAmount > 0 ? new Date().toISOString().slice(0, 10) : ""),
        advanceMethod: body.advanceMethod || "Cash",
        advanceRef: body.advanceRef || "",
        status,
        terms,
        notes,
        ...(depositAmount > 0
          ? {
              securityDeposits: {
                create: {
                  businessId: 2,
                  propertyId,
                  clientId,
                  depositAmount,
                  receivedDate:
                    body.securityDepositDate || new Date().toISOString().slice(0, 10),
                  paymentMethod: body.securityDepositMethod || "Cash",
                  referenceNumber: body.securityDepositRef || "",
                  status: "Held",
                  notes: "Collected on booking confirmation (refundable — separate from income)",
                },
              },
            }
          : {}),
      },
      include: {
        client: true,
        property: true,
        securityDeposits: true,
      },
    });

    await writeAuditLog({
      entityType: "FarmhouseEvent",
      entityId: event.id,
      action: "CREATE",
      description: `Created Farmhouse Event ${event.eventNumber} (${event.status}) for ${event.property.name}`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    if (depositAmount > 0 && event.securityDeposits[0]) {
      await writeAuditLog({
        entityType: "SecurityDeposit",
        entityId: event.securityDeposits[0].id,
        action: "CREATE",
        description: `Recorded refundable security deposit ₹${depositAmount} for ${event.eventNumber}`,
        userId: perm.session.uid,
        username: perm.session.sub,
      });
    }

    return NextResponse.json({ event: { ...event, facilities } }, { status: 201 });
  } catch (error) {
    console.error("[FarmhouseEvents] POST error:", error);
    return NextResponse.json({ error: "Failed to create farmhouse event" }, { status: 500 });
  }
}
