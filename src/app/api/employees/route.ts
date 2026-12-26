import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";

// GET - fetch all employees with optional search and status filter
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("employees");
  if (!mod.ok) return mod.response;
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get("search");
    const status = searchParams.get("status");

    const whereClause: Record<string, unknown> = {};

    if (search) {
      whereClause.name = { contains: search };
    }

    if (status && status !== "all") {
      whereClause.status = status;
    }

    const employees = await prisma.employee.findMany({
      where: whereClause,
      orderBy: { name: "asc" },
    });

    return NextResponse.json(employees);
  } catch (error) {
    console.error("Failed to fetch employees:", error);
    return NextResponse.json(
      { error: "Failed to fetch employees" },
      { status: 500 }
    );
  }
}

// POST - create a new employee (Admin/NormalUser)
export async function POST(request: NextRequest) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("employees");
  if (!mod.ok) return mod.response;
  try {
    const body = await request.json();

    if (!body.name || body.name.trim() === "") {
      return NextResponse.json(
        { error: "Employee name is required" },
        { status: 400 }
      );
    }

    if (body.monthlySalary !== undefined && body.monthlySalary < 0) {
      return NextResponse.json(
        { error: "Monthly salary cannot be negative" },
        { status: 400 }
      );
    }

    const employee = await prisma.employee.create({
      data: {
        name: body.name.trim(),
        role: typeof body.role === "string" ? body.role.trim() : "",
        mobile: body.mobile || "",
        address: body.address || "",
        joiningDate: body.joiningDate || "",
        monthlySalary: body.monthlySalary || 0,
        status: body.status || "Active",
      },
    });

    return NextResponse.json(employee, { status: 201 });
  } catch (error) {
    console.error("Failed to create employee:", error);
    return NextResponse.json(
      { error: "Failed to create employee" },
      { status: 500 }
    );
  }
}
