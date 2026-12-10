import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog, computeChanges } from "@/lib/auditLog";
import { calculateBillAmounts, computeBillDues, roundCurrency } from "@/lib/billCalculations";
import { numberToWords } from "@/lib/amountInWords";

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
      ...computeBillDues({
        finalAmount: bill.finalAmount,
        lessAdvance: bill.lessAdvance,
        payments: bill.payments,
      }),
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
    const billId = parseInt(id, 10);
    if (Number.isNaN(billId)) {
      return NextResponse.json({ error: "Invalid bill ID" }, { status: 400 });
    }

    const billNumber = typeof body.billNumber === "string" ? body.billNumber.trim() : "";
    if (!billNumber) {
      return NextResponse.json({ error: "Bill number is required." }, { status: 400 });
    }

    const customerName = typeof body.customerName === "string" ? body.customerName.trim() : "";
    if (!customerName) {
      return NextResponse.json({ error: "Customer name is required." }, { status: 400 });
    }

    const oldBill = await prisma.bill.findUnique({
      where: { id: billId },
      include: {
        payments: {
          where: { deletedAt: null },
          select: { amount: true },
        },
      },
    });
    if (!oldBill || oldBill.deletedAt) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    const duplicate = await prisma.bill.findFirst({
      where: { billNumber, id: { not: billId } },
      select: { id: true },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "This bill number already exists. Please use a different number." },
        { status: 409 }
      );
    }

    const isDirectTotal = Boolean(body.isDirectTotal);
    const rawItems = Array.isArray(body.items) ? body.items : [];
    const sanitizedItems = rawItems.map(
      (
        item: {
          description?: string;
          quantity?: number;
          rate?: number;
          amount?: number;
          orderIndex?: number;
        },
        idx: number
      ) => {
        const qty = isDirectTotal ? 1 : Number(item.quantity) || 0;
        const rate = isDirectTotal ? 0 : Number(item.rate) || 0;
        const amount = isDirectTotal ? 0 : roundCurrency(qty * rate);
        return {
          description: typeof item.description === "string" ? item.description : "",
          quantity: qty,
          rate,
          amount,
          orderIndex: item.orderIndex ?? idx,
        };
      }
    );

    const computedTotal = isDirectTotal
      ? Number(body.totalAmount) || 0
      : sanitizedItems.length > 0
      ? sanitizedItems.reduce((sum: number, it: { amount: number }) => sum + it.amount, 0)
      : Number(body.totalAmount) || 0;

    const amounts = calculateBillAmounts({
      totalAmount: computedTotal,
      gstEnabled: Boolean(body.gstEnabled),
      gstPercent: Number(body.gstPercent) || 0,
      lessAdvance: Number(body.lessAdvance) || 0,
    });

    if (amounts.totalAmount < 0) {
      return NextResponse.json({ error: "Total amount cannot be negative." }, { status: 400 });
    }
    if (amounts.lessAdvance < 0) {
      return NextResponse.json({ error: "Advance amount cannot be negative." }, { status: 400 });
    }
    if (amounts.lessAdvance > amounts.finalAmount + 0.001) {
      return NextResponse.json(
        {
          error: `Advance amount (₹${amounts.lessAdvance.toLocaleString(
            "en-IN"
          )}) cannot exceed final amount (₹${amounts.finalAmount.toLocaleString("en-IN")}).`,
        },
        { status: 400 }
      );
    }

    const recordedPayments = roundCurrency(
      oldBill.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
    );
    const coveredAmount = roundCurrency(amounts.lessAdvance + recordedPayments);
    if (amounts.finalAmount < coveredAmount - 0.001) {
      return NextResponse.json(
        {
          error: `Final amount (₹${amounts.finalAmount.toLocaleString(
            "en-IN"
          )}) cannot be less than advance plus recorded payments (₹${coveredAmount.toLocaleString(
            "en-IN"
          )}).`,
        },
        { status: 400 }
      );
    }

    await prisma.billItem.deleteMany({ where: { billId } });

    const bill = await prisma.bill.update({
      where: { id: billId },
      data: {
        billNumber,
        billDate: body.billDate || "",
        customerName,
        customerAddress: body.customerAddress || "",
        quotationId:
          body.quotationId !== undefined
            ? body.quotationId
              ? Number(body.quotationId)
              : null
            : oldBill.quotationId,
        totalAmount: amounts.totalAmount,
        lessAdvance: amounts.lessAdvance,
        balanceAmount: amounts.balanceAmount,
        gstEnabled: amounts.gstEnabled,
        gstPercent: amounts.gstPercent,
        gstAmount: amounts.gstAmount,
        finalAmount: amounts.finalAmount,
        isDirectTotal,
        amountInWords: numberToWords(Math.round(amounts.finalAmount)),
        notes: body.notes || "",
        items: {
          create: sanitizedItems,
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
      ...computeBillDues({
        finalAmount: bill.finalAmount,
        lessAdvance: bill.lessAdvance,
        payments: bill.payments,
      }),
    });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      return NextResponse.json(
        { error: "This bill number already exists. Please use a different number." },
        { status: 409 }
      );
    }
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
