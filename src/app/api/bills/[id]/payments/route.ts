import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auditLog";

const ALLOWED_METHODS = ["Cash", "UPI", "Bank", "Cheque"];

// POST - record a part payment on a bill
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const billId = parseInt(id, 10);
    const body = await request.json();

    const bill = await prisma.bill.findUnique({ where: { id: billId } });
    if (!bill || bill.deletedAt) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    const amount = Number(body.amount);
    if (!amount || amount <= 0) {
      return NextResponse.json(
        { error: "Payment amount must be greater than zero" },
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
