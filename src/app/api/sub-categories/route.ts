import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// GET all sub-categories (optionally filtered by categoryId)
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const categoryId = searchParams.get("categoryId");

    const where: Record<string, unknown> = {};
    if (categoryId) {
      where.categoryId = parseInt(categoryId);
    }

    const subCategories = await prisma.subCategory.findMany({
      where,
      orderBy: [{ category: { orderIndex: "asc" } }, { orderIndex: "asc" }],
      include: {
        category: true,
        _count: { select: { foodItems: true } },
      },
    });
    return NextResponse.json(subCategories);
  } catch {
    return NextResponse.json({ error: "Failed to fetch sub-categories" }, { status: 500 });
  }
}

// POST - create a sub-category
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const maxOrder = await prisma.subCategory.aggregate({
      where: { categoryId: parseInt(body.categoryId) },
      _max: { orderIndex: true },
    });
    const nextOrder = (maxOrder._max.orderIndex ?? -1) + 1;

    const subCategory = await prisma.subCategory.create({
      data: {
        name: body.name,
        orderIndex: nextOrder,
        categoryId: parseInt(body.categoryId),
      },
      include: {
        category: true,
        _count: { select: { foodItems: true } },
      },
    });
    return NextResponse.json(subCategory, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create sub-category" }, { status: 500 });
  }
}

// PUT - update or reorder sub-categories
export async function PUT(request: Request) {
  try {
    const body = await request.json();

    // Reorder: body.orders = [{ id, orderIndex }, ...]
    if (body.orders && Array.isArray(body.orders)) {
      for (const item of body.orders) {
        await prisma.subCategory.update({
          where: { id: item.id },
          data: { orderIndex: item.orderIndex },
        });
      }
      return NextResponse.json({ success: true });
    }

    // Single update
    if (body.id && body.name !== undefined) {
      const updated = await prisma.subCategory.update({
        where: { id: body.id },
        data: { name: body.name },
        include: {
          category: true,
          _count: { select: { foodItems: true } },
        },
      });
      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}
