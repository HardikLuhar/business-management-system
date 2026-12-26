import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";

// GET all food items (with search and category filter)
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("catering_menu");
  if (!mod.ok) return mod.response;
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

// POST - create food item (Admin/NormalUser)
export async function POST(request: Request) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("catering_menu");
  if (!mod.ok) return mod.response;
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
