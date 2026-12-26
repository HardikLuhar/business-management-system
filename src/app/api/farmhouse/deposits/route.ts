import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";
import { writeAuditLog } from "@/lib/auditLog";
import { computeDepositStatus } from "@/lib/farmhouseAvailability";

// GET - list refundable security deposits (kept strictly separate from rent/income)
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_deposits");
  if (!mod.ok) return mod.response;

  try {
    const status = request.nextUrl.searchParams.get("status") || "";
    const where: Record<string, unknown> = { deletedAt: null };
    if (status) where.status = status;

    const deposits = await prisma.securityDeposit.findMany({
      where,
      include: {
        client: { select: { id: true, name: true, contact: true } },
        property: { select: { id: true, name: true } },
        farmhouseEvent: {
          select: { id: true, eventNumber: true, checkInDate: true, checkOutDate: true, status: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const summary = deposits.reduce(
      (acc, d) => {
        acc.totalCollected += d.depositAmount || 0;
        acc.totalDeducted += d.deductionAmount || 0;
        acc.totalRefunded += d.refundedAmount || 0;
        acc.currentlyHeld += Math.max(0, (d.depositAmount || 0) - (d.deductionAmount || 0) - (d.refundedAmount || 0));
        return acc;
      },
      { totalCollected: 0, totalDeducted: 0, totalRefunded: 0, currentlyHeld: 0 }
    );

    return NextResponse.json({ deposits, summary });
  } catch (error) {
    console.error("[SecurityDeposits] GET error:", error);
    return NextResponse.json({ error: "Failed to fetch security deposits" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_deposits");
  if (!mod.ok) return mod.response;

  try {
    const body = await request.json();
    const eventId = parseInt(String(body.farmhouseEventId), 10);
    const depositAmount = Math.max(0, Number(body.depositAmount) || 0);
    if (Number.isNaN(eventId) || depositAmount <= 0) {
      return NextResponse.json({ error: "Valid event and positive deposit amount required." }, { status: 400 });
    }

    const event = await prisma.farmhouseEvent.findUnique({ where: { id: eventId } });
    if (!event || event.deletedAt) {
      return NextResponse.json({ error: "Farmhouse event not found." }, { status: 404 });
    }

    const deductionAmount = Math.max(0, Number(body.deductionAmount) || 0);
    const refundedAmount = Math.max(0, Number(body.refundedAmount) || 0);
    const status = computeDepositStatus(depositAmount, deductionAmount, refundedAmount);

    const deposit = await prisma.securityDeposit.create({
      data: {
        businessId: 2,
        farmhouseEventId: event.id,
        propertyId: event.propertyId,
        clientId: event.clientId,
        depositAmount,
        receivedDate: body.receivedDate || new Date().toISOString().slice(0, 10),
        paymentMethod: body.paymentMethod || "Cash",
        referenceNumber: typeof body.referenceNumber === "string" ? body.referenceNumber.trim() : "",
        deductionAmount,
        deductionReason: typeof body.deductionReason === "string" ? body.deductionReason.trim() : "",
        refundedAmount,
        refundDate: typeof body.refundDate === "string" ? body.refundDate : "",
        refundMethod: typeof body.refundMethod === "string" ? body.refundMethod : "",
        refundRef: typeof body.refundRef === "string" ? body.refundRef.trim() : "",
        status,
        notes: typeof body.notes === "string" ? body.notes.trim() : "",
      },
      include: {
        client: { select: { id: true, name: true, contact: true } },
        property: { select: { id: true, name: true } },
        farmhouseEvent: { select: { id: true, eventNumber: true } },
      },
    });

    await writeAuditLog({
      entityType: "SecurityDeposit",
      entityId: deposit.id,
      action: "CREATE",
      description: `Recorded refundable security deposit ₹${depositAmount} for ${event.eventNumber}`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ deposit }, { status: 201 });
  } catch (error) {
    console.error("[SecurityDeposits] POST error:", error);
    return NextResponse.json({ error: "Failed to record security deposit" }, { status: 500 });
  }
}
