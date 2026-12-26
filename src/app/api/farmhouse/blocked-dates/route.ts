import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { getAppConfig, requireModule } from "@/lib/modules";
import { writeAuditLog } from "@/lib/auditLog";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// GET - list non-deleted blocked dates (optionally filter by propertyId, from, to)
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;

  const cfg = await getAppConfig();
  const allowed =
    cfg.enabledModules.includes("farmhouse_availability") ||
    cfg.enabledModules.includes("farmhouse_properties") ||
    cfg.enabledModules.includes("farmhouse_quotations") ||
    cfg.enabledModules.includes("farmhouse_events") ||
    cfg.enabledModules.includes("calendar");
  if (!allowed) {
    return NextResponse.json(
      { error: "Farmhouse availability module is disabled.", code: "MODULE_DISABLED" },
      { status: 403 }
    );
  }

  try {
    const propertyIdParam = request.nextUrl.searchParams.get("propertyId");
    const from = request.nextUrl.searchParams.get("from");
    const to = request.nextUrl.searchParams.get("to");

    const where: Record<string, unknown> = {
      deletedAt: null,
      property: { deletedAt: null },
    };
    if (propertyIdParam) {
      const pid = parseInt(propertyIdParam, 10);
      if (!Number.isNaN(pid)) where.propertyId = pid;
    }
    if (from && ISO_DATE_RE.test(from)) {
      where.endDate = { gte: from };
    }
    if (to && ISO_DATE_RE.test(to)) {
      where.startDate = { lte: to };
    }

    const blockedDates = await prisma.propertyBlockedDate.findMany({
      where,
      include: {
        property: { select: { id: true, name: true, isActive: true } },
      },
      orderBy: [{ startDate: "asc" }, { id: "asc" }],
    });

    return NextResponse.json({ blockedDates });
  } catch (error) {
    console.error("[BlockedDates] GET error:", error);
    return NextResponse.json({ error: "Failed to fetch blocked dates" }, { status: 500 });
  }
}

// POST - block a date range for a property
export async function POST(request: NextRequest) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_availability");
  if (!mod.ok) return mod.response;

  try {
    const body = await request.json();
    const propertyId = parseInt(String(body.propertyId), 10);
    const startDate = typeof body.startDate === "string" ? body.startDate.trim() : "";
    const endDate = typeof body.endDate === "string" ? body.endDate.trim() || startDate : startDate;
    const reason = typeof body.reason === "string" && body.reason.trim() ? body.reason.trim() : "Maintenance";
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";

    if (Number.isNaN(propertyId)) {
      return NextResponse.json({ error: "Please select a property." }, { status: 400 });
    }
    if (!ISO_DATE_RE.test(startDate) || !ISO_DATE_RE.test(endDate)) {
      return NextResponse.json({ error: "Dates must be in YYYY-MM-DD format." }, { status: 400 });
    }
    if (endDate < startDate) {
      return NextResponse.json({ error: "End date cannot be before start date." }, { status: 400 });
    }

    const property = await prisma.farmhouseProperty.findUnique({ where: { id: propertyId } });
    if (!property || property.deletedAt) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    const blockedDate = await prisma.propertyBlockedDate.create({
      data: {
        propertyId,
        startDate,
        endDate,
        reason,
        notes,
      },
      include: {
        property: { select: { id: true, name: true, isActive: true } },
      },
    });

    await writeAuditLog({
      entityType: "PropertyBlockedDate",
      entityId: blockedDate.id,
      action: "CREATE",
      description: `Blocked "${property.name}" from ${startDate} to ${endDate} (${reason})`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ blockedDate }, { status: 201 });
  } catch (error) {
    console.error("[BlockedDates] POST error:", error);
    return NextResponse.json({ error: "Failed to block dates" }, { status: 500 });
  }
}
