import { prisma } from "./prisma";

type EntityType = "Bill" | "BillPayment" | "Quotation" | "CashBookEntry" | "Employee" | "AdminAuth";
type Action = "CREATE" | "UPDATE" | "DELETE" | "RESTORE";

interface AuditOptions {
  entityType: EntityType;
  entityId: number;
  action: Action;
  description?: string;
  changes?: Record<string, { old: unknown; new: unknown }>;
}

/**
 * Writes an audit log entry for financial data changes.
 * Never throws — audit logging should not break the main operation.
 */
export async function writeAuditLog(options: AuditOptions): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        entityType: options.entityType,
        entityId: options.entityId,
        action: options.action,
        description: options.description || "",
        changes: JSON.stringify(options.changes || {}),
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
