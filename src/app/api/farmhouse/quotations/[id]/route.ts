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

const VALID_STATUSES = ["Draft", "Sent", "Accepted", "Rejected"];

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_quotations");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const qId = parseInt(id, 10);
    if (Number.isNaN(qId)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

    const quotation = await prisma.farmhouseQuotation.findUnique({
      where: { id: qId },
      include: {
        client: true,
        property: { include: { facilities: { orderBy: { id: "asc" } } } },
        events: {
          where: { deletedAt: null },
          select: { id: true, eventNumber: true, status: true },
        },
      },
    });
    if (!quotation || quotation.deletedAt) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    return NextResponse.json({
      quotation: {
        ...quotation,
        facilities: parseFacilitiesJson(quotation.facilitiesJson),
      },
    });
  } catch (error) {
    console.error("[FarmhouseQuotation] GET error:", error);
    return NextResponse.json({ error: "Failed to load quotation" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_quotations");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const qId = parseInt(id, 10);
    if (Number.isNaN(qId)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

    const existing = await prisma.farmhouseQuotation.findUnique({ where: { id: qId } });
    if (!existing || existing.deletedAt) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    const body = await request.json();
    let nextQuotationNumber = existing.quotationNumber;
    if (body.quotationNumber !== undefined) {
      const trimmed = typeof body.quotationNumber === "string" ? body.quotationNumber.trim() : "";
      if (!trimmed) {
        return NextResponse.json({ error: "Quotation number cannot be empty." }, { status: 400 });
      }
      if (trimmed !== existing.quotationNumber) {
        const dup = await prisma.farmhouseQuotation.findFirst({
          where: { quotationNumber: trimmed, id: { not: qId } },
          select: { id: true },
        });
        if (dup) {
          return NextResponse.json(
            { error: "This quotation number already exists. Please use a different number." },
            { status: 409 }
          );
        }
        nextQuotationNumber = trimmed;
      }
    }
    const propertyId =
      body.propertyId !== undefined ? parseInt(String(body.propertyId), 10) : existing.propertyId;
    const checkInDate =
      typeof body.checkInDate === "string" ? body.checkInDate.trim() : existing.checkInDate;
    const checkOutDate =
      typeof body.checkOutDate === "string" ? body.checkOutDate.trim() : existing.checkOutDate;
    const status =
      body.status && VALID_STATUSES.includes(body.status) ? body.status : existing.status;

    if (!checkInDate || checkOutDate < checkInDate) {
      return NextResponse.json({ error: "Invalid check-in/check-out dates." }, { status: 400 });
    }

    if (
      status !== "Rejected" &&
      (propertyId !== existing.propertyId ||
        checkInDate !== existing.checkInDate ||
        checkOutDate !== existing.checkOutDate ||
        body.checkAvailability)
    ) {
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

    const totals = computeFarmhouseTotals({
      daysCount,
      pricePerDay,
      facilities,
      discountAmount:
        body.discountAmount !== undefined ? Number(body.discountAmount) || 0 : existing.discountAmount,
      taxPercent: body.taxPercent !== undefined ? Number(body.taxPercent) || 0 : existing.taxPercent,
    });

    const updated = await prisma.farmhouseQuotation.update({
      where: { id: qId },
      data: {
        quotationNumber: nextQuotationNumber,
        propertyId,
        checkInDate,
        checkInTime: typeof body.checkInTime === "string" ? body.checkInTime : existing.checkInTime,
        checkOutDate,
        checkOutTime: typeof body.checkOutTime === "string" ? body.checkOutTime : existing.checkOutTime,
        guests: body.guests !== undefined ? Math.max(0, parseInt(String(body.guests), 10) || 0) : existing.guests,
        daysCount: totals.daysCount,
        pricePerDay: totals.pricePerDay,
        rentAmount: totals.rentAmount,
        facilitiesJson: JSON.stringify(facilities),
        facilitiesAmount: totals.facilitiesAmount,
        discountAmount: totals.discountAmount,
        taxPercent: totals.taxPercent,
        taxAmount: totals.taxAmount,
        totalAmount: totals.totalAmount,
        terms: typeof body.terms === "string" ? body.terms : existing.terms,
        notes: typeof body.notes === "string" ? body.notes : existing.notes,
        status,
      },
      include: { client: true, property: true },
    });

    const changes = computeChanges(
      existing as unknown as Record<string, unknown>,
      updated as unknown as Record<string, unknown>,
      ["status", "checkInDate", "checkOutDate", "guests", "totalAmount"]
    );
    await writeAuditLog({
      entityType: "FarmhouseQuotation",
      entityId: qId,
      action: "UPDATE",
      description: `Updated Farmhouse Quotation ${updated.quotationNumber} (${updated.status})`,
      changes,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ quotation: { ...updated, facilities } });
  } catch (error) {
    console.error("[FarmhouseQuotation] PUT error:", error);
    return NextResponse.json({ error: "Failed to update quotation" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("delete:any", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_quotations");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const qId = parseInt(id, 10);
    if (Number.isNaN(qId)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

    const existing = await prisma.farmhouseQuotation.findUnique({ where: { id: qId } });
    if (!existing || existing.deletedAt) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    await prisma.farmhouseQuotation.update({
      where: { id: qId },
      data: { deletedAt: new Date() },
    });
    await writeAuditLog({
      entityType: "FarmhouseQuotation",
      entityId: qId,
      action: "DELETE",
      description: `Deleted (soft) Farmhouse Quotation ${existing.quotationNumber}`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[FarmhouseQuotation] DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete quotation" }, { status: 500 });
  }
}
