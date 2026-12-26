import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";
import { writeAuditLog } from "@/lib/auditLog";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_availability");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const blockId = parseInt(id, 10);
    if (Number.isNaN(blockId)) {
      return NextResponse.json({ error: "Invalid blocked date ID" }, { status: 400 });
    }

    const existing = await prisma.propertyBlockedDate.findUnique({
      where: { id: blockId },
      include: { property: { select: { name: true } } },
    });
    if (!existing || existing.deletedAt) {
      return NextResponse.json({ error: "Blocked date not found" }, { status: 404 });
    }

    const body = await request.json();
    const startDate =
      typeof body.startDate === "string" ? body.startDate.trim() : existing.startDate;
    const endDate =
      typeof body.endDate === "string" ? body.endDate.trim() : existing.endDate;
    if (!ISO_DATE_RE.test(startDate) || !ISO_DATE_RE.test(endDate) || endDate < startDate) {
      return NextResponse.json({ error: "Invalid date range." }, { status: 400 });
    }

    const updated = await prisma.propertyBlockedDate.update({
      where: { id: blockId },
      data: {
        startDate,
        endDate,
        reason:
          typeof body.reason === "string" && body.reason.trim()
            ? body.reason.trim()
            : existing.reason,
        notes: typeof body.notes === "string" ? body.notes.trim() : existing.notes,
      },
      include: { property: { select: { id: true, name: true, isActive: true } } },
    });

    await writeAuditLog({
      entityType: "PropertyBlockedDate",
      entityId: blockId,
      action: "UPDATE",
      description: `Updated blocked dates for "${existing.property.name}" (${startDate} to ${endDate}, ${updated.reason})`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ blockedDate: updated });
  } catch (error) {
    console.error("[BlockedDate] PUT error:", error);
    return NextResponse.json({ error: "Failed to update blocked dates" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("delete:any", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_availability");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const blockId = parseInt(id, 10);
    if (Number.isNaN(blockId)) {
      return NextResponse.json({ error: "Invalid blocked date ID" }, { status: 400 });
    }

    const existing = await prisma.propertyBlockedDate.findUnique({
      where: { id: blockId },
      include: { property: { select: { name: true } } },
    });
    if (!existing || existing.deletedAt) {
      return NextResponse.json({ error: "Blocked date not found" }, { status: 404 });
    }

    await prisma.propertyBlockedDate.update({
      where: { id: blockId },
      data: { deletedAt: new Date() },
    });

    await writeAuditLog({
      entityType: "PropertyBlockedDate",
      entityId: blockId,
      action: "DELETE",
      description: `Removed blocked dates for "${existing.property.name}" (${existing.startDate} to ${existing.endDate})`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[BlockedDate] DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete blocked dates" }, { status: 500 });
  }
}
