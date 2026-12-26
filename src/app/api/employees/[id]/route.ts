import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";

// PUT - update an employee (Admin/NormalUser)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const employeeId = parseInt(id);
    const body = await request.json();

    if (body.name !== undefined && body.name.trim() === "") {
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

    const existing = await prisma.employee.findUnique({
      where: { id: employeeId },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Employee not found" },
        { status: 404 }
      );
    }

    const employee = await prisma.employee.update({
      where: { id: employeeId },
      data: {
        name: body.name !== undefined ? body.name.trim() : existing.name,
        role: body.role !== undefined ? (typeof body.role === "string" ? body.role.trim() : "") : existing.role,
        mobile: body.mobile ?? existing.mobile,
        address: body.address ?? existing.address,
        joiningDate: body.joiningDate ?? existing.joiningDate,
        monthlySalary: body.monthlySalary ?? existing.monthlySalary,
        status: body.status ?? existing.status,
      },
    });

    return NextResponse.json(employee);
  } catch (error) {
    console.error("Failed to update employee:", error);
    return NextResponse.json(
      { error: "Failed to update employee" },
      { status: 500 }
    );
  }
}

// DELETE - delete an employee (Admin only)
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("delete:any", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const employeeId = parseInt(id);

    const existing = await prisma.employee.findUnique({
      where: { id: employeeId },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Employee not found" },
        { status: 404 }
      );
    }

    await prisma.employee.delete({
      where: { id: employeeId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete employee:", error);
    return NextResponse.json(
      { error: "Failed to delete employee" },
      { status: 500 }
    );
  }
}
