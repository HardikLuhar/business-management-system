import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auditLog";
import { requirePermission } from "@/lib/rbac";

// DELETE - soft-delete a part payment (Admin only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; paymentId: string }> }
) {
  const perm = await requirePermission("delete:any", request);
  if (!perm.ok) return perm.response;
  try {
    const { id, paymentId } = await params;
    const billId = parseInt(id, 10);
    const pId = parseInt(paymentId, 10);

    const payment = await prisma.billPayment.findUnique({ where: { id: pId } });
    if (!payment || payment.billId !== billId || payment.deletedAt) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    await prisma.billPayment.update({
      where: { id: pId },
      data: { deletedAt: new Date() },
    });

    await writeAuditLog({
      entityType: "BillPayment",
      entityId: pId,
      action: "DELETE",
      description: `Deleted (soft) payment of ₹${payment.amount} from Bill #${billId}`,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete payment" }, { status: 500 });
  }
}
