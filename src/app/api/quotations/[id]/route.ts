import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// GET single quotation
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const quotation = await prisma.quotation.findUnique({
      where: { id: parseInt(id) },
      include: {
        client: true,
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
        },
      },
    });

    if (!quotation) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    return NextResponse.json(quotation);
  } catch {
    return NextResponse.json({ error: "Failed to fetch quotation" }, { status: 500 });
  }
}

// PUT - update quotation
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const qId = parseInt(id);

    // Delete existing days (cascades to sessions -> session items)
    await prisma.quotationDay.deleteMany({ where: { quotationId: qId } });

    // Update quotation with days and sessions (without items)
    const quotation = await prisma.quotation.update({
      where: { id: qId },
      data: {
        quotationType: body.quotationType || "Catering + Decoration",
        venue: body.venue,
        eventAddress: body.eventAddress,
        eventType: body.eventType,
        notes: body.notes,
        decorationCharge: body.decorationCharge || 0,
        decorationItems: typeof body.decorationItems === 'string' ? body.decorationItems : JSON.stringify(body.decorationItems || []),
        liveCounterCharge: body.liveCounterCharge || 0,
        otherCharges: body.otherCharges || 0,
        otherChargesNote: body.otherChargesNote || "",
        extraNotes: body.extraNotes || "",
        terms: body.terms,
        showPricingTotal: body.showPricingTotal !== undefined ? body.showPricingTotal : true,
        status: body.status,
        days: {
          create: (body.days || []).map((day: {
            date: string;
            sessions: { time: string; guests: number; ratePerPerson: number; items: { foodItemId?: number; customName?: string; customCategoryName?: string; orderIndex: number }[] }[];
          }) => ({
            date: day.date,
            sessions: {
              create: (day.sessions || []).map((session) => ({
                time: session.time,
                guests: session.guests || 0,
                ratePerPerson: session.ratePerPerson || 0,
              })),
            },
          })),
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

    return NextResponse.json(fullQuotation);
  } catch (error) {
    console.error("Failed to update quotation:", error);
    return NextResponse.json({ error: "Failed to update quotation" }, { status: 500 });
  }
}

// DELETE quotation
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const qId = parseInt(id);
    // Cascade deletes handle days -> sessions -> items
    await prisma.quotationDay.deleteMany({ where: { quotationId: qId } });
    await prisma.quotation.delete({ where: { id: qId } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete quotation" }, { status: 500 });
  }
}
