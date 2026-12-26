import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, isValidRole } from "@/lib/auth";
import { requirePermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/auditLog";

// PATCH - update displayName, role, isActive, or reset password (Admin only)
// Never allows disabling or demoting the last active Admin.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perm = await requirePermission("users:manage", request);
  if (!perm.ok) return perm.response;

  try {
    const { id } = await params;
    const targetId = parseInt(id, 10);
    if (Number.isNaN(targetId)) {
      return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { id: targetId } });
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const body = await request.json();
    const nextRole = body.role !== undefined ? (isValidRole(body.role) ? body.role : null) : existing.role;
    if (!nextRole) {
      return NextResponse.json({ error: "Invalid role. Use Admin, Owner, or NormalUser." }, { status: 400 });
    }

    const nextActive = typeof body.isActive === "boolean" ? body.isActive : existing.isActive;
    const nextDisplayName =
      typeof body.displayName === "string" && body.displayName.trim()
        ? body.displayName.trim()
        : existing.displayName;
    const resetPassword = typeof body.resetPassword === "string" ? body.resetPassword : "";

    if (resetPassword && resetPassword.length < 4) {
      return NextResponse.json({ error: "Password must be at least 4 characters" }, { status: 400 });
    }

    // Prevent disabling or demoting the last active Admin
    const isLosingAdmin = existing.role === "Admin" && existing.isActive && (!nextActive || nextRole !== "Admin");
    if (isLosingAdmin) {
      const activeAdminCount = await prisma.user.count({
        where: { role: "Admin", isActive: true },
      });
      if (activeAdminCount <= 1) {
        return NextResponse.json(
          { error: "Cannot disable or demote the last active Admin account." },
          { status: 400 }
        );
      }
    }

    const revokeSessions =
      Boolean(resetPassword) || nextRole !== existing.role || nextActive !== existing.isActive;

    const updated = await prisma.user.update({
      where: { id: targetId },
      data: {
        displayName: nextDisplayName,
        role: nextRole,
        isActive: nextActive,
        ...(resetPassword ? { passwordHash: hashPassword(resetPassword) } : {}),
        ...(revokeSessions ? { tokenVersion: { increment: 1 } } : {}),
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const summaryParts: string[] = [];
    if (resetPassword) summaryParts.push("password reset");
    if (nextRole !== existing.role) summaryParts.push(`role ${existing.role} -> ${nextRole}`);
    if (nextActive !== existing.isActive) summaryParts.push(nextActive ? "enabled" : "disabled");
    if (nextDisplayName !== existing.displayName) summaryParts.push("display name updated");

    await writeAuditLog({
      entityType: "User",
      entityId: updated.id,
      action: "UPDATE",
      description: `Updated user "${updated.username}" (${summaryParts.join(", ") || "no changes"})`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("[Users] PATCH error:", error);
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}
