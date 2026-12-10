import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// GET all quotations (with search & filter)
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortDir = searchParams.get("sortDir") || "desc";

    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { quotationNumber: { contains: search } },
        { client: { name: { contains: search } } },
        { venue: { contains: search } },
      ];
    }

    if (status) {
      where.status = status;
    }

    const quotations = await prisma.quotation.findMany({
      where: {
        ...where,
        deletedAt: null, // Only show active (non-deleted) quotations
      },
      include: {
        client: true,
        days: {
          include: {
            sessions: {
              include: {
                _count: { select: { items: true } },
              },
            },
          },
        },
      },
      orderBy: { [sortBy]: sortDir },
    });

    return NextResponse.json(quotations);
  } catch {
    return NextResponse.json({ error: "Failed to fetch quotations" }, { status: 500 });
  }
}

// POST - create a new quotation
export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Generate quotation number: TC-YYYYMMDD-NNN
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "");
    const countToday = await prisma.quotation.count({
      where: {
        quotationNumber: { startsWith: `TC-${dateStr}` },
      },
    });
    const quotationNumber = `TC-${dateStr}-${String(countToday + 1).padStart(3, "0")}`;

    // Find or create client
    let clientId = body.clientId;
    if (!clientId && body.clientName) {
      const existingClient = await prisma.client.findFirst({
        where: { name: body.clientName },
      });
      if (existingClient) {
        clientId = existingClient.id;
        // Update client info
        await prisma.client.update({
          where: { id: clientId },
          data: {
            contact: body.clientContact || existingClient.contact,
            address: body.clientAddress || existingClient.address,
          },
        });
      } else {
        const newClient = await prisma.client.create({
          data: {
            name: body.clientName,
            contact: body.clientContact || "",
            address: body.clientAddress || "",
          },
        });
        clientId = newClient.id;
      }
    }

    // Create quotation with days and sessions (without items)
    const quotation = await prisma.quotation.create({
      data: {
        quotationNumber,
        quotationType: body.quotationType || "Catering + Decoration",
        clientId,
        venue: body.venue || "",
        eventAddress: body.eventAddress || "",
        eventType: body.eventType || "",
        notes: body.notes || "",
        decorationCharge: body.decorationCharge || 0,
        decorationItems: typeof body.decorationItems === 'string' ? body.decorationItems : JSON.stringify(body.decorationItems || []),
        liveCounterCharge: body.liveCounterCharge || 0,
        otherCharges: body.otherCharges || 0,
        otherChargesNote: body.otherChargesNote || "",
        extraNotes: body.extraNotes || "",
        terms: body.terms || "",
        showPricingTotal: body.showPricingTotal !== undefined ? body.showPricingTotal : true,
        isDirectTotal: Boolean(body.isDirectTotal),
        directTotal: Number(body.directTotal) || 0,
        status: body.status || "Draft",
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
      where: { id: quotation.id },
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

    return NextResponse.json(fullQuotation, { status: 201 });
  } catch (error) {
    console.error("Failed to create quotation:", error);
    return NextResponse.json({ error: "Failed to create quotation" }, { status: 500 });
  }
}
