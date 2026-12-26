import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";

// PUT - update food item (Admin/NormalUser)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const body = await request.json();
    const foodItem = await prisma.foodItem.update({
      where: { id: parseInt(id) },
      data: {
        gujaratiName: body.gujaratiName,
        englishName: body.englishName || null,
        categoryId: body.categoryId ? parseInt(body.categoryId) : undefined,
        subCategoryId: body.subCategoryId !== undefined
          ? (body.subCategoryId ? parseInt(body.subCategoryId) : null)
          : undefined,
        isActive: body.isActive,
      },
      include: { category: true, subCategory: true },
    });
    return NextResponse.json(foodItem);
  } catch {
    return NextResponse.json({ error: "Failed to update food item" }, { status: 500 });
  }
}

// DELETE food item (Admin only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("delete:any", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    await prisma.foodItem.delete({ where: { id: parseInt(id) } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete food item" }, { status: 500 });
  }
}
