import { NextRequest, NextResponse } from "next/server";
import {
  changeUserPassword,
  createSessionToken,
  getSessionFromRequest,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { writeAuditLog } from "@/lib/auditLog";

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    const newUsername = typeof body.newUsername === "string" ? body.newUsername : undefined;

    const { user, sessionSecret } = await changeUserPassword(
      session.uid,
      currentPassword,
      newPassword,
      newUsername
    );
    const token = createSessionToken(user, sessionSecret);

    await writeAuditLog({
      entityType: "User",
      entityId: user.id,
      action: "UPDATE",
      description: `User credentials updated (${user.username})`,
      userId: user.id,
      username: user.username,
    });

    const response = NextResponse.json({
      success: true,
      username: user.username,
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && request.nextUrl.protocol === "https:",
      path: "/",
    });

    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update password";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
