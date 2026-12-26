/**
 * Shared Print & PDF export utilities for Bills, Quotations, and Reports.
 * - Uses a hidden iframe cloning the element + document stylesheets with A4 print CSS.
 * - PDF export lives exclusively in `downloadElementAsPdf` so it can later be swapped
 *   for Electron's `webContents.printToPDF` without changing callers.
 */

export interface PrintOptions {
  /** Page margin in millimeters (A4 portrait). Defaults to 10mm. */
  marginMm?: number;
  /** Optional callback fired once the print dialog closes (or fails/times out). */
  onAfterPrint?: () => void;
}

function collectStylesHtml(): string {
  const nodes = document.querySelectorAll('link[rel="stylesheet"], style');
  const parts: string[] = [];
  nodes.forEach((node) => {
    parts.push(node.outerHTML);
  });
  return parts.join("\n");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function waitForStylesheets(doc: Document, timeoutMs = 4000): Promise<void> {
  const links = Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'));
  if (links.length === 0) return Promise.resolve();
  return Promise.all(
    links.map(
      (link) =>
        new Promise<void>((resolve) => {
          if (link.sheet) {
            resolve();
            return;
          }
          const done = () => resolve();
          link.addEventListener("load", done, { once: true });
          link.addEventListener("error", done, { once: true });
          setTimeout(done, timeoutMs);
        })
    )
  ).then(() => undefined);
}

function waitForFonts(doc: Document, timeoutMs = 3000): Promise<void> {
  const fontTasks: Promise<unknown>[] = [];
  if (typeof document !== "undefined" && document.fonts?.ready) {
    fontTasks.push(document.fonts.ready);
  }
  if (doc.fonts?.ready) {
    fontTasks.push(doc.fonts.ready);
  }
  if (fontTasks.length === 0) return Promise.resolve();
  return Promise.race([
    Promise.all(fontTasks).then(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

function waitForImages(doc: Document, timeoutMs = 4000): Promise<void> {
  const images = Array.from(doc.querySelectorAll("img"));
  if (images.length === 0) return Promise.resolve();
  return Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          const finish = () => {
            if (typeof img.decode === "function") {
              Promise.race([
                img.decode().catch(() => undefined),
                new Promise<void>((r) => setTimeout(r, 1500)),
              ]).then(() => resolve());
            } else {
              resolve();
            }
          };
          if (img.complete) {
            finish();
            return;
          }
          img.addEventListener("load", finish, { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
          setTimeout(() => resolve(), timeoutMs);
        })
    )
  ).then(() => undefined);
}

function waitForFrames(win: Window): Promise<void> {
  return new Promise<void>((resolve) => {
    win.requestAnimationFrame(() => {
      win.requestAnimationFrame(() => resolve());
    });
  });
}

export async function printElementById(
  elementId: string,
  title: string,
  options: PrintOptions = {}
): Promise<boolean> {
  const source = document.getElementById(elementId);
  if (!source) {
    options.onAfterPrint?.();
    return false;
  }

  const marginMm =
    typeof options.marginMm === "number" && Number.isFinite(options.marginMm) && options.marginMm >= 0
      ? options.marginMm
      : 10;

  const existing = document.getElementById("bm-print-iframe");
  if (existing) existing.remove();

  const iframe = document.createElement("iframe");
  iframe.id = "bm-print-iframe";
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.visibility = "hidden";
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
  const win = iframe.contentWindow;
  if (!iframeDoc || !win) {
    iframe.remove();
    options.onAfterPrint?.();
    return false;
  }

  const stylesHtml = collectStylesHtml();
  const safeId = CSS.escape ? CSS.escape(elementId) : elementId;

  iframeDoc.open();
  iframeDoc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <base href="${escapeHtml(window.location.origin)}/" />
  <title>${escapeHtml(title)}</title>
  ${stylesHtml}
  <style>
    @page {
      size: A4 portrait;
      margin: ${marginMm}mm;
    }
    *, *::before, *::after {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      color: #111827 !important;
    }
    #${safeId} {
      max-width: 100% !important;
      width: 100% !important;
      margin: 0 auto !important;
      box-shadow: none !important;
      border-radius: 0 !important;
      overflow: visible !important;
    }
    #${safeId} > :first-child {
      border-top-left-radius: 0 !important;
      border-top-right-radius: 0 !important;
    }
    #${safeId} > :last-child {
      border-bottom-left-radius: 0 !important;
      border-bottom-right-radius: 0 !important;
    }
    table {
      border-collapse: collapse;
    }
    thead {
      display: table-header-group !important;
      break-after: avoid !important;
      page-break-after: avoid !important;
    }
    tfoot {
      display: table-row-group !important;
    }
    tr, td, th, .pdf-avoid-break, .pdf-totals-block, .pdf-signature-block {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
    h1, h2, h3, h4, .pdf-keep-with-next {
      break-after: avoid !important;
      page-break-after: avoid !important;
    }
  </style>
</head>
<body>
  ${source.outerHTML}
</body>
</html>`);
  iframeDoc.close();

  // Wait for stylesheets, fonts, and all images (logo, signature, QR code) to load & decode
  await waitForStylesheets(iframeDoc);
  await Promise.all([waitForFonts(iframeDoc), waitForImages(iframeDoc)]);
  await waitForFrames(win);

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    options.onAfterPrint?.();
    window.removeEventListener("afterprint", cleanup);
    setTimeout(() => {
      iframe.remove();
    }, 300);
  };

  win.addEventListener("afterprint", cleanup, { once: true });
  window.addEventListener("afterprint", cleanup, { once: true });
  setTimeout(cleanup, 60000);

  win.focus();
  win.print();
  return true;
}

/**
 * Single PDF export entrypoint used by all Quotations, Bills, and Reports.
 * Currently uses the browser's print-to-PDF dialog via `printElementById`
 * (temporarily setting `document.title` so Chrome suggests the exact filename).
 * Later, replace the body of this function with Electron's `printToPDF`.
 */
export async function downloadElementAsPdf(
  elementId: string,
  filename: string,
  marginInches = 0.35
): Promise<void> {
  const suggestedTitle = filename.replace(/\.pdf$/i, "").trim() || "document";
  const marginMm = Math.round(marginInches * 25.4 * 10) / 10;

  const previousTitle = document.title;
  let titleRestored = false;
  const restoreTitle = () => {
    if (titleRestored) return;
    titleRestored = true;
    document.title = previousTitle;
  };

  document.title = suggestedTitle;
  try {
    const ok = await printElementById(elementId, suggestedTitle, {
      marginMm,
      onAfterPrint: restoreTitle,
    });
    if (!ok) {
      restoreTitle();
      throw new Error("Preview not found");
    }
  } catch (err) {
    restoreTitle();
    throw err;
  }
}
