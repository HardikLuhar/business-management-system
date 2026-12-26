import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog, computeChanges } from "@/lib/auditLog";
import { resolveClient } from "@/lib/clientMatching";
import { requirePermission } from "@/lib/rbac";

// GET single quotation
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const quotation = await prisma.quotation.findUnique({
      where: { id: parseInt(id) },
      include: {
        client: true,
        business: { select: { id: true, name: true, slug: true } },
        days: {
          include: {
            sessions: {
              include: {
                items: {
                  include: { foodItem: { include: { category: true, subCategory: true } } },
                  orderBy: { orderIndex: "asc" },
                },
              },
            },
          },
          orderBy: { date: "asc" },
        },
        bills: {
          where: { deletedAt: null },
          select: {
            id: true,
            billNumber: true,
            billDate: true,
            finalAmount: true,
            payments: {
              where: { deletedAt: null },
              select: { amount: true },
            },
          },
        },
        cashBookEntries: {
          where: { deletedAt: null },
          include: {
            cashBookDay: { select: { date: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!quotation || quotation.deletedAt) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    return NextResponse.json(quotation);
  } catch {
    return NextResponse.json({ error: "Failed to fetch quotation" }, { status: 500 });
  }
}

// PUT - update quotation (also applies phone-based customer matching if client details are included)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const body = await request.json();
    const qId = parseInt(id);

    // Fetch old data for audit
    const oldQuotation = await prisma.quotation.findUnique({
      where: { id: qId },
      include: { client: true },
    });
    if (!oldQuotation || oldQuotation.deletedAt) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    // Resolve customer updates safely if client info was submitted in the edit payload
    let nextClientId = oldQuotation.clientId;
    const hasClientPayload =
      body.clientId !== undefined ||
      body.clientName !== undefined ||
      body.clientContact !== undefined;

    if (hasClientPayload) {
      const clientResult = await resolveClient({
        clientId:
          body.clientId !== undefined
            ? body.clientId
              ? Number(body.clientId)
              : null
            : oldQuotation.clientId,
        name: body.clientName !== undefined ? body.clientName : oldQuotation.client.name,
        contact:
          body.clientContact !== undefined ? body.clientContact : oldQuotation.client.contact,
        address:
          body.clientAddress !== undefined
            ? body.clientAddress
            : body.eventAddress !== undefined
            ? body.eventAddress
            : oldQuotation.eventAddress,
        resolution: body.clientResolution || null,
        contextLabel: `editing Quotation ${oldQuotation.quotationNumber}`,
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

    // Allow updating quotationNumber if provided, enforcing uniqueness
    let nextQuotationNumber = oldQuotation.quotationNumber;
    if (body.quotationNumber !== undefined) {
      const trimmed = typeof body.quotationNumber === "string" ? body.quotationNumber.trim() : "";
      if (!trimmed) {
        return NextResponse.json({ error: "Quotation number cannot be empty." }, { status: 400 });
      }
      if (trimmed !== oldQuotation.quotationNumber) {
        const dup = await prisma.quotation.findFirst({
          where: { quotationNumber: trimmed, id: { not: qId } },
          select: { id: true },
        });
        if (dup) {
          return NextResponse.json(
            { error: "This quotation number already exists. Please use a different number." },
            { status: 409 }
          );
        }
        nextQuotationNumber = trimmed;
      }
    }

    // Delete existing days (cascades to sessions -> session items)
    await prisma.quotationDay.deleteMany({ where: { quotationId: qId } });

    // Update quotation with days and sessions (without items); businessId stays locked to oldQuotation.businessId
    const quotation = await prisma.quotation.update({
      where: { id: qId },
      data: {
        quotationNumber: nextQuotationNumber,
        clientId: nextClientId,
        quotationType: body.quotationType || "Catering + Decoration",
        venue: body.venue,
        eventAddress: body.eventAddress,
        eventType: body.eventType,
        notes: body.notes,
        decorationCharge: body.decorationCharge || 0,
        decorationItems:
          typeof body.decorationItems === "string"
            ? body.decorationItems
            : JSON.stringify(body.decorationItems || []),
        liveCounterCharge: body.liveCounterCharge || 0,
        otherCharges: body.otherCharges || 0,
        otherChargesNote: body.otherChargesNote || "",
        extraNotes: body.extraNotes || "",
        terms: body.terms,
        showPricingTotal: body.showPricingTotal !== undefined ? body.showPricingTotal : true,
        isDirectTotal: Boolean(body.isDirectTotal),
        directTotal: Number(body.directTotal) || 0,
        status: body.status,
        days: {
          create: (body.days || []).map(
            (day: {
              date: string;
              sessions: {
                time: string;
                guests: number;
                ratePerPerson: number;
                items: {
                  foodItemId?: number;
                  customName?: string;
                  customCategoryName?: string;
                  orderIndex: number;
                }[];
              }[];
            }) => ({
              date: day.date,
              sessions: {
                create: (day.sessions || []).map((session) => ({
                  time: session.time,
                  guests: session.guests || 0,
                  ratePerPerson: session.ratePerPerson || 0,
                })),
              },
            })
          ),
        },
      },
      include: {
        days: {
          include: {
            sessions: true,
          },
        },
      },
    });

    // Now create session items separately using the created session IDs
    const sessionItemsToCreate: {
      eventSessionId: number;
      foodItemId: number | null;
      customName: string | null;
      customCategoryName: string | null;
      orderIndex: number;
    }[] = [];

    const bodyDays = body.days || [];
    for (let di = 0; di < quotation.days.length; di++) {
      const day = quotation.days[di];
      const bodyDay = bodyDays[di];
      if (!bodyDay) continue;
      for (let si = 0; si < day.sessions.length; si++) {
        const session = day.sessions[si];
        const bodySession = bodyDay.sessions?.[si];
        if (!bodySession?.items) continue;
        for (const item of bodySession.items) {
          sessionItemsToCreate.push({
            eventSessionId: session.id,
            foodItemId: item.foodItemId || null,
            customName: item.customName || null,
            customCategoryName: item.customCategoryName || null,
            orderIndex: item.orderIndex,
          });
        }
      }
    }

    if (sessionItemsToCreate.length > 0) {
      await prisma.sessionItem.createMany({
        data: sessionItemsToCreate,
      });
    }

    // Fetch the complete quotation with all relations
    const fullQuotation = await prisma.quotation.findUnique({
      where: { id: qId },
      include: {
        client: true,
        business: { select: { id: true, name: true, slug: true } },
        days: {
          include: {
            sessions: {
              include: {
                items: {
                  include: { foodItem: { include: { category: true } } },
                  orderBy: { orderIndex: "asc" },
                },
              },
            },
          },
        },
      },
    });

    // Audit log
    const changes = computeChanges(
      oldQuotation as unknown as Record<string, unknown>,
      quotation as unknown as Record<string, unknown>,
      ["clientId", "venue", "eventType", "decorationCharge", "liveCounterCharge", "otherCharges", "isDirectTotal", "directTotal", "status"]
    );
    await writeAuditLog({
      entityType: "Quotation",
      entityId: qId,
      action: "UPDATE",
      description: `Quotation ${oldQuotation.quotationNumber} updated`,
      changes,
    });

    return NextResponse.json(fullQuotation);
  } catch (error) {
    console.error("Failed to update quotation:", error);
    return NextResponse.json({ error: "Failed to update quotation" }, { status: 500 });
  }
}

// DELETE quotation (soft-delete, Admin only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("delete:any", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const qId = parseInt(id);

    const quotation = await prisma.quotation.findUnique({
      where: { id: qId },
      include: { client: true },
    });
    if (!quotation || quotation.deletedAt) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    // Soft delete
    await prisma.quotation.update({
      where: { id: qId },
      data: { deletedAt: new Date() },
    });

    await writeAuditLog({
      entityType: "Quotation",
      entityId: qId,
      action: "DELETE",
      description: `Quotation ${quotation.quotationNumber} deleted (soft) — Client: ${quotation.client.name}`,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete quotation" }, { status: 500 });
  }
}
