import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { computeBillDues, roundCurrency } from "@/lib/billCalculations";
import { normalizePhone } from "@/lib/clientMatching";
import { requirePermission } from "@/lib/rbac";
import { requireModule } from "@/lib/modules";
import { writeAuditLog, computeChanges } from "@/lib/auditLog";

// GET - customer profile with quotations, bills, payments, events placeholder, and pending dues
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("read", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("customers");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const clientId = parseInt(id, 10);
    if (Number.isNaN(clientId)) {
      return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
    }

    const client = await prisma.client.findUnique({
      where: { id: clientId },
      include: {
        quotations: {
          where: { deletedAt: null },
          include: {
            business: { select: { id: true, name: true, slug: true } },
            days: {
              include: { sessions: { select: { time: true, guests: true, ratePerPerson: true } } },
              orderBy: { date: "asc" },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        bills: {
          where: { deletedAt: null },
          include: {
            business: { select: { id: true, name: true, slug: true } },
            payments: {
              where: { deletedAt: null },
              orderBy: { paymentDate: "desc" },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        cateringEvents: {
          where: { deletedAt: null },
          include: {
            business: { select: { id: true, name: true, slug: true } },
            days: { orderBy: { date: "asc" }, select: { date: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        farmhouseQuotations: {
          where: { deletedAt: null },
          include: {
            business: { select: { id: true, name: true, slug: true } },
            property: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        farmhouseEvents: {
          where: { deletedAt: null },
          include: {
            business: { select: { id: true, name: true, slug: true } },
            property: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!client) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    let totalBilled = 0;
    let totalPaid = 0;
    let pendingDues = 0;

    const bills = client.bills.map((b) => {
      const dues = computeBillDues({
        finalAmount: b.finalAmount,
        lessAdvance: b.lessAdvance,
        payments: b.payments,
      });
      totalBilled = roundCurrency(totalBilled + b.finalAmount);
      totalPaid = roundCurrency(totalPaid + dues.paidAmount);
      pendingDues = roundCurrency(pendingDues + dues.pendingAmount);
      return {
        ...b,
        ...dues,
      };
    });

    const payments = client.bills
      .flatMap((b) =>
        b.payments.map((p) => ({
          id: p.id,
          billId: b.id,
          billNumber: b.billNumber,
          business: b.business,
          paymentDate: p.paymentDate,
          amount: p.amount,
          paymentMethod: p.paymentMethod,
          referenceNumber: p.referenceNumber,
          notes: p.notes,
        }))
      )
      .sort((a, b) => (a.paymentDate < b.paymentDate ? 1 : -1));

    return NextResponse.json({
      client: {
        id: client.id,
        name: client.name,
        contact: client.contact,
        altContact: client.altContact,
        email: client.email,
        address: client.address,
        notes: client.notes,
        createdAt: client.createdAt,
        updatedAt: client.updatedAt,
      },
      summary: {
        totalQuotations: client.quotations.length,
        totalBills: bills.length,
        totalPayments: payments.length,
        totalBilled,
        totalPaid,
        pendingDues,
      },
      quotations: client.quotations,
      bills,
      payments,
      events: [
        ...client.cateringEvents.map((ev) => ({
          id: ev.id,
          label: `${ev.eventNumber}${ev.eventType ? ` — ${ev.eventType}` : ""}`,
          date: ev.days[0]?.date || "",
          status: ev.status,
          href: `/catering-events/${ev.id}`,
          business: ev.business,
        })),
        ...client.farmhouseEvents.map((ev) => ({
          id: ev.id,
          label: `${ev.eventNumber} — ${ev.property.name}`,
          date: ev.checkInDate,
          status: ev.status,
          href: `/farmhouse/events/${ev.id}`,
          business: ev.business,
        })),
      ],
    });
  } catch (error) {
    console.error("[Client Profile] GET error:", error);
    return NextResponse.json({ error: "Failed to load customer profile" }, { status: 500 });
  }
}

// PUT - edit customer details (warns on duplicate phone unless forceSave is passed)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("customers");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const clientId = parseInt(id, 10);
    if (Number.isNaN(clientId)) {
      return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
    }

    const existing = await prisma.client.findUnique({ where: { id: clientId } });
    if (!existing) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : existing.name;
    if (!name) {
      return NextResponse.json({ error: "Customer name is required." }, { status: 400 });
    }

    const contact = typeof body.contact === "string" ? body.contact.trim() : existing.contact;
    const altContact =
      body.altContact !== undefined
        ? typeof body.altContact === "string" && body.altContact.trim()
          ? body.altContact.trim()
          : null
        : existing.altContact;
    const email =
      body.email !== undefined
        ? typeof body.email === "string" && body.email.trim()
          ? body.email.trim()
          : null
        : existing.email;
    const address = typeof body.address === "string" ? body.address.trim() : existing.address;
    const notes = typeof body.notes === "string" ? body.notes.trim() : existing.notes;

    const norm = normalizePhone(contact);
    if (norm && !body.forceSave) {
      const others = await prisma.client.findMany({
        where: { id: { not: clientId } },
        select: { id: true, name: true, contact: true },
      });
      const dup = others.find((c) => normalizePhone(c.contact) === norm);
      if (dup) {
        return NextResponse.json(
          {
            error: `Phone ${contact} is already used by "${dup.name}" (#${dup.id}).`,
            code: "PHONE_EXISTS",
            existingClient: dup,
          },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.client.update({
      where: { id: clientId },
      data: { name, contact, altContact, email, address, notes },
    });

    const changes = computeChanges(
      existing as unknown as Record<string, unknown>,
      updated as unknown as Record<string, unknown>,
      ["name", "contact", "altContact", "email", "address", "notes"]
    );
    await writeAuditLog({
      entityType: "Client",
      entityId: clientId,
      action: "UPDATE",
      description: `Updated customer "${updated.name}" (#${clientId})`,
      changes,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("[Client] PUT error:", error);
    return NextResponse.json({ error: "Failed to update customer" }, { status: 500 });
  }
}

// DELETE - Admin only, strictly blocked if the customer has ANY linked records
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("delete:any", request);
  if (!perm.ok) return perm.response;
  const mod = await requireModule("customers");
  if (!mod.ok) return mod.response;

  try {
    const { id } = await params;
    const clientId = parseInt(id, 10);
    if (Number.isNaN(clientId)) {
      return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
    }

    const existing = await prisma.client.findUnique({
      where: { id: clientId },
      include: {
        _count: {
          select: {
            quotations: true,
            bills: true,
            cateringEvents: true,
            farmhouseQuotations: true,
            farmhouseEvents: true,
          },
        },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const totalQuotes = existing._count.quotations + existing._count.farmhouseQuotations;
    const totalEvents = existing._count.cateringEvents + existing._count.farmhouseEvents;

    if (totalQuotes > 0 || existing._count.bills > 0 || totalEvents > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete "${existing.name}" because they have ${totalQuotes} quotation(s), ${existing._count.bills} bill(s), and ${totalEvents} event(s).`,
        },
        { status: 409 }
      );
    }

    await prisma.client.delete({ where: { id: clientId } });
    await writeAuditLog({
      entityType: "Client",
      entityId: clientId,
      action: "DELETE",
      description: `Deleted customer "${existing.name}" (no linked records)`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Client] DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete customer" }, { status: 500 });
  }
}
