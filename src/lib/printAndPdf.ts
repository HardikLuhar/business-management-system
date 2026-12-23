/**
 * Shared Print & PDF export utilities for Bills and Quotations.
 * - Print uses a hidden iframe and clones all document stylesheets + explicit @page & break-inside rules.
 * - PDF export uses html2pdf.js with explicit pagebreak avoidance so lines of text are never sliced in half.
 */

function collectStylesHtml(): string {
  const nodes = document.querySelectorAll('link[rel="stylesheet"], style');
  const parts: string[] = [];
  nodes.forEach((node) => {
    parts.push(node.outerHTML);
  });
  return parts.join("\n");
}

function waitForImages(doc: Document): Promise<void> {
  const images = Array.from(doc.querySelectorAll("img"));
  if (images.length === 0) return Promise.resolve();
  return Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
          setTimeout(resolve, 2500);
        })
    )
  ).then(() => undefined);
}

export async function printElementById(elementId: string, title: string): Promise<boolean> {
  const source = document.getElementById(elementId);
  if (!source) return false;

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
  if (!iframeDoc || !iframe.contentWindow) {
    iframe.remove();
    return false;
  }

  const stylesHtml = collectStylesHtml();

  iframeDoc.open();
  iframeDoc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</title>
  ${stylesHtml}
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      color: #111827 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    #${elementId} {
      max-width: 100% !important;
      width: 100% !important;
      margin: 0 auto !important;
      box-shadow: none !important;
      border-radius: 0 !important;
      overflow: visible !important;
    }
    .pdf-avoid-break, tr, thead, tfoot {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
    .pdf-keep-with-next {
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

  // Wait for stylesheets and images to finish loading before printing
  await new Promise((r) => setTimeout(r, 350));
  await waitForImages(iframeDoc);

  const win = iframe.contentWindow;
  const cleanup = () => {
    setTimeout(() => {
      iframe.remove();
    }, 500);
  };
  win.addEventListener("afterprint", cleanup, { once: true });
  setTimeout(cleanup, 60000);

  win.focus();
  win.print();
  return true;
}

async function ensureHtml2Pdf(): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if ((window as any).html2pdf) return;

  const loadScript = (src: string) =>
    new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        reject(new Error(`Failed to load ${src}`));
      };
      document.head.appendChild(script);
    });

  // Prefer locally bundled script so PDF export works completely offline in CatNess Desktop
  try {
    await loadScript("/vendor/html2pdf.bundle.min.js");
  } catch {
    await loadScript(
      "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"
    );
  }
}

export async function downloadElementAsPdf(
  elementId: string,
  filename: string,
  marginInches = 0.35
): Promise<void> {
  const source = document.getElementById(elementId);
  if (!source) {
    throw new Error("Preview not found");
  }

  await ensureHtml2Pdf();

  // Clone into a clean white-background wrapper at fixed printable width so page-break calculations
  // never clip shadows/rounded overflow or get affected by dark mode page styles.
  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.left = "-10000px";
  host.style.top = "0";
  host.style.width = "794px";
  host.style.background = "#ffffff";
  host.style.color = "#111827";
  host.style.zIndex = "-1";

  const clone = source.cloneNode(true) as HTMLElement;
  clone.style.width = "100%";
  clone.style.maxWidth = "100%";
  clone.style.margin = "0";
  clone.style.boxShadow = "none";
  clone.style.borderRadius = "0";
  clone.style.overflow = "visible";

  // Inject local break-inside rules into clone so html2pdf's 'css' pagebreak mode honors them cleanly
  const styleTag = document.createElement("style");
  styleTag.textContent = `
    .pdf-avoid-break, tr, thead, tfoot {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
    .pdf-keep-with-next {
      break-after: avoid !important;
      page-break-after: avoid !important;
    }
  `;
  host.appendChild(styleTag);
  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    await waitForImages(document);

    const opt = {
      margin: [marginInches, marginInches, marginInches, marginInches],
      filename,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        windowWidth: 794,
        scrollX: 0,
        scrollY: 0,
      },
      jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
      pagebreak: {
        mode: ["css", "legacy"],
        avoid: [".pdf-avoid-break", "tr", "thead", "tfoot"],
      },
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (window as any).html2pdf().set(opt).from(clone).save();
  } finally {
    host.remove();
  }
}
