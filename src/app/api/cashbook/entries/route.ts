import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

// Helper: recalculate totals for a CashBookDay (excluding soft-deleted entries)
async function recalculateDayTotals(cashBookDayId: number) {
  const entries = await prisma.cashBookEntry.findMany({
    where: { cashBookDayId, deletedAt: null },
  });

  let totalIncome = 0;
  let totalExpense = 0;

  for (const entry of entries) {
    if (entry.entryType === "Income") {
      totalIncome += entry.amount;
    } else {
      totalExpense += entry.amount;
    }
  }

  const netAmount = totalIncome - totalExpense;

  await prisma.cashBookDay.update({
    where: { id: cashBookDayId },
    data: { totalIncome, totalExpense, netAmount },
  });

  return { totalIncome, totalExpense, netAmount };
}

// POST - create a new cash book entry
export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Validation
    if (!body.entryType || !["Income", "Expense"].includes(body.entryType)) {
      return NextResponse.json(
        { error: "Entry type must be 'Income' or 'Expense'" },
        { status: 400 }
      );
    }
    if (!body.description || body.description.trim() === "") {
      return NextResponse.json(
        { error: "Description is required" },
        { status: 400 }
      );
    }
    if (
      !body.paymentMethod ||
      !["Cash", "UPI", "Bank", "Cheque"].includes(body.paymentMethod)
    ) {
      return NextResponse.json(
        { error: "Payment method must be 'Cash', 'UPI', 'Bank', or 'Cheque'" },
        { status: 400 }
      );
    }
    if (!body.amount || body.amount <= 0) {
      return NextResponse.json(
        { error: "Amount must be greater than zero" },
        { status: 400 }
      );
    }
    if (!body.date) {
      return NextResponse.json(
        { error: "Date is required" },
        { status: 400 }
      );
    }

    // Find or create the CashBookDay
    let day = await prisma.cashBookDay.findUnique({
      where: { date: body.date },
    });

    if (!day) {
      day = await prisma.cashBookDay.create({
        data: { date: body.date },
      });
    }

    // Create the entry
    const entry = await prisma.cashBookEntry.create({
      data: {
        cashBookDayId: day.id,
        entryType: body.entryType,
        description: body.description.trim(),
        paymentMethod: body.paymentMethod,
        referenceNumber: body.referenceNumber || "",
        amount: body.amount,
        notes: body.notes || "",
        attachment: body.attachment || "",
      },
    });

    // Recalculate totals
    const totals = await recalculateDayTotals(day.id);

    return NextResponse.json({ entry, ...totals }, { status: 201 });
  } catch (error) {
    console.error("Failed to create cash book entry:", error);
    return NextResponse.json(
      { error: "Failed to create cash book entry" },
      { status: 500 }
    );
  }
}
