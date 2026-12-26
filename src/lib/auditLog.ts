import { prisma } from "./prisma";
import { getCurrentSession } from "./auth";

export type AuditEntityType =
  | "Bill"
  | "BillPayment"
  | "Quotation"
  | "CashBookEntry"
  | "Employee"
  | "AdminAuth"
  | "Client"
  | "User"
  | "AppConfig"
  | "CateringEvent"
  | "FarmhouseProperty"
  | "FarmhouseQuotation"
  | "FarmhouseEvent"
  | "SecurityDeposit"
  | "PropertyBlockedDate";

type Action = "CREATE" | "UPDATE" | "DELETE" | "RESTORE";

interface AuditOptions {
  entityType: AuditEntityType;
  entityId: number;
  action: Action;
  description?: string;
  changes?: Record<string, { old: unknown; new: unknown }>;
  userId?: number | null;
  username?: string | null;
}

/**
 * Writes an audit log entry for financial/security changes, automatically
 * recording which user performed the action. Never throws.
 */
export async function writeAuditLog(options: AuditOptions): Promise<void> {
  try {
    let userId = options.userId ?? null;
    let username = options.username ?? null;

    if (userId === null && username === null) {
      try {
        const session = await getCurrentSession();
        if (session) {
          userId = session.uid;
          username = session.sub;
        }
      } catch {
        /* outside request context (e.g. cron) */
      }
    }

    await prisma.auditLog.create({
      data: {
        entityType: options.entityType,
        entityId: options.entityId,
        action: options.action,
        description: options.description || "",
        changes: JSON.stringify(options.changes || {}),
        userId,
        username,
      },
    });
  } catch (err) {
    console.error("[AuditLog] Failed to write audit log:", err);
  }
}

/**
 * Computes the diff between two objects for audit logging.
 * Only includes fields that actually changed.
 */
export function computeChanges(
  oldData: Record<string, unknown>,
  newData: Record<string, unknown>,
  fields: string[]
): Record<string, { old: unknown; new: unknown }> {
  const changes: Record<string, { old: unknown; new: unknown }> = {};
  for (const field of fields) {
    const oldVal = oldData[field];
    const newVal = newData[field];
    if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      changes[field] = { old: oldVal, new: newVal };
    }
  }
  return changes;
}
