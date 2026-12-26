import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";

// GET - fetch salary advances with optional employee and month filter
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  try {
    const searchParams = request.nextUrl.searchParams;
    const employeeId = searchParams.get("employeeId");
    const month = searchParams.get("month"); // YYYY-MM

    const whereClause: Record<string, unknown> = {};

    if (employeeId) {
      whereClause.employeeId = parseInt(employeeId);
    }

    if (month) {
      // Filter by month: date starts with YYYY-MM
      whereClause.date = { startsWith: month };
    }

    const advances = await prisma.salaryAdvance.findMany({
      where: whereClause,
      include: {
        employee: {
          select: { id: true, name: true },
        },
      },
      orderBy: { date: "desc" },
    });

    return NextResponse.json(advances);
  } catch (error) {
    console.error("Failed to fetch salary advances:", error);
    return NextResponse.json(
      { error: "Failed to fetch salary advances" },
      { status: 500 }
    );
  }
}

// POST - create a salary advance (Admin/NormalUser)
export async function POST(request: NextRequest) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  try {
    const body = await request.json();

    if (!body.employeeId) {
      return NextResponse.json(
        { error: "Employee is required" },
        { status: 400 }
      );
    }

    if (!body.date) {
      return NextResponse.json(
        { error: "Date is required" },
        { status: 400 }
      );
    }

    if (!body.amount || body.amount <= 0) {
      return NextResponse.json(
        { error: "Amount must be greater than zero" },
        { status: 400 }
      );
    }

    const advance = await prisma.salaryAdvance.create({
      data: {
        employeeId: body.employeeId,
        date: body.date,
        amount: body.amount,
        notes: body.notes || "",
      },
      include: {
        employee: {
          select: { id: true, name: true },
        },
      },
    });

    return NextResponse.json(advance, { status: 201 });
  } catch (error) {
    console.error("Failed to create salary advance:", error);
    return NextResponse.json(
      { error: "Failed to create salary advance" },
      { status: 500 }
    );
  }
}
