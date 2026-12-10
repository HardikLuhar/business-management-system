import { NextResponse } from "next/server";
import { getCurrentSession, hasAdminConfigured } from "@/lib/auth";

export async function GET() {
  try {
    const [configured, session] = await Promise.all([
      hasAdminConfigured(),
      getCurrentSession(),
    ]);
    return NextResponse.json({
      configured,
      authenticated: Boolean(session),
      username: session?.sub ?? null,
    });
  } catch (error) {
    console.error("[Auth/Status] Error:", error);
    return NextResponse.json({ configured: false, authenticated: false }, { status: 500 });
  }
}
