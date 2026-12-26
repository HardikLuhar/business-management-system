import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";
import { numberToWords } from "@/lib/amountInWords";
import { calculateBillAmounts } from "@/lib/billCalculations";
import { writeAuditLog } from "@/lib/auditLog";
import { resolveOptionalDocNumber } from "@/lib/optionalNumber";

// POST - Create final bill from a CateringEvent.
// Advance is deducted ONCE via Bill.lessAdvance (never added as a BillPayment, never double-counted).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("catering_events");
  if (!mod.ok) return mod.response;
  const billMod = await requireModule("catering_bills");
  if (!billMod.ok) return billMod.response;

  try {
    const { id } = await params;
    const eventId = parseInt(id, 10);
    if (Number.isNaN(eventId)) return NextResponse.json({ error: "Invalid event ID" }, { status: 400 });

    const event = await prisma.cateringEvent.findUnique({
      where: { id: eventId },
      include: {
        client: true,
        days: { include: { sessions: true }, orderBy: { date: "asc" } },
      },
    });
    if (!event || event.deletedAt) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    // Never create a duplicate bill or double-deduct the advance
    const existingBill = await prisma.bill.findFirst({
      where: {
        deletedAt: null,
        OR: [
          { cateringEventId: event.id },
          ...(event.quotationId ? [{ quotationId: event.quotationId }] : []),
        ],
      },
      include: { items: { orderBy: { orderIndex: "asc" } } },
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

    const items: { description: string; quantity: number; rate: number; amount: number; orderIndex: number }[] = [];
    for (const day of event.days) {
      for (const s of day.sessions) {
        const qty = s.guests > 0 ? s.guests : 1;
        const rate = s.ratePerPerson || 0;
        items.push({
          description: `Catering — ${day.date} (${s.time})`,
          quantity: qty,
          rate,
          amount: qty * rate,
          orderIndex: items.length,
        });
      }
    }
    if (event.decorationCharge > 0) {
      items.push({
        description: "Decoration & Arrangement Charges",
        quantity: 1,
        rate: event.decorationCharge,
        amount: event.decorationCharge,
        orderIndex: items.length,
      });
    }
    if (event.liveCounterCharge > 0) {
      items.push({
        description: "Live Counter Charges",
        quantity: 1,
        rate: event.liveCounterCharge,
        amount: event.liveCounterCharge,
        orderIndex: items.length,
      });
    }
    if (event.otherCharges > 0) {
      items.push({
        description: event.otherChargesNote || "Other Charges",
        quantity: 1,
        rate: event.otherCharges,
        amount: event.otherCharges,
        orderIndex: items.length,
      });
    }
    if (items.length === 0) {
      items.push({
        description: `Catering Event ${event.eventNumber}`,
        quantity: 1,
        rate: 0,
        amount: 0,
        orderIndex: 0,
      });
    }

    const total = items.reduce((sum, it) => sum + it.amount, 0);
    // Deduct event advance cleanly ONCE via lessAdvance (capped at total if total < advance)
    const lessAdvance = Math.min(Math.max(0, event.advanceAmount || 0), total);
    const amounts = calculateBillAmounts({
      totalAmount: total,
      gstEnabled: false,
      gstPercent: 0,
      lessAdvance,
    });

    const bill = await prisma.bill.create({
      data: {
        businessId: 1,
        clientId: event.clientId,
        quotationId: event.quotationId,
        cateringEventId: event.id,
        billNumber,
        billDate: new Date().toISOString().slice(0, 10),
        customerName: event.client.name,
        customerAddress: event.eventAddress || event.client.address || event.venue || "",
        totalAmount: amounts.totalAmount,
        lessAdvance: amounts.lessAdvance,
        balanceAmount: amounts.balanceAmount,
        gstEnabled: false,
        gstPercent: 0,
        gstAmount: 0,
        finalAmount: amounts.finalAmount,
        amountInWords: numberToWords(Math.round(amounts.finalAmount)),
        notes: event.notes || "",
        items: { create: items },
      },
      include: { items: { orderBy: { orderIndex: "asc" } } },
    });

    await writeAuditLog({
      entityType: "Bill",
      entityId: bill.id,
      action: "CREATE",
      description: `Created final Bill ${bill.billNumber} from Catering Event ${event.eventNumber} (advance deducted once: ₹${amounts.lessAdvance})`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ bill }, { status: 201 });
  } catch (error) {
    console.error("[CateringEvent Convert] error:", error);
    return NextResponse.json({ error: "Failed to create final bill" }, { status: 500 });
  }
}
