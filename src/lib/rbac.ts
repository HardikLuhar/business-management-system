import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession, getSessionFromRequest, type SessionPayload, type UserRole } from "./auth";

export type Permission =
  | "read"            // View business records (Catering & Farmhouse)
  | "daily:write"     // Create/edit daily entries (quotations, bills, payments, cash book, clients, employees, menu, events)
  | "delete:any"      // Soft-delete or delete records
  | "reports:view"    // View & export financial reports and client duplicate audit
  | "settings:write"  // Update company settings, modules, capacity
  | "backup:view"     // View backup status widget
  | "backup:manage"   // Create, download, delete, connect/disconnect, settings
  | "backup:restore"  // Restore backups
  | "users:manage";   // Create, edit, disable, reset password for users

const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  Admin: new Set<Permission>([
    "read",
    "daily:write",
    "delete:any",
    "reports:view",
    "settings:write",
    "backup:view",
    "backup:manage",
    "backup:restore",
    "users:manage",
  ]),
  Owner: new Set<Permission>([
    "read",
    "reports:view",
    "backup:view",
  ]),
  NormalUser: new Set<Permission>([
    "read",
    "daily:write",
  ]),
};

export function roleHasPermission(role: UserRole | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export type PermissionCheckResult =
  | { ok: true; session: SessionPayload }
  | { ok: false; response: NextResponse };

/**
 * Enforces authentication AND role permission server-side for every API route.
 */
export async function requirePermission(
  permission: Permission,
  request?: NextRequest | Request
): Promise<PermissionCheckResult> {
  const session = request ? await getSessionFromRequest(request) : await getCurrentSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  if (!roleHasPermission(session.role, permission)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "You do not have permission to perform this action." },
        { status: 403 }
      ),
    };
  }
  return { ok: true, session };
}
