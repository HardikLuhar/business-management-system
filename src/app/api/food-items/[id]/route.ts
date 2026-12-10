import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// PUT - update food item
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

// DELETE food item
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.foodItem.delete({ where: { id: parseInt(id) } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete food item" }, { status: 500 });
  }
}
