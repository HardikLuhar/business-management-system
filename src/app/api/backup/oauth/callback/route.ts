import { NextRequest, NextResponse } from "next/server";
import { consumeOAuthState, handleOAuthCallback } from "@/lib/googleDriveService";
import { isDesktopMode } from "@/lib/paths";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderDesktopPage(options: {
  ok: boolean;
  title: string;
  message: string;
  status?: number;
}) {
  const accentBg = options.ok ? "#EDF3EE" : "#FDECEC";
  const accentText = options.ok ? "#203F30" : "#B42318";
  const badge = options.ok ? "Connected" : "Connection Issue";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(options.title)} — CatNess</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #F6F7F3;
      color: #16261E;
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      padding: 24px;
      box-sizing: border-box;
    }
    .card {
      max-width: 440px;
      width: 100%;
      background: #FFFFFF;
      border: 1px solid #E5E8E1;
      border-radius: 16px;
      padding: 32px;
      box-shadow: 0 12px 32px rgba(32, 63, 48, 0.08);
      text-align: center;
    }
    .badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      background: ${accentBg};
      color: ${accentText};
      margin-bottom: 14px;
    }
    h1 {
      margin: 0 0 10px;
      font-size: 20px;
      font-weight: 700;
      color: #203F30;
    }
    p {
      margin: 0 0 12px;
      font-size: 14px;
      line-height: 1.5;
      color: #425249;
    }
    .hint {
      margin-top: 18px;
      padding-top: 16px;
      border-top: 1px solid #E5E8E1;
      font-size: 12px;
      color: #6B7A72;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="badge">${escapeHtml(badge)}</div>
    <h1>${escapeHtml(options.title)}</h1>
    <p>${escapeHtml(options.message)}</p>
    <p class="hint">You can close this browser tab and return to the CatNess window.</p>
  </main>
</body>
</html>`;

  return new NextResponse(html, {
    status: options.status ?? (options.ok ? 200 : 400),
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// GET - Handles the OAuth redirect from Google (public route protected by one-time state + PKCE)
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");
  const desktop = isDesktopMode();

  try {
    if (error) {
      const pending = consumeOAuthState(state);
      console.error("[API/Backup/OAuth/Callback] Google returned error:", error);
      if (desktop || pending?.mode === "desktop") {
        return renderDesktopPage({
          ok: false,
          title: "Google Drive Connection Cancelled",
          message: `Google returned an error: ${error}`,
          status: 400,
        });
      }
      return NextResponse.redirect(
        new URL("/settings?googleError=access_denied", request.url)
      );
    }

    if (!code || !state) {
      if (desktop) {
        return renderDesktopPage({
          ok: false,
          title: "Invalid Sign-In Callback",
          message:
            "Missing authorization code or one-time state parameter. Please try connecting again from CatNess.",
          status: 400,
        });
      }
      return NextResponse.redirect(
        new URL("/settings?googleError=invalid_callback", request.url)
      );
    }

    // Validates & consumes one-time state, exchanges code with PKCE code_verifier, stores refresh token
    const { email, mode } = await handleOAuthCallback(code, state);

    console.log(`[API/Backup/OAuth/Callback] Successfully connected as ${email}`);

    if (desktop || mode === "desktop") {
      return renderDesktopPage({
        ok: true,
        title: "Google Drive Connected",
        message: `Connected as ${email}. Backups will be synced to the CatNess folder in your Google Drive.`,
        status: 200,
      });
    }

    return NextResponse.redirect(
      new URL(
        `/settings?googleConnected=true&email=${encodeURIComponent(email)}`,
        request.url
      )
    );
  } catch (err) {
    console.error("[API/Backup/OAuth/Callback] Error:", err);
    const errorMsg = err instanceof Error ? err.message : "Unknown error";
    if (desktop) {
      return renderDesktopPage({
        ok: false,
        title: "Google Drive Connection Failed",
        message: errorMsg,
        status: 400,
      });
    }
    return NextResponse.redirect(
      new URL(`/settings?googleError=${encodeURIComponent(errorMsg)}`, request.url)
    );
  }
}
