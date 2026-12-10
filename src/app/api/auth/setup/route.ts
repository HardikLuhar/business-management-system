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

    const auth = await setupAdmin(username, password);
    const token = createSessionToken(auth.username, auth.tokenVersion, auth.sessionSecret);

    await writeAuditLog({
      entityType: "AdminAuth",
      entityId: auth.id,
      action: "CREATE",
      description: `Initial admin account created (${auth.username})`,
    });

    const response = NextResponse.json({
      success: true,
      username: auth.username,
    });

    // Session cookie (no Max-Age/Expires) so login is required on each browser session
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
