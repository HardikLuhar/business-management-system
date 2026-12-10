import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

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

// GET - fetch all CashBookDay records with entries (sorted latest first)
// Optional query param: ?search=YYYY-MM-DD to filter by date
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get("search");

    const whereClause: Record<string, unknown> = {};

    if (search) {
      whereClause.date = { contains: search };
    }

    const days = await prisma.cashBookDay.findMany({
      where: whereClause,
      include: {
        entries: {
          where: { deletedAt: null },
          include: {
            quotation: {
              select: {
                id: true,
                quotationNumber: true,
                client: { select: { name: true } },
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { date: "desc" },
    });

    // Only return days that actually have entries
    const daysWithEntries = days.filter((d) => d.entries.length > 0);

    return NextResponse.json(daysWithEntries);
  } catch (error) {
    console.error("Failed to fetch cash book days:", error);
    return NextResponse.json(
      { error: "Failed to fetch cash book days" },
      { status: 500 }
    );
  }
}

// POST - bulk save multiple entries for a given date
// Body: { date: "YYYY-MM-DD", entries: [{ entryType, description, paymentMethod, referenceNumber, amount, notes, attachment }] }
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (!body.date) {
      return NextResponse.json(
        { error: "Date is required" },
        { status: 400 }
      );
    }

    if (!body.entries || !Array.isArray(body.entries) || body.entries.length === 0) {
      return NextResponse.json(
        { error: "At least one entry is required" },
        { status: 400 }
      );
    }

    // Validate each entry
    for (let i = 0; i < body.entries.length; i++) {
      const entry = body.entries[i];
      if (!entry.entryType || !["Income", "Expense"].includes(entry.entryType)) {
        return NextResponse.json(
          { error: `Entry ${i + 1}: Entry type must be 'Income' or 'Expense'` },
          { status: 400 }
        );
      }
      if (!entry.description || entry.description.trim() === "") {
        return NextResponse.json(
          { error: `Entry ${i + 1}: Description is required` },
          { status: 400 }
        );
      }
      if (
        !entry.paymentMethod ||
        !["Cash", "UPI", "Bank", "Cheque"].includes(entry.paymentMethod)
      ) {
        return NextResponse.json(
          { error: `Entry ${i + 1}: Payment method must be 'Cash', 'UPI', 'Bank', or 'Cheque'` },
          { status: 400 }
        );
      }
      if (!entry.amount || entry.amount <= 0) {
        return NextResponse.json(
          { error: `Entry ${i + 1}: Amount must be greater than zero` },
          { status: 400 }
        );
      }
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

    // Create all entries
    const createdEntries = [];
    for (const entry of body.entries) {
      const created = await prisma.cashBookEntry.create({
        data: {
          cashBookDayId: day.id,
          entryType: entry.entryType,
          description: entry.description.trim(),
          paymentMethod: entry.paymentMethod,
          referenceNumber: entry.referenceNumber || "",
          amount: entry.amount,
          notes: entry.notes || "",
          attachment: entry.attachment || "",
          quotationId: entry.quotationId ? Number(entry.quotationId) : null,
        },
      });
      createdEntries.push(created);
    }

    // Recalculate totals
    const totals = await recalculateDayTotals(day.id);

    return NextResponse.json(
      {
        day: { ...day, ...totals },
        entries: createdEntries,
        count: createdEntries.length,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to bulk save cash book entries:", error);
    return NextResponse.json(
      { error: "Failed to save entries" },
      { status: 500 }
    );
  }
}
