import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { normalizePhone } from "@/lib/clientMatching";
import { requirePermission } from "@/lib/rbac";

// GET - read-only audit of possible duplicate or already-merged customer records (Admin/Owner only).
// Never mutates or merges any existing data.
export async function GET(request: NextRequest) {
  const perm = await requirePermission("reports:view", request);
  if (!perm.ok) return perm.response;
  try {
    const [clients, unlinkedBillCount] = await Promise.all([
      prisma.client.findMany({
        include: {
          quotations: {
            where: { deletedAt: null },
            select: {
              id: true,
              quotationNumber: true,
              businessId: true,
              eventAddress: true,
              venue: true,
              createdAt: true,
            },
            orderBy: { createdAt: "desc" },
          },
          bills: {
            where: { deletedAt: null },
            select: {
              id: true,
              billNumber: true,
              businessId: true,
              customerName: true,
              customerAddress: true,
            },
          },
        },
        orderBy: { name: "asc" },
      }),
      prisma.bill.count({ where: { deletedAt: null, clientId: null } }),
    ]);

    // 1. Groups with same non-empty normalised phone
    const byPhone = new Map<string, typeof clients>();
    for (const c of clients) {
      const p = normalizePhone(c.contact);
      if (!p) continue;
      const list = byPhone.get(p) || [];
      list.push(c);
      byPhone.set(p, list);
    }
    const duplicatePhones = Array.from(byPhone.entries())
      .filter(([, list]) => list.length > 1)
      .map(([normalizedPhone, list]) => ({
        normalizedPhone,
        clients: list.map((c) => ({
          id: c.id,
          name: c.name,
          contact: c.contact,
          address: c.address,
          quotationCount: c.quotations.length,
          billCount: c.bills.length,
        })),
      }));

    // 2. Groups with same trimmed, case-insensitive name
    const byName = new Map<string, typeof clients>();
    for (const c of clients) {
      const key = c.name.trim().toLowerCase();
      if (!key) continue;
      const list = byName.get(key) || [];
      list.push(c);
      byName.set(key, list);
    }
    const duplicateNames = Array.from(byName.entries())
      .filter(([, list]) => list.length > 1)
      .map(([normalizedName, list]) => ({
        normalizedName,
        clients: list.map((c) => ({
          id: c.id,
          name: c.name,
          contact: c.contact,
          address: c.address,
          quotationCount: c.quotations.length,
          billCount: c.bills.length,
        })),
      }));

    // 3. Signs of possibly already-merged records (single client referenced by quotations/bills
    //    with differing customer names or distinct event addresses)
    const possibleMerged = clients
      .map((c) => {
        const distinctAddresses = Array.from(
          new Set(
            c.quotations
              .map((q) => (q.eventAddress || "").trim())
              .filter(Boolean)
          )
        );
        const distinctBillNames = Array.from(
          new Set(
            c.bills
              .map((b) => (b.customerName || "").trim())
              .filter((n) => n && n.toLowerCase() !== c.name.trim().toLowerCase())
          )
        );
        const hasMultipleAddresses = c.quotations.length > 1 && distinctAddresses.length > 1;
        const hasDifferentBillNames = distinctBillNames.length > 0;
        if (!hasMultipleAddresses && !hasDifferentBillNames) return null;
        return {
          id: c.id,
          name: c.name,
          contact: c.contact,
          address: c.address,
          quotationCount: c.quotations.length,
          billCount: c.bills.length,
          distinctAddresses,
          distinctBillNames,
          quotations: c.quotations.map((q) => ({
            id: q.id,
            quotationNumber: q.quotationNumber,
            eventAddress: q.eventAddress,
            venue: q.venue,
          })),
        };
      })
      .filter(Boolean);

    return NextResponse.json({
      totalClients: clients.length,
      unlinkedBillCount,
      duplicatePhones,
      duplicateNames,
      possibleMerged,
    });
  } catch (error) {
    console.error("Failed to audit clients:", error);
    return NextResponse.json({ error: "Failed to audit clients" }, { status: 500 });
  }
}
