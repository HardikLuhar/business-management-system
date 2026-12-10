import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog, computeChanges } from "@/lib/auditLog";

function computePaymentSummary(finalAmount: number, payments: { amount: number }[]) {
  const paidAmount = Math.round(payments.reduce((sum, p) => sum + p.amount, 0) * 100) / 100;
  const pendingAmount = Math.max(0, Math.round((finalAmount - paidAmount) * 100) / 100);
  const paymentStatus =
    finalAmount <= 0 || pendingAmount <= 0
      ? "Paid"
      : paidAmount > 0
      ? "Partial"
      : "Unpaid";
  return { paidAmount, pendingAmount, paymentStatus };
}

// GET single bill with payments
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const bill = await prisma.bill.findUnique({
      where: { id: parseInt(id) },
      include: {
        items: {
          orderBy: { orderIndex: "asc" },
        },
        payments: {
          where: { deletedAt: null },
          orderBy: { paymentDate: "desc" },
        },
        quotation: {
          select: { id: true, quotationNumber: true },
        },
      },
    });

    if (!bill || bill.deletedAt) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...bill,
      ...computePaymentSummary(bill.finalAmount, bill.payments),
    });
  } catch {
    return NextResponse.json({ error: "Failed to fetch bill" }, { status: 500 });
  }
}

// PUT - update bill
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const billId = parseInt(id);

    const oldBill = await prisma.bill.findUnique({ where: { id: billId } });
    if (!oldBill || oldBill.deletedAt) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    await prisma.billItem.deleteMany({ where: { billId } });

    const bill = await prisma.bill.update({
      where: { id: billId },
      data: {
        billNumber: body.billNumber,
        billDate: body.billDate || "",
        customerName: body.customerName || "",
        customerAddress: body.customerAddress || "",
        quotationId:
          body.quotationId !== undefined
            ? body.quotationId
              ? Number(body.quotationId)
              : null
            : oldBill.quotationId,
        totalAmount: body.totalAmount || 0,
        lessAdvance: body.lessAdvance || 0,
        balanceAmount: body.balanceAmount || 0,
        gstEnabled: body.gstEnabled || false,
        gstPercent: body.gstPercent || 0,
        gstAmount: body.gstAmount || 0,
        finalAmount: body.finalAmount || 0,
        isDirectTotal: Boolean(body.isDirectTotal),
        amountInWords: body.amountInWords || "",
        notes: body.notes || "",
        items: {
          create: (body.items || []).map((item: {
            description: string;
            quantity: number;
            rate: number;
            amount: number;
            orderIndex: number;
          }) => ({
            description: item.description || "",
            quantity: item.quantity || 1,
            rate: item.rate || 0,
            amount: item.amount || 0,
            orderIndex: item.orderIndex || 0,
          })),
        },
      },
      include: {
        items: {
          orderBy: { orderIndex: "asc" },
        },
        payments: {
          where: { deletedAt: null },
          orderBy: { paymentDate: "desc" },
        },
      },
    });

    const changes = computeChanges(
      oldBill as unknown as Record<string, unknown>,
      bill as unknown as Record<string, unknown>,
      ["billNumber", "customerName", "totalAmount", "finalAmount", "lessAdvance", "gstEnabled", "isDirectTotal"]
    );
    await writeAuditLog({
      entityType: "Bill",
      entityId: billId,
      action: "UPDATE",
      description: `Bill ${bill.billNumber} updated for ${bill.customerName}`,
      changes,
    });

    return NextResponse.json({
      ...bill,
      ...computePaymentSummary(bill.finalAmount, bill.payments),
    });
  } catch (error) {
    console.error("Failed to update bill:", error);
    return NextResponse.json({ error: "Failed to update bill" }, { status: 500 });
  }
}

// DELETE bill (soft-delete)
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const billId = parseInt(id);

    const bill = await prisma.bill.findUnique({ where: { id: billId } });
    if (!bill || bill.deletedAt) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    await prisma.bill.update({
      where: { id: billId },
      data: { deletedAt: new Date() },
    });

    await writeAuditLog({
      entityType: "Bill",
      entityId: billId,
      action: "DELETE",
      description: `Bill ${bill.billNumber} deleted (soft) — ${bill.customerName}, ₹${bill.finalAmount}`,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete bill" }, { status: 500 });
  }
}
