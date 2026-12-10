import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// GET - booked event dates and guest counts for a given month (?month=YYYY-MM)
export async function GET(request: NextRequest) {
  try {
    const month = request.nextUrl.searchParams.get("month") || new Date().toISOString().slice(0, 7);

    const days = await prisma.quotationDay.findMany({
      where: {
        date: { startsWith: month },
        quotation: { deletedAt: null },
      },
      include: {
        quotation: {
          select: {
            id: true,
            quotationNumber: true,
            eventType: true,
            venue: true,
            status: true,
            client: { select: { name: true, contact: true } },
          },
        },
        sessions: {
          select: {
            time: true,
            guests: true,
            ratePerPerson: true,
          },
        },
      },
      orderBy: { date: "asc" },
    });

    const events = days.map((d) => {
      const totalGuests = d.sessions.reduce((sum, s) => sum + s.guests, 0);
      return {
        id: d.id,
        date: d.date,
        quotationId: d.quotation.id,
        quotationNumber: d.quotation.quotationNumber,
        clientName: d.quotation.client.name,
        clientContact: d.quotation.client.contact,
        eventType: d.quotation.eventType,
        venue: d.quotation.venue,
        status: d.quotation.status,
        totalGuests,
        sessions: d.sessions,
      };
    });

    return NextResponse.json({ month, events });
  } catch (error) {
    console.error("Failed to fetch calendar events:", error);
    return NextResponse.json({ error: "Failed to fetch calendar events" }, { status: 500 });
  }
}
