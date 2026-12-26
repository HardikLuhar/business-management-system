import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog, computeChanges } from "@/lib/auditLog";
import { calculateBillAmounts, computeBillDues, roundCurrency } from "@/lib/billCalculations";
import { numberToWords } from "@/lib/amountInWords";
import { resolveClient } from "@/lib/clientMatching";
import { requirePermission } from "@/lib/rbac";
import { resolveOptionalDocNumber } from "@/lib/optionalNumber";

// GET single bill with payments, client, and business
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const bill = await prisma.bill.findUnique({
      where: { id: parseInt(id) },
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
        farmhouseEvent: {
          select: {
            id: true,
            eventNumber: true,
            checkInDate: true,
            checkOutDate: true,
            checkInTime: true,
            checkOutTime: true,
            guests: true,
            actualGuests: true,
            damageDeduction: true,
            property: { select: { id: true, name: true, address: true } },
            securityDeposits: {
              where: { deletedAt: null },
              orderBy: { id: "desc" },
            },
          },
        },
      },
    });

    if (!bill || bill.deletedAt) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    return NextResponse.json({
      ...bill,
      ...computeBillDues({
        finalAmount: bill.finalAmount,
        lessAdvance: bill.lessAdvance,
        payments: bill.payments,
      }),
    });
  } catch {
    return NextResponse.json({ error: "Failed to fetch bill" }, { status: 500 });
  }
}

// PUT - update bill (keeps businessId locked, enforces same-business quotation link & client rules)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const body = await request.json();
    const billId = parseInt(id, 10);
    if (Number.isNaN(billId)) {
      return NextResponse.json({ error: "Invalid bill ID" }, { status: 400 });
    }

    const rawBillNumber = typeof body.billNumber === "string" ? body.billNumber.trim() : "";
    const billNumber = rawBillNumber || resolveOptionalDocNumber(body.billNumber, "DRAFT");

    const customerName = typeof body.customerName === "string" ? body.customerName.trim() : "";
    if (!customerName) {
      return NextResponse.json({ error: "Customer name is required." }, { status: 400 });
    }

    const oldBill = await prisma.bill.findUnique({
      where: { id: billId },
      include: {
        client: { select: { id: true, name: true, contact: true, address: true } },
        payments: {
          where: { deletedAt: null },
          select: { amount: true },
        },
      },
    });
    if (!oldBill || oldBill.deletedAt) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    const duplicate = await prisma.bill.findFirst({
      where: { billNumber, id: { not: billId } },
      select: { id: true },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "This bill number already exists. Please use a different number." },
        { status: 409 }
      );
    }

    const nextQuotationId =
      body.quotationId !== undefined
        ? body.quotationId
          ? Number(body.quotationId)
          : null
        : oldBill.quotationId;

    if (nextQuotationId !== null) {
      const quotation = await prisma.quotation.findUnique({
        where: { id: nextQuotationId },
        select: { id: true, businessId: true, deletedAt: true },
      });
      if (!quotation || quotation.deletedAt) {
        return NextResponse.json({ error: "Linked quotation not found." }, { status: 400 });
      }
      if (quotation.businessId !== oldBill.businessId) {
        return NextResponse.json(
          { error: "A bill must belong to the same business as its linked quotation." },
          { status: 400 }
        );
      }
    }

    // Resolve customer if client fields/contact were supplied; allow old unlinked bills to remain unlinked if untouched
    let nextClientId = oldBill.clientId;
    const shouldResolveClient =
      body.clientId !== undefined ||
      (typeof body.customerContact === "string" && body.customerContact.trim() !== "") ||
      Boolean(body.clientResolution);

    if (shouldResolveClient) {
      // Only run resolveClient when a clientId, non-empty phone, or explicit resolution was passed
      if (
        body.clientId !== null ||
        (typeof body.customerContact === "string" && body.customerContact.trim() !== "") ||
        Boolean(body.clientResolution)
      ) {
        const clientResult = await resolveClient({
          clientId:
            body.clientId !== undefined
              ? body.clientId
                ? Number(body.clientId)
                : null
              : oldBill.clientId,
          name: customerName,
          contact:
            body.customerContact !== undefined
              ? body.customerContact
              : oldBill.client?.contact || "",
          address: body.customerAddress || "",
          resolution: body.clientResolution || null,
          contextLabel: `editing Bill ${billNumber}`,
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
        nextClientId = clientResult.clientId;
      }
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

    const recordedPayments = roundCurrency(
      oldBill.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
    );
    const coveredAmount = roundCurrency(amounts.lessAdvance + recordedPayments);
    if (amounts.finalAmount < coveredAmount - 0.001) {
      return NextResponse.json(
        {
          error: `Final amount (₹${amounts.finalAmount.toLocaleString(
            "en-IN"
          )}) cannot be less than advance plus recorded payments (₹${coveredAmount.toLocaleString(
            "en-IN"
          )}).`,
        },
        { status: 400 }
      );
    }

    await prisma.billItem.deleteMany({ where: { billId } });

    const bill = await prisma.bill.update({
      where: { id: billId },
      data: {
        clientId: nextClientId,
        billNumber,
        billDate: body.billDate || "",
        customerName,
        customerAddress: body.customerAddress || "",
        quotationId: nextQuotationId,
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
        payments: {
          where: { deletedAt: null },
          orderBy: { paymentDate: "desc" },
        },
      },
    });

    const changes = computeChanges(
      oldBill as unknown as Record<string, unknown>,
      bill as unknown as Record<string, unknown>,
      ["billNumber", "clientId", "customerName", "totalAmount", "finalAmount", "lessAdvance", "gstEnabled", "isDirectTotal"]
    );
    await writeAuditLog({
      entityType: "Bill",
      entityId: billId,
      action: "UPDATE",
      description: `Bill ${bill.billNumber} updated for ${bill.customerName}`,
      changes,
    });

    return NextResponse.json({
      ...bill,
      ...computeBillDues({
        finalAmount: bill.finalAmount,
        lessAdvance: bill.lessAdvance,
        payments: bill.payments,
      }),
    });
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
    console.error("Failed to update bill:", error);
    return NextResponse.json({ error: "Failed to update bill" }, { status: 500 });
  }
}

// DELETE bill (soft-delete, Admin only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("delete:any", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const billId = parseInt(id);

    const bill = await prisma.bill.findUnique({ where: { id: billId } });
    if (!bill || bill.deletedAt) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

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
