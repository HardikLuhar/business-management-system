import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { normalizePhone, resolveClient } from "@/lib/clientMatching";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";
import { writeAuditLog } from "@/lib/auditLog";

// GET clients (search by name, phone, normalised phone, email, or address)
// Optional ?checkPhone=...&excludeId=... returns exact normalised phone matches for live warning.
export async function GET(request: NextRequest) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("customers");
  if (!mod.ok) return mod.response;

  try {
    const checkPhone = request.nextUrl.searchParams.get("checkPhone");
    if (checkPhone !== null) {
      const norm = normalizePhone(checkPhone);
      const excludeId = parseInt(request.nextUrl.searchParams.get("excludeId") || "0", 10);
      if (!norm) return NextResponse.json({ matches: [] });
      const all = await prisma.client.findMany({
        select: { id: true, name: true, contact: true, address: true },
        orderBy: { name: "asc" },
      });
      const matches = all.filter((c) => c.id !== excludeId && normalizePhone(c.contact) === norm);
      return NextResponse.json({ matches });
    }

    const search = (request.nextUrl.searchParams.get("search") || "").trim();
    const all = request.nextUrl.searchParams.get("all") === "true";

    const clients = await prisma.client.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        contact: true,
        altContact: true,
        email: true,
        address: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            quotations: true,
            bills: true,
          },
        },
      },
      ...(search ? {} : all ? {} : { take: 50 }),
    });

    if (!search) {
      return NextResponse.json(clients);
    }

    const qLower = search.toLowerCase();
    const qPhone = normalizePhone(search);

    const filtered = clients.filter((c) => {
      if (c.name.toLowerCase().includes(qLower)) return true;
      if (c.contact.toLowerCase().includes(qLower)) return true;
      if ((c.altContact || "").toLowerCase().includes(qLower)) return true;
      if ((c.email || "").toLowerCase().includes(qLower)) return true;
      if (c.address.toLowerCase().includes(qLower)) return true;
      if (qPhone && (normalizePhone(c.contact).includes(qPhone) || normalizePhone(c.altContact).includes(qPhone))) {
        return true;
      }
      return false;
    });

    return NextResponse.json(all ? filtered : filtered.slice(0, 50));
  } catch {
    return NextResponse.json({ error: "Failed to fetch clients" }, { status: 500 });
  }
}

// POST - create client using strict phone matching rules (never silently merge/overwrite)
export async function POST(request: Request) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("customers");
  if (!mod.ok) return mod.response;

  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const contact = typeof body.contact === "string" ? body.contact.trim() : "";
    const altContact = typeof body.altContact === "string" && body.altContact.trim() ? body.altContact.trim() : null;
    const email = typeof body.email === "string" && body.email.trim() ? body.email.trim() : null;
    const address = typeof body.address === "string" ? body.address.trim() : "";
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";

    // Direct create from Customers page (after user saw any phone warning)
    if (body.directCreate) {
      if (!name) {
        return NextResponse.json({ error: "Customer name is required." }, { status: 400 });
      }
      const created = await prisma.client.create({
        data: { name, contact, altContact, email, address, notes },
      });
      await writeAuditLog({
        entityType: "Client",
        entityId: created.id,
        action: "CREATE",
        description: `Created customer "${created.name}"${created.contact ? ` (${created.contact})` : ""}`,
        userId: perm.session.uid,
        username: perm.session.sub,
      });
      return NextResponse.json(created, { status: 201 });
    }

    const result = await resolveClient({
      name,
      contact,
      address,
      resolution: body.clientResolution || (body.createNew ? "create_new" : null),
      contextLabel: "Customers page",
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.error,
          code: result.code,
          existingClient: result.existingClient,
          incoming: result.incoming,
        },
        { status: result.status }
      );
    }

    // Store extra optional fields when a new client was created
    if (result.created && (altContact || email || notes)) {
      const updated = await prisma.client.update({
        where: { id: result.clientId },
        data: { altContact, email, notes },
      });
      return NextResponse.json(updated, { status: 201 });
    }

    return NextResponse.json(result.client, { status: result.created ? 201 : 200 });
  } catch {
    return NextResponse.json({ error: "Failed to create client" }, { status: 500 });
  }
}
