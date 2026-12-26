import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auditLog";
import { calculateBillAmounts, computeBillDues, roundCurrency } from "@/lib/billCalculations";
import { numberToWords } from "@/lib/amountInWords";
import { resolveBusiness } from "@/lib/business";
import { resolveClient } from "@/lib/clientMatching";
import { requirePermission } from "@/lib/rbac";
import { requireBusinessModule } from "@/lib/modules";
import { resolveOptionalDocNumber } from "@/lib/optionalNumber";

// GET all bills for the active business (supports ?unlinkedOnly=true and ?allBusinesses=true)
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get("search") || "";
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortDir = searchParams.get("sortDir") || "desc";
    const unlinkedOnly = searchParams.get("unlinkedOnly") === "true";
    const allBusinesses = searchParams.get("allBusinesses") === "true";

    const where: Record<string, unknown> = {
      deletedAt: null,
    };

    if (!allBusinesses) {
      const business = await resolveBusiness(request);
      if (!business) {
        return NextResponse.json({ error: "Invalid business" }, { status: 400 });
      }
      const mod = await requireBusinessModule(request, business.id, "bills");
      if (!mod.ok) return mod.response;
      where.businessId = business.id;
    }

    if (unlinkedOnly) {
      where.clientId = null;
    }

    if (search) {
      where.OR = [
        { billNumber: { contains: search } },
        { customerName: { contains: search } },
        { client: { name: { contains: search } } },
        { client: { contact: { contains: search } } },
      ];
    }

    const bills = await prisma.bill.findMany({
      where,
      include: {
        client: { select: { id: true, name: true, contact: true, address: true } },
        business: { select: { id: true, name: true, slug: true } },
        items: {
          orderBy: { orderIndex: "asc" },
        },
        payments: {
          where: { deletedAt: null },
          orderBy: { paymentDate: "desc" },
        },
        quotation: {
          select: { id: true, quotationNumber: true, businessId: true },
        },
      },
      orderBy: { [sortBy]: sortDir },
    });

    const enriched = bills.map((bill) => ({
      ...bill,
      ...computeBillDues({
        finalAmount: bill.finalAmount,
        lessAdvance: bill.lessAdvance,
        payments: bill.payments,
      }),
    }));

    return NextResponse.json(enriched);
  } catch {
    return NextResponse.json({ error: "Failed to fetch bills" }, { status: 500 });
  }
}

// POST - create a new bill (enforces customer link using phone rules + same-business quotation link)
export async function POST(request: NextRequest) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  try {
    const body = await request.json();

    const billNumber = resolveOptionalDocNumber(body.billNumber, "DRAFT");

    const customerName = typeof body.customerName === "string" ? body.customerName.trim() : "";
    if (!customerName) {
      return NextResponse.json({ error: "Customer name is required." }, { status: 400 });
    }

    const business = await resolveBusiness(request, body.businessId);
    if (!business) {
      return NextResponse.json({ error: "Invalid business" }, { status: 400 });
    }
    const mod = await requireBusinessModule(request, business.id, "bills");
    if (!mod.ok) return mod.response;

    let linkedQuotationId: number | null = body.quotationId ? Number(body.quotationId) : null;
    if (linkedQuotationId !== null) {
      if (!Number.isInteger(linkedQuotationId) || linkedQuotationId <= 0) {
        return NextResponse.json({ error: "Invalid quotation ID" }, { status: 400 });
      }
      const quotation = await prisma.quotation.findUnique({
        where: { id: linkedQuotationId },
        select: { id: true, businessId: true, deletedAt: true },
      });
      if (!quotation || quotation.deletedAt) {
        return NextResponse.json({ error: "Linked quotation not found." }, { status: 400 });
      }
      if (quotation.businessId !== business.id) {
        return NextResponse.json(
          { error: "A bill must belong to the same business as its linked quotation." },
          { status: 400 }
        );
      }
    } else {
      linkedQuotationId = null;
    }

    let linkedFarmhouseEventId: number | null = body.farmhouseEventId
      ? Number(body.farmhouseEventId)
      : null;
    if (linkedFarmhouseEventId !== null) {
      if (!Number.isInteger(linkedFarmhouseEventId) || linkedFarmhouseEventId <= 0) {
        return NextResponse.json({ error: "Invalid farmhouse event ID" }, { status: 400 });
      }
      const fhEv = await prisma.farmhouseEvent.findUnique({
        where: { id: linkedFarmhouseEventId },
        select: { id: true, deletedAt: true },
      });
      if (!fhEv || fhEv.deletedAt) {
        return NextResponse.json({ error: "Linked farmhouse event not found." }, { status: 400 });
      }
      if (business.id !== 2) {
        return NextResponse.json(
          { error: "A farmhouse event can only be linked to a Farmhouse bill." },
          { status: 400 }
        );
      }
    } else {
      linkedFarmhouseEventId = null;
    }

    const existingBill = await prisma.bill.findUnique({ where: { billNumber } });
    if (existingBill) {
      return NextResponse.json(
        { error: "This bill number already exists. Please use a different number." },
        { status: 409 }
      );
    }

    // Resolve or create customer using the exact same phone rules as quotations
    const clientResult = await resolveClient({
      clientId: body.clientId ? Number(body.clientId) : null,
      name: customerName,
      contact: typeof body.customerContact === "string" ? body.customerContact : "",
      address: typeof body.customerAddress === "string" ? body.customerAddress : "",
      resolution: body.clientResolution || null,
      contextLabel: `${business.name} bill ${billNumber}`,
    });

    if (!clientResult.ok) {
      return NextResponse.json(
        {
          error: clientResult.error,
          code: clientResult.code,
          existingClient: clientResult.existingClient,
          incoming: clientResult.incoming,
        },
        { status: clientResult.status }
      );
    }

    const isDirectTotal = Boolean(body.isDirectTotal);
    const rawItems = Array.isArray(body.items) ? body.items : [];
    const sanitizedItems = rawItems.map(
      (
        item: {
          description?: string;
          quantity?: number;
          rate?: number;
          amount?: number;
          orderIndex?: number;
        },
        idx: number
      ) => {
        const qty = isDirectTotal ? 1 : Number(item.quantity) || 0;
        const rate = isDirectTotal ? 0 : Number(item.rate) || 0;
        const amount = isDirectTotal ? 0 : roundCurrency(qty * rate);
        return {
          description: typeof item.description === "string" ? item.description : "",
          quantity: qty,
          rate,
          amount,
          orderIndex: item.orderIndex ?? idx,
        };
      }
    );

    const computedTotal = isDirectTotal
      ? Number(body.totalAmount) || 0
      : sanitizedItems.length > 0
      ? sanitizedItems.reduce((sum: number, it: { amount: number }) => sum + it.amount, 0)
      : Number(body.totalAmount) || 0;

    const amounts = calculateBillAmounts({
      totalAmount: computedTotal,
      gstEnabled: Boolean(body.gstEnabled),
      gstPercent: Number(body.gstPercent) || 0,
      lessAdvance: Number(body.lessAdvance) || 0,
    });

    if (amounts.totalAmount < 0) {
      return NextResponse.json({ error: "Total amount cannot be negative." }, { status: 400 });
    }
    if (amounts.lessAdvance < 0) {
      return NextResponse.json({ error: "Advance amount cannot be negative." }, { status: 400 });
    }
    if (amounts.lessAdvance > amounts.finalAmount + 0.001) {
      return NextResponse.json(
        {
          error: `Advance amount (₹${amounts.lessAdvance.toLocaleString(
            "en-IN"
          )}) cannot exceed final amount (₹${amounts.finalAmount.toLocaleString("en-IN")}).`,
        },
        { status: 400 }
      );
    }

    const bill = await prisma.bill.create({
      data: {
        businessId: business.id,
        clientId: clientResult.clientId,
        billNumber,
        billDate: body.billDate || "",
        customerName,
        customerAddress: body.customerAddress || "",
        quotationId: linkedQuotationId,
        farmhouseEventId: linkedFarmhouseEventId,
        totalAmount: amounts.totalAmount,
        lessAdvance: amounts.lessAdvance,
        balanceAmount: amounts.balanceAmount,
        gstEnabled: amounts.gstEnabled,
        gstPercent: amounts.gstPercent,
        gstAmount: amounts.gstAmount,
        finalAmount: amounts.finalAmount,
        isDirectTotal,
        amountInWords: numberToWords(Math.round(amounts.finalAmount)),
        notes: body.notes || "",
        items: {
          create: sanitizedItems,
        },
      },
      include: {
        client: { select: { id: true, name: true, contact: true, address: true } },
        business: { select: { id: true, name: true, slug: true } },
        items: {
          orderBy: { orderIndex: "asc" },
        },
      },
    });

    await writeAuditLog({
      entityType: "Bill",
      entityId: bill.id,
      action: "CREATE",
      description: `Bill ${bill.billNumber} (${business.name}) created for ${bill.customerName} (₹${bill.finalAmount})`,
    });

    return NextResponse.json(bill, { status: 201 });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      return NextResponse.json(
        { error: "This bill number already exists. Please use a different number." },
        { status: 409 }
      );
    }
    console.error("Failed to create bill:", error);
    return NextResponse.json({ error: "Failed to create bill" }, { status: 500 });
  }
}
