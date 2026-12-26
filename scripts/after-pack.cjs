const fs = require("fs");
const path = require("path");

/**
 * electron-builder omits top-level `node_modules` inside `extraResources` when
 * global node_modules exclusion filtering is active. This afterPack hook copies
 * the verified standalone `node_modules` tree (including the Electron-ABI
 * prebuilt `better-sqlite3`) directly into `resources/standalone/node_modules`.
 */
module.exports = async function afterPack(context) {
  const srcNm = path.join(context.packager.projectDir, "dist-electron", "standalone", "node_modules");
  const destNm = path.join(context.appOutDir, "resources", "standalone", "node_modules");

  if (!fs.existsSync(srcNm)) {
    throw new Error(`[after-pack] Missing ${srcNm}`);
  }

  console.log(`[after-pack] Copying standalone/node_modules -> ${destNm}`);
  fs.rmSync(destNm, { recursive: true, force: true });
  fs.cpSync(srcNm, destNm, { recursive: true, dereference: true });

  // Verify critical modules exist inside the packaged app
  for (const rel of [
    "better-sqlite3/build/Release/better_sqlite3.node",
    "next/package.json",
    "node-cron/package.json",
    ".prisma/client",
  ]) {
    const check = path.join(destNm, rel);
    if (!fs.existsSync(check)) {
      throw new Error(`[after-pack] Missing expected packaged module: ${check}`);
    }
  }
  console.log("[after-pack] Verified standalone/node_modules in packaged resources.");
};
