import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { resolveBusiness } from "@/lib/business";
import { writeAuditLog } from "@/lib/auditLog";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";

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

// GET - fetch all CashBookDay records for the active business (sorted latest first)
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("cashbook");
  if (!mod.ok) return mod.response;
  try {
    const business = await resolveBusiness(request);
    if (!business) {
      return NextResponse.json({ error: "Invalid business" }, { status: 400 });
    }

    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get("search");

    const whereClause: Record<string, unknown> = {
      businessId: business.id,
    };

    if (search) {
      whereClause.date = { contains: search };
    }

    const days = await prisma.cashBookDay.findMany({
      where: whereClause,
      include: {
        entries: {
          where: { deletedAt: null, businessId: business.id },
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

// POST - bulk save multiple entries for a given business + date
export async function POST(request: NextRequest) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("cashbook");
  if (!mod.ok) return mod.response;
  try {
    const body = await request.json();

    const business = await resolveBusiness(request, body.businessId);
    if (!business) {
      return NextResponse.json({ error: "Invalid business" }, { status: 400 });
    }

    if (!body.date) {
      return NextResponse.json({ error: "Date is required" }, { status: 400 });
    }

    if (!body.entries || !Array.isArray(body.entries) || body.entries.length === 0) {
      return NextResponse.json(
        { error: "At least one entry is required" },
        { status: 400 }
      );
    }

    // Validate each entry (including same-business check on linked quotation)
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
      if (entry.quotationId) {
        const q = await prisma.quotation.findUnique({
          where: { id: Number(entry.quotationId) },
          select: { id: true, businessId: true, deletedAt: true },
        });
        if (!q || q.deletedAt) {
          return NextResponse.json(
            { error: `Entry ${i + 1}: Linked quotation not found.` },
            { status: 400 }
          );
        }
        if (q.businessId !== business.id) {
          return NextResponse.json(
            { error: `Entry ${i + 1}: Cash book entry must belong to the same business as its linked quotation.` },
            { status: 400 }
          );
        }
      }
    }

    // Find or create the CashBookDay keyed by (businessId, date)
    let day = await prisma.cashBookDay.findUnique({
      where: {
        businessId_date: {
          businessId: business.id,
          date: body.date,
        },
      },
    });

    if (!day) {
      day = await prisma.cashBookDay.create({
        data: { businessId: business.id, date: body.date },
      });
    }

    // Create all entries under the same businessId
    const createdEntries = [];
    for (const entry of body.entries) {
      const created = await prisma.cashBookEntry.create({
        data: {
          businessId: business.id,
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
      await writeAuditLog({
        entityType: "CashBookEntry",
        entityId: created.id,
        action: "CREATE",
        description: `${created.entryType} (${business.name}) created: ${created.description} — ₹${created.amount}`,
      });
      createdEntries.push(created);
    }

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
