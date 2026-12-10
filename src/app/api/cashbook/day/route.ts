import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// GET - fetch CashBookDay record with entries for a given date
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const date = searchParams.get("date");

    if (!date) {
      return NextResponse.json(
        { error: "Date parameter is required" },
        { status: 400 }
      );
    }

    // Find or create the CashBookDay for this date
    let day = await prisma.cashBookDay.findUnique({
      where: { date },
      include: {
        entries: {
          where: { deletedAt: null },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!day) {
      day = await prisma.cashBookDay.create({
        data: { date },
        include: {
          entries: {
            where: { deletedAt: null },
            orderBy: { createdAt: "asc" },
          },
        },
      });
    }

    return NextResponse.json(day);
  } catch (error) {
    console.error("Failed to fetch cash book day:", error);
    return NextResponse.json(
      { error: "Failed to fetch cash book day" },
      { status: 500 }
    );
  }
}
