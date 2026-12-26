import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auditLog";
import { requirePermission } from "@/lib/rbac";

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

// PUT - update a cash book entry
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const entryId = parseInt(id);
    const body = await request.json();

    // Validation
    if (body.entryType && !["Income", "Expense"].includes(body.entryType)) {
      return NextResponse.json(
        { error: "Entry type must be 'Income' or 'Expense'" },
        { status: 400 }
      );
    }
    if (body.description !== undefined && body.description.trim() === "") {
      return NextResponse.json(
        { error: "Description is required" },
        { status: 400 }
      );
    }
    if (
      body.paymentMethod &&
      !["Cash", "UPI", "Bank", "Cheque"].includes(body.paymentMethod)
    ) {
      return NextResponse.json(
        { error: "Payment method must be 'Cash', 'UPI', 'Bank', or 'Cheque'" },
        { status: 400 }
      );
    }
    if (body.amount !== undefined && body.amount <= 0) {
      return NextResponse.json(
        { error: "Amount must be greater than zero" },
        { status: 400 }
      );
    }

    // Find existing entry
    const existing = await prisma.cashBookEntry.findUnique({
      where: { id: entryId },
    });

    if (!existing || existing.deletedAt) {
      return NextResponse.json(
        { error: "Entry not found" },
        { status: 404 }
      );
    }

    const nextQuotationId =
      body.quotationId !== undefined
        ? body.quotationId
          ? Number(body.quotationId)
          : null
        : existing.quotationId;

    if (nextQuotationId !== null) {
      const q = await prisma.quotation.findUnique({
        where: { id: nextQuotationId },
        select: { id: true, businessId: true, deletedAt: true },
      });
      if (!q || q.deletedAt) {
        return NextResponse.json({ error: "Linked quotation not found." }, { status: 400 });
      }
      if (q.businessId !== existing.businessId) {
        return NextResponse.json(
          { error: "Cash book entry must belong to the same business as its linked quotation." },
          { status: 400 }
        );
      }
    }

    // Update the entry (keeps businessId locked to existing.businessId)
    const entry = await prisma.cashBookEntry.update({
      where: { id: entryId },
      data: {
        entryType: body.entryType ?? existing.entryType,
        description:
          body.description !== undefined
            ? body.description.trim()
            : existing.description,
        paymentMethod: body.paymentMethod ?? existing.paymentMethod,
        referenceNumber: body.referenceNumber ?? existing.referenceNumber,
        amount: body.amount ?? existing.amount,
        notes: body.notes ?? existing.notes,
        attachment: body.attachment ?? existing.attachment,
        quotationId: nextQuotationId,
      },
    });

    // Audit log
    await writeAuditLog({
      entityType: "CashBookEntry",
      entityId: entryId,
      action: "UPDATE",
      description: `${entry.entryType} entry updated: ${entry.description} — ₹${entry.amount}`,
    });

    // Recalculate totals
    const totals = await recalculateDayTotals(existing.cashBookDayId);

    return NextResponse.json({ entry, ...totals });
  } catch (error) {
    console.error("Failed to update cash book entry:", error);
    return NextResponse.json(
      { error: "Failed to update cash book entry" },
      { status: 500 }
    );
  }
}

// DELETE - soft-delete a cash book entry (Admin only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("delete:any", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const entryId = parseInt(id);

    // Find entry to get the dayId before deleting
    const existing = await prisma.cashBookEntry.findUnique({
      where: { id: entryId },
    });

    if (!existing || existing.deletedAt) {
      return NextResponse.json(
        { error: "Entry not found" },
        { status: 404 }
      );
    }

    const dayId = existing.cashBookDayId;

    // Soft delete
    await prisma.cashBookEntry.update({
      where: { id: entryId },
      data: { deletedAt: new Date() },
    });

    // Audit log
    await writeAuditLog({
      entityType: "CashBookEntry",
      entityId: entryId,
      action: "DELETE",
      description: `${existing.entryType} entry deleted (soft): ${existing.description} — ₹${existing.amount}`,
    });

    // Recalculate totals (excluding soft-deleted)
    const totals = await recalculateDayTotals(dayId);

    return NextResponse.json({ success: true, ...totals });
  } catch (error) {
    console.error("Failed to delete cash book entry:", error);
    return NextResponse.json(
      { error: "Failed to delete cash book entry" },
      { status: 500 }
    );
  }
}
