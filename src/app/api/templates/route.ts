import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// GET all menu templates
export async function GET() {
  try {
    const templates = await prisma.menuTemplate.findMany({
      include: {
        items: {
          include: { foodItem: { include: { category: true, subCategory: true } } },
          orderBy: { orderIndex: "asc" },
        },
      },
      orderBy: { name: "asc" },
    });
    return NextResponse.json(templates);
  } catch {
    return NextResponse.json({ error: "Failed to fetch templates" }, { status: 500 });
  }
}

// POST - create template
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const template = await prisma.menuTemplate.create({
      data: {
        name: body.name,
        items: {
          create: (body.items || []).map((item: { foodItemId: number; orderIndex: number }) => ({
            foodItemId: item.foodItemId,
            orderIndex: item.orderIndex,
          })),
        },
      },
      include: {
        items: { include: { foodItem: true }, orderBy: { orderIndex: "asc" } },
      },
    });
    return NextResponse.json(template, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create template" }, { status: 500 });
  }
}
