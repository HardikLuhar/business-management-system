import { NextRequest, NextResponse } from "next/server";
import { handleOAuthCallback } from "@/lib/googleDriveService";

// GET - Handles the OAuth redirect from Google
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code");
    const error = searchParams.get("error");

    if (error) {
      console.error("[API/Backup/OAuth/Callback] Google returned error:", error);
      // Redirect back to settings with error
      return NextResponse.redirect(
        new URL("/settings?googleError=access_denied", request.url)
      );
    }

    if (!code) {
      return NextResponse.redirect(
        new URL("/settings?googleError=no_code", request.url)
      );
    }

    // Exchange code for tokens and store in DB
    const { email } = await handleOAuthCallback(code);

    console.log(`[API/Backup/OAuth/Callback] Successfully connected as ${email}`);

    // Redirect back to settings with success
    return NextResponse.redirect(
      new URL(`/settings?googleConnected=true&email=${encodeURIComponent(email)}`, request.url)
    );
  } catch (error) {
    console.error("[API/Backup/OAuth/Callback] Error:", error);
    const errorMsg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.redirect(
      new URL(`/settings?googleError=${encodeURIComponent(errorMsg)}`, request.url)
    );
  }
}
