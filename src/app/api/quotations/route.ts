import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { resolveClient } from "@/lib/clientMatching";
import { resolveBusiness } from "@/lib/business";
import { writeAuditLog } from "@/lib/auditLog";
import { requirePermission } from "@/lib/rbac";
import { requireBusinessModule } from "@/lib/modules";
import { resolveOptionalDocNumber } from "@/lib/optionalNumber";

// GET all quotations for the active business (with search & filter)
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  try {
    const business = await resolveBusiness(request);
    if (!business) {
      return NextResponse.json({ error: "Invalid business" }, { status: 400 });
    }
    const mod = await requireBusinessModule(request, business.id, "quotations");
    if (!mod.ok) return mod.response;

    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortDir = searchParams.get("sortDir") || "desc";

    const where: Record<string, unknown> = {
      businessId: business.id,
      deletedAt: null,
    };

    if (search) {
      where.OR = [
        { quotationNumber: { contains: search } },
        { client: { name: { contains: search } } },
        { client: { contact: { contains: search } } },
        { venue: { contains: search } },
      ];
    }

    if (status) {
      where.status = status;
    }

    const quotations = await prisma.quotation.findMany({
      where,
      include: {
        client: true,
        business: { select: { id: true, name: true, slug: true } },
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

// POST - create a new quotation using phone-based customer matching and active business number series
export async function POST(request: NextRequest) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  try {
    const body = await request.json();

    const business = await resolveBusiness(request, body.businessId);
    if (!business) {
      return NextResponse.json({ error: "Invalid business" }, { status: 400 });
    }
    const mod = await requireBusinessModule(request, business.id, "quotations");
    if (!mod.ok) return mod.response;

    // Resolve customer using strict phone normalisation and conflict protection
    const clientResult = await resolveClient({
      clientId: body.clientId ? Number(body.clientId) : null,
      name: body.clientName || "",
      contact: body.clientContact || "",
      address: body.clientAddress || body.eventAddress || "",
      resolution: body.clientResolution || null,
      contextLabel: `${business.name} quotation`,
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

    const clientId = clientResult.clientId;
    const quotationNumber = resolveOptionalDocNumber(body.quotationNumber, "DRAFT-Q");
    const existingQ = await prisma.quotation.findUnique({
      where: { quotationNumber },
      select: { id: true },
    });
    if (existingQ) {
      return NextResponse.json(
        { error: "This quotation number already exists. Please use a different number." },
        { status: 409 }
      );
    }

    // Create quotation with days and sessions (without items)
    const quotation = await prisma.quotation.create({
      data: {
        businessId: business.id,
        quotationNumber,
        quotationType: body.quotationType || "Catering + Decoration",
        clientId,
        venue: body.venue || "",
        eventAddress: body.eventAddress || "",
        eventType: body.eventType || "",
        notes: body.notes || "",
        decorationCharge: body.decorationCharge || 0,
        decorationItems:
          typeof body.decorationItems === "string"
            ? body.decorationItems
            : JSON.stringify(body.decorationItems || []),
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

    await writeAuditLog({
      entityType: "Quotation",
      entityId: quotation.id,
      action: "CREATE",
      description: `Quotation ${quotation.quotationNumber} (${business.name}) created for ${clientResult.client.name}`,
    });

    // Fetch the complete quotation with all relations
    const fullQuotation = await prisma.quotation.findUnique({
      where: { id: quotation.id },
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

    return NextResponse.json(fullQuotation, { status: 201 });
  } catch (error) {
    console.error("Failed to create quotation:", error);
    return NextResponse.json({ error: "Failed to create quotation" }, { status: 500 });
  }
}
