import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { numberToWords } from "@/lib/amountInWords";
import { writeAuditLog } from "@/lib/auditLog";
import { requirePermission } from "@/lib/rbac";
import { resolveOptionalDocNumber } from "@/lib/optionalNumber";

// POST - Convert a quotation into a bill in one click
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const quotationId = parseInt(id, 10);
    if (Number.isNaN(quotationId)) {
      return NextResponse.json({ error: "Invalid quotation ID" }, { status: 400 });
    }

    const quotation = await prisma.quotation.findUnique({
      where: { id: quotationId },
      include: {
        client: true,
        days: {
          include: {
            sessions: true,
          },
          orderBy: { date: "asc" },
        },
      },
    });

    if (!quotation || quotation.deletedAt) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    // If a non-deleted bill already exists for this quotation, return it without creating another
    const existingBill = await prisma.bill.findFirst({
      where: { quotationId: quotation.id, deletedAt: null },
      include: { items: { orderBy: { orderIndex: "asc" } } },
      orderBy: { id: "asc" },
    });
    if (existingBill) {
      return NextResponse.json({ bill: existingBill, alreadyExists: true }, { status: 200 });
    }

    const body = await request.json().catch(() => ({}));
    const billNumber = resolveOptionalDocNumber(body?.billNumber, "DRAFT");
    const dupBill = await prisma.bill.findUnique({ where: { billNumber }, select: { id: true } });
    if (dupBill) {
      return NextResponse.json(
        { error: "This bill number already exists. Please use a different number." },
        { status: 409 }
      );
    }

    const billItems: {
      description: string;
      quantity: number;
      rate: number;
      amount: number;
      orderIndex: number;
    }[] = [];

    const isDirectTotal = Boolean(quotation.isDirectTotal);

    if (quotation.quotationType !== "Decoration Only") {
      for (const day of quotation.days) {
        for (const session of day.sessions) {
          const qty = session.guests > 0 ? session.guests : 1;
          const rate = isDirectTotal ? 0 : (session.ratePerPerson || 0);
          const amount = isDirectTotal ? 0 : qty * rate;
          if (isDirectTotal || amount > 0 || session.guests > 0) {
            billItems.push({
              description: `Catering — ${day.date} (${session.time})`,
              quantity: qty,
              rate,
              amount,
              orderIndex: billItems.length,
            });
          }
        }
      }
    }

    let decItems: { name?: string; quantity?: number; price?: number }[] = [];
    try {
      const parsed = JSON.parse(quotation.decorationItems || "[]");
      decItems = Array.isArray(parsed) ? parsed : [];
    } catch {
      decItems = [];
    }

    if (decItems.length > 0) {
      for (const item of decItems) {
        const qty = Number(item.quantity) > 0 ? Number(item.quantity) : 1;
        const rate = isDirectTotal ? 0 : (Number(item.price) || 0);
        billItems.push({
          description: item.name || "Decoration Item",
          quantity: qty,
          rate,
          amount: qty * rate,
          orderIndex: billItems.length,
        });
      }
    } else if (!isDirectTotal && quotation.decorationCharge > 0) {
      billItems.push({
        description: "Decoration & Arrangement Charges",
        quantity: 1,
        rate: quotation.decorationCharge,
        amount: quotation.decorationCharge,
        orderIndex: billItems.length,
      });
    }

    if (!isDirectTotal && quotation.quotationType !== "Decoration Only" && quotation.liveCounterCharge > 0) {
      billItems.push({
        description: "Live Counter Charges",
        quantity: 1,
        rate: quotation.liveCounterCharge,
        amount: quotation.liveCounterCharge,
        orderIndex: billItems.length,
      });
    }

    if (!isDirectTotal && quotation.otherCharges > 0) {
      billItems.push({
        description: quotation.otherChargesNote || "Other Charges",
        quantity: 1,
        rate: quotation.otherCharges,
        amount: quotation.otherCharges,
        orderIndex: billItems.length,
      });
    }

    if (isDirectTotal && billItems.length === 0) {
      billItems.push({
        description: `Quotation ${quotation.quotationNumber}${quotation.eventType ? ` — ${quotation.eventType}` : ""}`,
        quantity: 1,
        rate: 0,
        amount: 0,
        orderIndex: 0,
      });
    }

    const totalAmount = isDirectTotal
      ? Number(quotation.directTotal) || 0
      : billItems.reduce((sum, item) => sum + item.amount, 0);
    const finalAmount = totalAmount;
    const today = new Date().toISOString().slice(0, 10);

    const bill = await prisma.bill.create({
      data: {
        businessId: quotation.businessId,
        clientId: quotation.clientId,
        billNumber,
        billDate: today,
        customerName: quotation.client.name,
        customerAddress: quotation.eventAddress || quotation.client.address || quotation.venue || "",
        quotationId: quotation.id,
        totalAmount,
        lessAdvance: 0,
        balanceAmount: totalAmount,
        gstEnabled: false,
        gstPercent: 0,
        gstAmount: 0,
        finalAmount,
        isDirectTotal,
        amountInWords: numberToWords(Math.round(finalAmount)),
        notes: quotation.notes || "",
        items: {
          create: billItems,
        },
      },
      include: {
        items: { orderBy: { orderIndex: "asc" } },
      },
    });

    await writeAuditLog({
      entityType: "Bill",
      entityId: bill.id,
      action: "CREATE",
      description: `Converted Quotation ${quotation.quotationNumber} into Bill ${bill.billNumber} (₹${finalAmount})`,
    });

    return NextResponse.json({ bill }, { status: 201 });
  } catch (error) {
    console.error("Failed to convert quotation to bill:", error);
    return NextResponse.json(
      { error: "Failed to convert quotation to bill" },
      { status: 500 }
    );
  }
}
