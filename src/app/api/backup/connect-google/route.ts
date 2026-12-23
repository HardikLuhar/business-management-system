import { NextResponse } from "next/server";
import { getAuthUrl, getDefaultRedirectUri, isGoogleConfigured } from "@/lib/googleDriveService";
import { isDesktopMode } from "@/lib/paths";

// POST - Returns the Google OAuth authorization URL (protected by session via proxy.ts)
export async function POST() {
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

    const desktop = isDesktopMode();
    const authUrl = getAuthUrl({
      mode: desktop ? "desktop" : "web",
      redirectUri: desktop ? getDefaultRedirectUri() : undefined,
    });
    return NextResponse.json({ authUrl });
  } catch (error) {
    console.error("[API/Backup/ConnectGoogle] Error:", error);
    return NextResponse.json(
      { error: "Failed to generate Google authorization URL" },
      { status: 500 }
    );
  }
}
