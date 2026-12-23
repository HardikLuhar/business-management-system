import { NextRequest, NextResponse } from "next/server";
import { consumeOAuthState, handleOAuthCallback } from "@/lib/googleDriveService";
import { isDesktopMode } from "@/lib/paths";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderDesktopPage(options: {
  ok: boolean;
  title: string;
  message: string;
  status?: number;
}): NextResponse {
  const accent = options.ok ? "#16a34a" : "#dc2626";
  const badge = options.ok ? "Connected" : "Sign-in Failed";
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
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      background: #0f1117;
      color: #f8fafc;
      padding: 20px;
      box-sizing: border-box;
    }
    .card {
      max-width: 440px;
      width: 100%;
      background: #181b25;
      border: 1px solid rgba(148, 163, 184, 0.2);
      border-top: 4px solid ${accent};
      border-radius: 14px;
      padding: 28px 24px;
      text-align: center;
    }
    .badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      color: #fff;
      background: ${accent};
      margin-bottom: 14px;
    }
    h1 {
      margin: 0 0 10px;
      font-size: 22px;
    }
    p {
      margin: 0 0 14px;
      color: #cbd5e1;
      font-size: 14px;
      line-height: 1.5;
      word-break: break-word;
    }
    .hint {
      color: #94a3b8;
      font-size: 12px;
      margin-bottom: 0;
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
          message: "Missing authorization code or one-time state parameter. Please try connecting again from CatNess.",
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
      new URL(`/settings?googleConnected=true&email=${encodeURIComponent(email)}`, request.url)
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
