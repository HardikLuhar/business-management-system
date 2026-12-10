import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auditLog";
import { calculateBillAmounts, computeBillDues, roundCurrency } from "@/lib/billCalculations";
import { numberToWords } from "@/lib/amountInWords";

// GET all bills (with search, filter & payment summaries)
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get("search") || "";
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortDir = searchParams.get("sortDir") || "desc";

    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { billNumber: { contains: search } },
        { customerName: { contains: search } },
      ];
    }

    const bills = await prisma.bill.findMany({
      where: {
        ...where,
        deletedAt: null,
      },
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
      orderBy: { [sortBy]: sortDir },
    });

    const enriched = bills.map((bill) => ({
      ...bill,
      ...computeBillDues({
        finalAmount: bill.finalAmount,
        lessAdvance: bill.lessAdvance,
        payments: bill.payments,
      }),
    }));

    return NextResponse.json(enriched);
  } catch {
    return NextResponse.json({ error: "Failed to fetch bills" }, { status: 500 });
  }
}

// POST - create a new bill
export async function POST(request: Request) {
  try {
    const body = await request.json();

    const billNumber = typeof body.billNumber === "string" ? body.billNumber.trim() : "";
    if (!billNumber) {
      return NextResponse.json({ error: "Bill number is required." }, { status: 400 });
    }

    const customerName = typeof body.customerName === "string" ? body.customerName.trim() : "";
    if (!customerName) {
      return NextResponse.json({ error: "Customer name is required." }, { status: 400 });
    }

    const existingBill = await prisma.bill.findUnique({ where: { billNumber } });
    if (existingBill) {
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

    const bill = await prisma.bill.create({
      data: {
        billNumber,
        billDate: body.billDate || "",
        customerName,
        customerAddress: body.customerAddress || "",
        quotationId: body.quotationId ? Number(body.quotationId) : null,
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
      },
    });

    await writeAuditLog({
      entityType: "Bill",
      entityId: bill.id,
      action: "CREATE",
      description: `Bill ${bill.billNumber} created for ${bill.customerName} (₹${bill.finalAmount})`,
    });

    return NextResponse.json(bill, { status: 201 });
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
    console.error("Failed to create bill:", error);
    return NextResponse.json({ error: "Failed to create bill" }, { status: 500 });
  }
}
