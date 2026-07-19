import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// GET all food items (with search and category filter)
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get("search") || "";
    const categoryId = searchParams.get("categoryId");
    const activeOnly = searchParams.get("activeOnly") === "true";

    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { gujaratiName: { contains: search } },
        { englishName: { contains: search } },
      ];
    }

    if (categoryId) {
      where.categoryId = parseInt(categoryId);
    }

    if (activeOnly) {
      where.isActive = true;
    }

    const foodItems = await prisma.foodItem.findMany({
      where,
      include: { category: true, subCategory: true },
      orderBy: [{ category: { orderIndex: "asc" } }, { subCategory: { orderIndex: "asc" } }, { gujaratiName: "asc" }],
    });

    return NextResponse.json(foodItems);
  } catch {
    return NextResponse.json({ error: "Failed to fetch food items" }, { status: 500 });
  }
}

// POST - create food item
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const foodItem = await prisma.foodItem.create({
      data: {
        gujaratiName: body.gujaratiName,
        englishName: body.englishName || null,
        categoryId: parseInt(body.categoryId),
        subCategoryId: body.subCategoryId ? parseInt(body.subCategoryId) : null,
        isActive: body.isActive ?? true,
      },
      include: { category: true, subCategory: true },
    });
    return NextResponse.json(foodItem, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create food item" }, { status: 500 });
  }
}
