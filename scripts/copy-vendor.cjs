const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const src = path.join(root, "node_modules", "html2pdf.js", "dist", "html2pdf.bundle.min.js");
const destDir = path.join(root, "public", "vendor");
const dest = path.join(destDir, "html2pdf.bundle.min.js");

if (!fs.existsSync(src)) {
  console.error(`[copy-vendor] Missing ${src}`);
  process.exit(1);
}

fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, dest);
console.log(`[copy-vendor] Copied html2pdf.bundle.min.js -> public/vendor/`);
