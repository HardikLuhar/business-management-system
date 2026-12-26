import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auditLog";
import { computeBillDues, roundCurrency } from "@/lib/billCalculations";
import { requirePermission } from "@/lib/rbac";

const ALLOWED_METHODS = ["Cash", "UPI", "Bank", "Cheque"];

// POST - record a part payment on a bill (Admin/NormalUser)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const billId = parseInt(id, 10);
    if (Number.isNaN(billId)) {
      return NextResponse.json({ error: "Invalid bill ID" }, { status: 400 });
    }
    const body = await request.json();

    const bill = await prisma.bill.findUnique({
      where: { id: billId },
      include: {
        payments: {
          where: { deletedAt: null },
          select: { amount: true },
        },
      },
    });
    if (!bill || bill.deletedAt) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    if (body.businessId !== undefined && Number(body.businessId) !== bill.businessId) {
      return NextResponse.json(
        { error: "A payment must belong to the same business as its linked bill." },
        { status: 400 }
      );
    }

    const amount = roundCurrency(Number(body.amount));
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "Payment amount must be greater than zero" },
        { status: 400 }
      );
    }

    const dues = computeBillDues({
      finalAmount: bill.finalAmount,
      lessAdvance: bill.lessAdvance,
      payments: bill.payments,
    });

    if (amount > dues.pendingAmount) {
      return NextResponse.json(
        {
          error: `Payment amount (₹${amount.toLocaleString(
            "en-IN"
          )}) exceeds pending due (₹${dues.pendingAmount.toLocaleString("en-IN")}).`,
        },
        { status: 400 }
      );
    }

    const paymentMethod = ALLOWED_METHODS.includes(body.paymentMethod)
      ? body.paymentMethod
      : "Cash";
    const paymentDate =
      typeof body.paymentDate === "string" && body.paymentDate
        ? body.paymentDate
        : new Date().toISOString().slice(0, 10);

    const payment = await prisma.billPayment.create({
      data: {
        billId,
        paymentDate,
        amount,
        paymentMethod,
        referenceNumber: typeof body.referenceNumber === "string" ? body.referenceNumber.trim() : "",
        notes: typeof body.notes === "string" ? body.notes.trim() : "",
      },
    });

    await writeAuditLog({
      entityType: "BillPayment",
      entityId: payment.id,
      action: "CREATE",
      description: `Recorded payment of ₹${amount} (${paymentMethod}) for Bill ${bill.billNumber}`,
    });

    return NextResponse.json(payment, { status: 201 });
  } catch (error) {
    console.error("Failed to record payment:", error);
    return NextResponse.json({ error: "Failed to record payment" }, { status: 500 });
  }
}
