import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// GET all bills (with search & filter)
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
      where,
      include: {
        _count: {
          select: { items: true },
        },
      },
      orderBy: { [sortBy]: sortDir },
    });

    const formattedBills = bills.map((bill) => ({
      ...bill,
      items: Array.from({ length: bill._count.items }, (_, i) => ({ id: i })),
    }));

    return NextResponse.json(formattedBills);
  } catch (error) {
    console.error("Failed to fetch bills:", error);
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
        totalAmount: body.totalAmount || 0,
        lessAdvance: body.lessAdvance || 0,
        balanceAmount: body.balanceAmount || 0,
        gstEnabled: body.gstEnabled || false,
        gstPercent: body.gstPercent || 0,
        gstAmount: body.gstAmount || 0,
        finalAmount: body.finalAmount || 0,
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

    return NextResponse.json(bill, { status: 201 });
  } catch (error) {
    console.error("Failed to create bill:", error);
    return NextResponse.json({ error: "Failed to create bill" }, { status: 500 });
  }
}
