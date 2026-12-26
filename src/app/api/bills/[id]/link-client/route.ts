import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auditLog";
import { resolveClient } from "@/lib/clientMatching";
import { requirePermission } from "@/lib/rbac";

// PATCH - manually link an unlinked (or existing) bill to a Client record.
// Keeps customerName and customerAddress snapshot UNCHANGED so old bills print identically.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("daily:write", request);
  if (!perm.ok) return perm.response;
  try {
    const { id } = await params;
    const billId = parseInt(id, 10);
    if (Number.isNaN(billId)) {
      return NextResponse.json({ error: "Invalid bill ID" }, { status: 400 });
    }

    const bill = await prisma.bill.findUnique({ where: { id: billId } });
    if (!bill || bill.deletedAt) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    const body = await request.json();

    let targetClientId: number | null = null;
    let targetClientName = "";

    if (body.clientId && Number.isInteger(Number(body.clientId)) && Number(body.clientId) > 0) {
      const existing = await prisma.client.findUnique({
        where: { id: Number(body.clientId) },
      });
      if (!existing) {
        return NextResponse.json({ error: "Selected customer not found" }, { status: 404 });
      }
      targetClientId = existing.id;
      targetClientName = existing.name;
    } else if (body.createNew) {
      const resolved = await resolveClient({
        name: body.name || bill.customerName,
        contact: body.contact || "",
        address: body.address ?? bill.customerAddress,
        resolution: body.clientResolution || "create_new",
        contextLabel: `linking Bill ${bill.billNumber}`,
      });
      if (!resolved.ok) {
        return NextResponse.json(
          {
            error: resolved.error,
            code: resolved.code,
            existingClient: resolved.existingClient,
            incoming: resolved.incoming,
          },
          { status: resolved.status }
        );
      }
      targetClientId = resolved.clientId;
      targetClientName = resolved.client.name;
    } else {
      return NextResponse.json(
        { error: "Provide a clientId or set createNew to true" },
        { status: 400 }
      );
    }

    const updated = await prisma.bill.update({
      where: { id: billId },
      data: { clientId: targetClientId },
      include: {
        client: { select: { id: true, name: true, contact: true, address: true } },
      },
    });

    await writeAuditLog({
      entityType: "Bill",
      entityId: billId,
      action: "UPDATE",
      description: `Manually linked Bill ${bill.billNumber} to customer "${targetClientName}" (#${targetClientId}); printed snapshot preserved`,
      changes: { clientId: { old: bill.clientId, new: targetClientId } },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to link bill to client:", error);
    return NextResponse.json({ error: "Failed to link bill to customer" }, { status: 500 });
  }
}
