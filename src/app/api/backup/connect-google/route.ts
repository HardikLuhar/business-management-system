import { NextRequest, NextResponse } from "next/server";
import { getAuthUrl, isGoogleConfigured } from "@/lib/googleDriveService";
import { requirePermission } from "@/lib/rbac";
import { isDesktopMode } from "@/lib/paths";

// POST - Returns the Google OAuth authorization URL (Admin only)
export async function POST(request: NextRequest) {
  const perm = await requirePermission("backup:manage", request);
  if (!perm.ok) return perm.response;
  try {
    if (!isGoogleConfigured()) {
      return NextResponse.json(
        {
          error: isDesktopMode()
            ? "Google OAuth credentials not configured. Add googleClientId (and googleClientSecret if issued) to %APPDATA%\\CatNess\\config.json."
            : "Google OAuth credentials not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env",
        },
        { status: 400 }
      );
    }

    const authUrl = getAuthUrl();
    return NextResponse.json({ authUrl });
  } catch (error) {
    console.error("[API/Backup/ConnectGoogle] Error:", error);
    return NextResponse.json(
      { error: "Failed to generate Google authorization URL" },
      { status: 500 }
    );
  }
}
