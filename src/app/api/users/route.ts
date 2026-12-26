import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, isValidRole } from "@/lib/auth";
import { requirePermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/auditLog";

// GET - list all users (Admin only; never returns passwordHash)
export async function GET(request: NextRequest) {
  const perm = await requirePermission("users:manage", request);
  if (!perm.ok) return perm.response;

  try {
    const users = await prisma.user.findMany({
      orderBy: [{ role: "asc" }, { username: "asc" }],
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
    return NextResponse.json(users);
  } catch (error) {
    console.error("[Users] GET error:", error);
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
}

// POST - create a new user (Admin only)
export async function POST(request: NextRequest) {
  const perm = await requirePermission("users:manage", request);
  if (!perm.ok) return perm.response;

  try {
    const body = await request.json();
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const displayName = typeof body.displayName === "string" ? body.displayName.trim() : username;
    const password = typeof body.password === "string" ? body.password : "";
    const role = isValidRole(body.role) ? body.role : null;

    if (!username || username.length < 2) {
      return NextResponse.json({ error: "Username must be at least 2 characters" }, { status: 400 });
    }
    if (password.length < 4) {
      return NextResponse.json({ error: "Password must be at least 4 characters" }, { status: 400 });
    }
    if (!role) {
      return NextResponse.json({ error: "Invalid role. Use Admin, Owner, or NormalUser." }, { status: 400 });
    }

    const existing = await prisma.user.findMany({ select: { username: true } });
    if (existing.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      return NextResponse.json({ error: "Username already exists" }, { status: 409 });
    }

    const user = await prisma.user.create({
      data: {
        username,
        displayName: displayName || username,
        passwordHash: hashPassword(password),
        role,
        isActive: true,
        tokenVersion: 1,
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

    await writeAuditLog({
      entityType: "User",
      entityId: user.id,
      action: "CREATE",
      description: `Created user "${user.username}" with role ${user.role}`,
      userId: perm.session.uid,
      username: perm.session.sub,
    });

    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    console.error("[Users] POST error:", error);
    return NextResponse.json({ error: "Failed to create user" }, { status: 500 });
  }
}
