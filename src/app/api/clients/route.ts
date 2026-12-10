import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// GET clients (with search)
export async function GET(request: NextRequest) {
  try {
    const search = request.nextUrl.searchParams.get("search") || "";
    const where = search
      ? {
          OR: [
            { name: { contains: search } },
            { contact: { contains: search } },
          ],
        }
      : {};

    const clients = await prisma.client.findMany({
      where,
      orderBy: { name: "asc" },
      take: 50,
    });
    return NextResponse.json(clients);
  } catch {
    return NextResponse.json({ error: "Failed to fetch clients" }, { status: 500 });
  }
}

// POST - create client
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const client = await prisma.client.create({
      data: {
        name: body.name,
        contact: body.contact || "",
        altContact: body.altContact || null,
        address: body.address || "",
      },
    });
    return NextResponse.json(client, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create client" }, { status: 500 });
  }
}
