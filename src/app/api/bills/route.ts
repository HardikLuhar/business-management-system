import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auditLog";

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
      ...computePaymentSummary(bill.finalAmount, bill.payments),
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

    const bill = await prisma.bill.create({
      data: {
        billNumber: body.billNumber,
        billDate: body.billDate || "",
        customerName: body.customerName || "",
        customerAddress: body.customerAddress || "",
        quotationId: body.quotationId ? Number(body.quotationId) : null,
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
      },
    });

    await writeAuditLog({
      entityType: "Bill",
      entityId: bill.id,
      action: "CREATE",
      description: `Bill ${bill.billNumber} created for ${bill.customerName} (₹${bill.finalAmount})`,
    });

    return NextResponse.json(bill, { status: 201 });
  } catch (error) {
    console.error("Failed to create bill:", error);
    return NextResponse.json({ error: "Failed to create bill" }, { status: 500 });
  }
}
