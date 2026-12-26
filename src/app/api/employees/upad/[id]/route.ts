import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";

// PUT - update a salary advance (Admin/NormalUser)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const advanceId = parseInt(id);
    const body = await request.json();

    const existing = await prisma.salaryAdvance.findUnique({
      where: { id: advanceId },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Salary advance not found" },
        { status: 404 }
      );
    }

    if (body.amount !== undefined && body.amount <= 0) {
      return NextResponse.json(
        { error: "Amount must be greater than zero" },
        { status: 400 }
      );
    }

    const advance = await prisma.salaryAdvance.update({
      where: { id: advanceId },
      data: {
        employeeId: body.employeeId ?? existing.employeeId,
        date: body.date ?? existing.date,
        amount: body.amount ?? existing.amount,
        notes: body.notes ?? existing.notes,
      },
      include: {
        employee: {
          select: { id: true, name: true },
        },
      },
    });

    return NextResponse.json(advance);
  } catch (error) {
    console.error("Failed to update salary advance:", error);
    return NextResponse.json(
      { error: "Failed to update salary advance" },
      { status: 500 }
    );
  }
}

// DELETE - delete a salary advance (Admin only)
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("delete:any", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const advanceId = parseInt(id);

    const existing = await prisma.salaryAdvance.findUnique({
      where: { id: advanceId },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Salary advance not found" },
        { status: 404 }
      );
    }

    await prisma.salaryAdvance.delete({
      where: { id: advanceId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete salary advance:", error);
    return NextResponse.json(
      { error: "Failed to delete salary advance" },
      { status: 500 }
    );
  }
}
