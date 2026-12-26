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

const VALID_STATUSES = ["Draft", "Sent", "Accepted", "Rejected"];

export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_quotations");
  if (!mod.ok) return mod.response;

  try {
    const status = request.nextUrl.searchParams.get("status") || "";
    const search = (request.nextUrl.searchParams.get("search") || "").trim();

    const where: Record<string, unknown> = { deletedAt: null };
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { quotationNumber: { contains: search } },
        { client: { name: { contains: search } } },
        { client: { contact: { contains: search } } },
        { property: { name: { contains: search } } },
      ];
    }

    const quotations = await prisma.farmhouseQuotation.findMany({
      where,
      include: {
        client: { select: { id: true, name: true, contact: true, address: true } },
        property: { select: { id: true, name: true, address: true } },
        events: {
          where: { deletedAt: null },
          select: { id: true, eventNumber: true, status: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      quotations: quotations.map((q) => ({
        ...q,
        facilities: parseFacilitiesJson(q.facilitiesJson),
      })),
    });
  } catch (error) {
    console.error("[FarmhouseQuotations] GET error:", error);
    return NextResponse.json({ error: "Failed to fetch farmhouse quotations" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_quotations");
  if (!mod.ok) return mod.response;

  try {
    const body = await request.json();
    const propertyId = parseInt(String(body.propertyId), 10);
    const checkInDate = typeof body.checkInDate === "string" ? body.checkInDate.trim() : "";
    const checkOutDate = typeof body.checkOutDate === "string" ? body.checkOutDate.trim() || checkInDate : checkInDate;

    if (Number.isNaN(propertyId)) {
      return NextResponse.json({ error: "Please select a property." }, { status: 400 });
    }
    if (!checkInDate || checkOutDate < checkInDate) {
      return NextResponse.json({ error: "Please provide valid check-in and check-out dates." }, { status: 400 });
    }

    const property = await prisma.farmhouseProperty.findUnique({ where: { id: propertyId } });
    if (!property || property.deletedAt) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    const status = VALID_STATUSES.includes(body.status) ? body.status : "Draft";
    if (status !== "Rejected") {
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

    const clientResult = await resolveClient({
      clientId: body.clientId ? Number(body.clientId) : null,
      name: body.clientName || "",
      contact: body.clientContact || "",
      address: body.clientAddress || "",
      resolution: body.clientResolution || null,
      contextLabel: "Farmhouse Quotation",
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

    const facilities: FacilityChoice[] = Array.isArray(body.facilities)
      ? body.facilities
          .filter((f: { name?: string }) => typeof f?.name === "string" && f.name.trim())
          .map((f: { name: string; charge?: number }) => ({
            name: f.name.trim(),
            charge: Math.max(0, Number(f.charge) || 0),
          }))
      : [];

    const daysCount = calculateStayDays(checkInDate, checkOutDate);
    const pricePerDay =
      body.pricePerDay !== undefined ? Math.max(0, Number(body.pricePerDay) || 0) : property.pricePerDay;

    const totals = computeFarmhouseTotals({
      daysCount,
      pricePerDay,
      facilities,
      discountAmount: Number(body.discountAmount) || 0,
      taxPercent: Number(body.taxPercent) || 0,
    });

    const quotationNumber = resolveOptionalDocNumber(body.quotationNumber, "DRAFT-FHQ");
    const dupQ = await prisma.farmhouseQuotation.findUnique({
      where: { quotationNumber },
      select: { id: true },
    });
    if (dupQ) {
      return NextResponse.json(
        { error: "This quotation number already exists. Please use a different number." },
        { status: 409 }
      );
    }
    const quotation = await prisma.farmhouseQuotation.create({
      data: {
        businessId: 2,
        quotationNumber,
        clientId: clientResult.clientId,
        propertyId,
        checkInDate,
        checkInTime: typeof body.checkInTime === "string" && body.checkInTime ? body.checkInTime : "12:00",
        checkOutDate,
        checkOutTime: typeof body.checkOutTime === "string" && body.checkOutTime ? body.checkOutTime : "10:00",
        guests: Math.max(0, parseInt(String(body.guests ?? 0), 10) || 0),
        daysCount: totals.daysCount,
        pricePerDay: totals.pricePerDay,
        rentAmount: totals.rentAmount,
        facilitiesJson: JSON.stringify(facilities),
        facilitiesAmount: totals.facilitiesAmount,
        discountAmount: totals.discountAmount,
        taxPercent: totals.taxPercent,
        taxAmount: totals.taxAmount,
        totalAmount: totals.totalAmount,
        terms: typeof body.terms === "string" ? body.terms : "",
        notes: typeof body.notes === "string" ? body.notes : "",
        status,
      },
      include: { client: true, property: true },
    });

    await writeAuditLog({
      entityType: "FarmhouseQuotation",
      entityId: quotation.id,
      action: "CREATE",
      description: `Created Farmhouse Quotation ${quotation.quotationNumber} for "${property.name}" (${checkInDate} → ${checkOutDate})`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json(
      { quotation: { ...quotation, facilities } },
      { status: 201 }
    );
  } catch (error) {
    console.error("[FarmhouseQuotations] POST error:", error);
    return NextResponse.json({ error: "Failed to create farmhouse quotation" }, { status: 500 });
  }
}
