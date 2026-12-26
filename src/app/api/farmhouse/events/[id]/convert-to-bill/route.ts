import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";
import { numberToWords } from "@/lib/amountInWords";
import { writeAuditLog } from "@/lib/auditLog";
import { parseFacilitiesJson } from "@/lib/farmhouseAvailability";
import { resolveOptionalDocNumber } from "@/lib/optionalNumber";

// POST - Create a Farmhouse bill (businessId = 2) from a FarmhouseEvent.
// Security deposit is kept strictly separate from rent/income and is NEVER included in bill line totals.
// Advance is deducted ONCE via Bill.lessAdvance.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("farmhouse_events");
  if (!mod.ok) return mod.response;
  const billMod = await requireModule("farmhouse_bills");
  if (!billMod.ok) return billMod.response;

  try {
    const { id } = await params;
    const eventId = parseInt(id, 10);
    if (Number.isNaN(eventId)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });

    const event = await prisma.farmhouseEvent.findUnique({
      where: { id: eventId },
      include: { client: true, property: true },
    });
    if (!event || event.deletedAt) {
      return NextResponse.json({ error: "Farmhouse event not found." }, { status: 404 });
    }

    const existingBill = await prisma.bill.findFirst({
      where: { farmhouseEventId: event.id, deletedAt: null },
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

    const facilities = parseFacilitiesJson(event.facilitiesJson);
    const items: { description: string; quantity: number; rate: number; amount: number; orderIndex: number }[] = [];

    items.push({
      description: `Property Rent — ${event.property.name} (${event.checkInDate} to ${event.checkOutDate})`,
      quantity: event.daysCount || 1,
      rate: event.pricePerDay || 0,
      amount: event.rentAmount || 0,
      orderIndex: items.length,
    });

    for (const f of facilities) {
      if (f.charge > 0) {
        items.push({
          description: `Facility: ${f.name}`,
          quantity: 1,
          rate: f.charge,
          amount: f.charge,
          orderIndex: items.length,
        });
      }
    }

    if (event.extraCharges > 0) {
      items.push({
        description: event.extraChargesNote || "Check-out Extra Charges",
        quantity: 1,
        rate: event.extraCharges,
        amount: event.extraCharges,
        orderIndex: items.length,
      });
    }

    if (event.discountAmount > 0) {
      items.push({
        description: "Discount",
        quantity: 1,
        rate: -event.discountAmount,
        amount: -event.discountAmount,
        orderIndex: items.length,
      });
    }

    const taxableSubtotal = Math.max(0, items.reduce((s, it) => s + it.amount, 0));
    const gstEnabled = event.taxPercent > 0;
    const gstPercent = gstEnabled ? event.taxPercent : 0;
    const gstAmount = gstEnabled ? Math.round(taxableSubtotal * (gstPercent / 100) * 100) / 100 : 0;
    const finalAmount = Math.round((taxableSubtotal + gstAmount) * 100) / 100;
    const lessAdvance = Math.min(Math.max(0, event.advanceAmount || 0), finalAmount);
    const balanceAmount = Math.round(Math.max(0, finalAmount - lessAdvance) * 100) / 100;

    const bill = await prisma.bill.create({
      data: {
        businessId: 2,
        clientId: event.clientId,
        farmhouseEventId: event.id,
        billNumber,
        billDate: new Date().toISOString().slice(0, 10),
        customerName: event.client.name,
        customerAddress: event.client.address || event.property.address || "",
        totalAmount: taxableSubtotal,
        lessAdvance,
        balanceAmount,
        gstEnabled,
        gstPercent,
        gstAmount,
        finalAmount,
        amountInWords: numberToWords(Math.round(finalAmount)),
        notes: event.notes || "",
        items: { create: items },
      },
      include: { items: { orderBy: { orderIndex: "asc" } } },
    });

    await writeAuditLog({
      entityType: "Bill",
      entityId: bill.id,
      action: "CREATE",
      description: `Created Farmhouse Bill ${bill.billNumber} from ${event.eventNumber} (advance deducted: ₹${lessAdvance}; security deposit excluded from rent)`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ bill }, { status: 201 });
  } catch (error) {
    console.error("[FarmhouseEvent Convert] error:", error);
    return NextResponse.json({ error: "Failed to create farmhouse bill" }, { status: 500 });
  }
}
