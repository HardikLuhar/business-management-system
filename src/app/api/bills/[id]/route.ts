import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog, computeChanges } from "@/lib/auditLog";

// GET single bill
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
      },
    });

    if (!bill || bill.deletedAt) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    return NextResponse.json(bill);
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

    // Fetch old data for audit
    const oldBill = await prisma.bill.findUnique({ where: { id: billId } });
    if (!oldBill || oldBill.deletedAt) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    // Delete existing items
    await prisma.billItem.deleteMany({ where: { billId } });

    // Update bill
    const bill = await prisma.bill.update({
      where: { id: billId },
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

    // Audit log
    const changes = computeChanges(
      oldBill as unknown as Record<string, unknown>,
      bill as unknown as Record<string, unknown>,
      ["billNumber", "customerName", "totalAmount", "finalAmount", "lessAdvance", "gstEnabled"]
    );
    await writeAuditLog({
      entityType: "Bill",
      entityId: billId,
      action: "UPDATE",
      description: `Bill ${bill.billNumber} updated for ${bill.customerName}`,
      changes,
    });

    return NextResponse.json(bill);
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

    // Soft delete — keep the record but mark as deleted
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
