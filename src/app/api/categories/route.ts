import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";

// GET all categories (ordered) with sub-categories
export async function GET() {
  const perm = await requirePermission("read");
  if (!perm.ok) return perm.response;
  const mod = await requireModule("catering_menu");
  if (!mod.ok) return mod.response;
  try {
    const categories = await prisma.category.findMany({
      orderBy: { orderIndex: "asc" },
      include: {
        _count: { select: { foodItems: true } },
        subCategories: {
          orderBy: { orderIndex: "asc" },
          include: {
            _count: { select: { foodItems: true } },
          },
        },
      },
    });
    return NextResponse.json(categories);
  } catch {
    return NextResponse.json({ error: "Failed to fetch categories" }, { status: 500 });
  }
}

// POST - create a category (Admin/NormalUser)
export async function POST(request: Request) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("catering_menu");
  if (!mod.ok) return mod.response;
  try {
    const body = await request.json();
    const maxOrder = await prisma.category.aggregate({ _max: { orderIndex: true } });
    const nextOrder = (maxOrder._max.orderIndex ?? -1) + 1;

    const category = await prisma.category.create({
      data: {
        name: body.name,
        orderIndex: nextOrder,
      },
    });
    return NextResponse.json(category, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}

// PUT - reorder categories (Admin/NormalUser)
export async function PUT(request: Request) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("catering_menu");
  if (!mod.ok) return mod.response;
  try {
    const body = await request.json();
    // body.orders = [{ id: 1, orderIndex: 0 }, { id: 2, orderIndex: 1 }, ...]
    if (body.orders && Array.isArray(body.orders)) {
      for (const item of body.orders) {
        await prisma.category.update({
          where: { id: item.id },
          data: { orderIndex: item.orderIndex },
        });
      }
      return NextResponse.json({ success: true });
    }

    // Single category update
    if (body.id && body.name !== undefined) {
      const updated = await prisma.category.update({
        where: { id: body.id },
        data: { name: body.name },
      });
      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}
