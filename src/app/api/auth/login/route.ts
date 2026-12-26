import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  hasAdminConfigured,
  SESSION_COOKIE_NAME,
  verifyLogin,
} from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const configured = await hasAdminConfigured();
    if (!configured) {
      return NextResponse.json(
        { error: "Admin account is not set up yet" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const username = typeof body.username === "string" ? body.username : "";
    const password = typeof body.password === "string" ? body.password : "";

    const result = await verifyLogin(username, password);
    if (!result) {
      return NextResponse.json(
        { error: "Invalid username or password, or account is disabled" },
        { status: 401 }
      );
    }

    const token = createSessionToken(result.user, result.sessionSecret);
    const response = NextResponse.json({
      success: true,
      username: result.user.username,
      user: {
        id: result.user.id,
        username: result.user.username,
        displayName: result.user.displayName || result.user.username,
        role: result.user.role,
      },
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
    console.error("[Auth/Login] Error:", error);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
