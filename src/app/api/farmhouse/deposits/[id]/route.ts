import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";
import { writeAuditLog } from "@/lib/auditLog";
import { computeDepositStatus } from "@/lib/farmhouseAvailability";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_deposits");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const depositId = parseInt(id, 10);
    if (Number.isNaN(depositId)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

    const existing = await prisma.securityDeposit.findUnique({ where: { id: depositId } });
    if (!existing || existing.deletedAt) {
      return NextResponse.json({ error: "Deposit not found" }, { status: 404 });
    }

    const body = await request.json();
    const depositAmount =
      body.depositAmount !== undefined
        ? Math.max(0, Number(body.depositAmount) || 0)
        : existing.depositAmount;
    const deductionAmount =
      body.deductionAmount !== undefined
        ? Math.max(0, Number(body.deductionAmount) || 0)
        : existing.deductionAmount;
    const refundedAmount =
      body.refundedAmount !== undefined
        ? Math.max(0, Number(body.refundedAmount) || 0)
        : existing.refundedAmount;

    if (deductionAmount + refundedAmount > depositAmount + 0.01) {
      return NextResponse.json(
        { error: "Deduction + refunded amount cannot exceed the collected deposit." },
        { status: 400 }
      );
    }

    const status = computeDepositStatus(depositAmount, deductionAmount, refundedAmount);

    const updated = await prisma.securityDeposit.update({
      where: { id: depositId },
      data: {
        depositAmount,
        deductionAmount,
        deductionReason:
          typeof body.deductionReason === "string"
            ? body.deductionReason.trim()
            : existing.deductionReason,
        refundedAmount,
        refundDate: typeof body.refundDate === "string" ? body.refundDate : existing.refundDate,
        refundMethod:
          typeof body.refundMethod === "string" ? body.refundMethod : existing.refundMethod,
        refundRef:
          typeof body.refundRef === "string" ? body.refundRef.trim() : existing.refundRef,
        status,
        notes: typeof body.notes === "string" ? body.notes.trim() : existing.notes,
      },
      include: {
        client: { select: { id: true, name: true, contact: true } },
        property: { select: { id: true, name: true } },
        farmhouseEvent: { select: { id: true, eventNumber: true } },
      },
    });

    await writeAuditLog({
      entityType: "SecurityDeposit",
      entityId: depositId,
      action: "UPDATE",
      description: `Updated deposit #${depositId} (${status}): deducted ₹${deductionAmount}, refunded ₹${refundedAmount}`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ deposit: updated });
  } catch (error) {
    console.error("[SecurityDeposit] PUT error:", error);
    return NextResponse.json({ error: "Failed to update security deposit" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("delete:any", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_deposits");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const depositId = parseInt(id, 10);
    if (Number.isNaN(depositId)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

    const existing = await prisma.securityDeposit.findUnique({ where: { id: depositId } });
    if (!existing || existing.deletedAt) {
      return NextResponse.json({ error: "Deposit not found" }, { status: 404 });
    }

    await prisma.securityDeposit.update({
      where: { id: depositId },
      data: { deletedAt: new Date() },
    });
    await writeAuditLog({
      entityType: "SecurityDeposit",
      entityId: depositId,
      action: "DELETE",
      description: `Deleted (soft) security deposit #${depositId}`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[SecurityDeposit] DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete deposit" }, { status: 500 });
  }
}
