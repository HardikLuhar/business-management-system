import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  setupAdmin,
} from "@/lib/auth";
import { writeAuditLog } from "@/lib/auditLog";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const username = typeof body.username === "string" ? body.username.trim() : "admin";
    const password = typeof body.password === "string" ? body.password : "";
    const displayName = typeof body.displayName === "string" ? body.displayName.trim() : username;

    const { user, sessionSecret } = await setupAdmin(username, password, displayName);
    const token = createSessionToken(user, sessionSecret);

    await writeAuditLog({
      entityType: "User",
      entityId: user.id,
      action: "CREATE",
      description: `Initial Admin account created (${user.username})`,
      userId: user.id,
      username: user.username,
    });

    const response = NextResponse.json({
      success: true,
      username: user.username,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName || user.username,
        role: user.role,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && request.nextUrl.protocol === "https:",
      path: "/",
    });

    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to setup admin account";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
