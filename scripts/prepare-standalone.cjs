const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const root = path.join(__dirname, "..");
const nextStandalone = path.join(root, ".next", "standalone");
const nextStatic = path.join(root, ".next", "static");
const publicDir = path.join(root, "public");
const prismaMigrations = path.join(root, "prisma", "migrations");

const distRoot = path.join(root, "dist-electron");
const outStandalone = path.join(distRoot, "standalone");
const outMigrations = path.join(distRoot, "prisma", "migrations");

// Only these top-level entries belong in the standalone Next.js server bundle
const ALLOWED_STANDALONE_ROOT = new Set([".next", "node_modules", "public", "package.json", "server.js"]);

function assertExists(targetPath, label) {
  if (!fs.existsSync(targetPath)) {
    throw new Error(`Missing ${label}: ${targetPath}`);
  }
}

function isForbiddenPath(srcPath) {
  const name = path.basename(srcPath);
  const lower = name.toLowerCase();
  const normalized = srcPath.replace(/\\/g, "/").toLowerCase();

  if (lower.endsWith(".db") || lower.endsWith(".db-wal") || lower.endsWith(".db-shm")) {
    return true;
  }
  if (lower === ".env" || lower.startsWith(".env.")) {
    return true;
  }
  if (lower.startsWith("gemini_generated_image_") && lower.endsWith(".png")) {
    return true;
  }
  if (normalized.endsWith("/public/uploads") || normalized.includes("/public/uploads/")) {
    return true;
  }
  if (normalized.endsWith("/.test-backups") || normalized.includes("/.test-backups/")) {
    return true;
  }
  if (normalized === path.join(nextStandalone, "uploads").replace(/\\/g, "/").toLowerCase()) {
    return true;
  }
  if (normalized.startsWith(path.join(nextStandalone, "uploads").replace(/\\/g, "/").toLowerCase() + "/")) {
    return true;
  }
  if (normalized.includes("/oauth-site/") || normalized.endsWith("/oauth-site")) {
    return true;
  }
  return false;
}

/**
 * Copies directory tree cleanly while skipping forbidden data files and
 * materializing symlinks/junctions inside `.next/node_modules`.
 */
function copyStandaloneTree(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcItem = path.join(src, entry.name);
    const destItem = path.join(dest, entry.name);

    if (src === nextStandalone && !ALLOWED_STANDALONE_ROOT.has(entry.name)) {
      console.log(`[prepare-standalone] Skipping non-runtime root item: ${entry.name}`);
      continue;
    }

    if (isForbiddenPath(srcItem)) {
      console.log(`[prepare-standalone] Skipping forbidden item: ${path.relative(nextStandalone, srcItem)}`);
      continue;
    }

    const stat = fs.lstatSync(srcItem);
    if (stat.isSymbolicLink()) {
      const realTarget = fs.realpathSync(srcItem);
      console.log(`[prepare-standalone] Materializing link: ${path.relative(nextStandalone, srcItem)} -> ${realTarget}`);
      copyFiltered(realTarget, destItem);
      continue;
    }

    if (stat.isDirectory()) {
      copyStandaloneTree(srcItem, destItem);
    } else if (stat.isFile()) {
      fs.copyFileSync(srcItem, destItem);
    }
  }
}

function copyFiltered(src, dest) {
  fs.cpSync(src, dest, {
    recursive: true,
    dereference: true,
    filter: (itemPath) => {
      const base = path.basename(itemPath).toLowerCase();
      if (base.endsWith(".db") || base.endsWith(".db-wal") || base.endsWith(".db-shm")) return false;
      if (base === ".env" || base.startsWith(".env.")) return false;
      if (base.startsWith("gemini_generated_image_") && base.endsWith(".png")) return false;
      const norm = itemPath.replace(/\\/g, "/").toLowerCase();
      if (norm.endsWith("/public/uploads") || norm.includes("/public/uploads/")) return false;
      if (norm.endsWith("/.test-backups") || norm.includes("/.test-backups/")) return false;
      if (norm.includes("/oauth-site/") || norm.endsWith("/oauth-site")) return false;
      return true;
    },
  });
}

function scrubAndAssertClean(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const stat = fs.lstatSync(full);
    if (stat.isSymbolicLink()) {
      throw new Error(`Unexpected symlink/junction left in packaged output: ${full}`);
    }
    const lower = entry.name.toLowerCase();
    const isTopUploads = dir === outStandalone && lower === "uploads";
    const isPublicUploads = dir === path.join(outStandalone, "public") && lower === "uploads";
    const isDbFile = lower.endsWith(".db") || lower.endsWith(".db-wal") || lower.endsWith(".db-shm");
    const isEnvFile = lower === ".env" || lower.startsWith(".env.");

    if (isTopUploads || isPublicUploads || isDbFile || isEnvFile || lower === "oauth-site") {
      throw new Error(`Forbidden file/dir detected in packaged output: ${full}`);
    }

    if (stat.isDirectory()) {
      scrubAndAssertClean(full);
    }
  }
}

function ensureRuntimePackages() {
  const required = [
    "better-sqlite3",
    "bindings",
    "file-uri-to-path",
    "@prisma/client",
    "adm-zip",
    "node-cron",
  ];
  const srcNodeModules = path.join(root, "node_modules");
  const outNodeModules = path.join(outStandalone, "node_modules");

  for (const pkg of required) {
    const destPkg = path.join(outNodeModules, pkg);
    const srcPkg = path.join(srcNodeModules, pkg);
    if (!fs.existsSync(destPkg)) {
      assertExists(srcPkg, `root node_modules/${pkg}`);
      console.log(`[prepare-standalone] Copying runtime package: ${pkg}`);
      fs.mkdirSync(path.dirname(destPkg), { recursive: true });
      copyFiltered(srcPkg, destPkg);
    }
  }

  // Ensure generated Prisma client (.prisma/client) is present
  const prismaDotSrc = path.join(srcNodeModules, ".prisma");
  const prismaDotDest = path.join(outNodeModules, ".prisma");
  if (fs.existsSync(prismaDotSrc) && !fs.existsSync(prismaDotDest)) {
    console.log(`[prepare-standalone] Copying .prisma client artifacts`);
    copyFiltered(prismaDotSrc, prismaDotDest);
  }
}

function findTurbopackBetterSqliteDirs() {
  const results = [];
  const nextNm = path.join(outStandalone, ".next", "node_modules");
  if (!fs.existsSync(nextNm)) return results;
  for (const entry of fs.readdirSync(nextNm, { withFileTypes: true })) {
    if (entry.isDirectory() && entry.name.startsWith("better-sqlite3-")) {
      results.push(path.join(nextNm, entry.name));
    }
  }
  return results;
}

async function rebuildBetterSqliteForElectron() {
  const electronPkg = require(path.join(root, "node_modules", "electron", "package.json"));
  const electronVersion = electronPkg.version;
  const arch = process.env.npm_config_arch || "x64";

  // Build in an isolated stage directory so root node_modules/better-sqlite3 stays built for system Node
  const stageDir = path.join(distRoot, "_native-stage");
  const stageBsql = path.join(stageDir, "node_modules", "better-sqlite3");
  const outBsql = path.join(outStandalone, "node_modules", "better-sqlite3");

  fs.rmSync(stageDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(stageDir, "node_modules"), { recursive: true });

  fs.cpSync(path.join(root, "node_modules", "better-sqlite3"), stageBsql, { recursive: true });
  for (const dep of ["bindings", "file-uri-to-path", "prebuild-install"]) {
    const depSrc = path.join(root, "node_modules", dep);
    if (fs.existsSync(depSrc)) {
      fs.cpSync(depSrc, path.join(stageDir, "node_modules", dep), { recursive: true });
    }
  }

  fs.writeFileSync(
    path.join(stageDir, "package.json"),
    JSON.stringify(
      {
        name: "catness-native-stage",
        version: "1.0.0",
        private: true,
        dependencies: { "better-sqlite3": "*" },
      },
      null,
      2
    )
  );

  // Try official prebuilt Electron binary first via prebuild-install (no Visual Studio needed)
  let built = false;
  const prebuildBin = path.join(stageDir, "node_modules", "prebuild-install", "bin.js");
  if (fs.existsSync(prebuildBin)) {
    try {
      console.log(`[prepare-standalone] Downloading prebuilt better-sqlite3 for Electron ${electronVersion} (${arch})...`);
      const buildDir = path.join(stageBsql, "build");
      if (fs.existsSync(buildDir)) {
        fs.rmSync(buildDir, { recursive: true, force: true });
      }
      execFileSync(
        process.execPath,
        [prebuildBin, "--runtime=electron", `--target=${electronVersion}`, `--arch=${arch}`, "--force"],
        { cwd: stageBsql, stdio: "inherit" }
      );
      const builtNodeFile = path.join(stageBsql, "build", "Release", "better_sqlite3.node");
      if (fs.existsSync(builtNodeFile)) {
        built = true;
      }
    } catch (err) {
      console.warn(`[prepare-standalone] prebuild-install failed, falling back to @electron/rebuild: ${err.message}`);
    }
  }

  if (!built) {
    console.log(`[prepare-standalone] Rebuilding better-sqlite3 from source for Electron ${electronVersion} (${arch})...`);
    const { rebuild } = require("@electron/rebuild");
    await rebuild({
      buildPath: stageDir,
      electronVersion,
      arch,
      force: true,
      onlyModules: ["better-sqlite3"],
    });
  }

  const builtNodeFile = path.join(stageBsql, "build", "Release", "better_sqlite3.node");
  assertExists(builtNodeFile, "rebuilt better_sqlite3.node");

  // Install the Electron-rebuilt binary into both node_modules/better-sqlite3 AND any Turbopack hashed copy
  const targets = [outBsql, ...findTurbopackBetterSqliteDirs()];
  for (const targetDir of targets) {
    console.log(`[prepare-standalone] Installing rebuilt better-sqlite3 -> ${path.relative(distRoot, targetDir)}`);
    fs.rmSync(targetDir, { recursive: true, force: true });
    fs.mkdirSync(targetDir, { recursive: true });
    for (const entry of ["package.json", "LICENSE", "lib", "build"]) {
      const s = path.join(stageBsql, entry);
      if (fs.existsSync(s)) {
        fs.cpSync(s, path.join(targetDir, entry), { recursive: true });
      }
    }
    const objDir = path.join(targetDir, "build", "Release", "obj");
    if (fs.existsSync(objDir)) {
      fs.rmSync(objDir, { recursive: true, force: true });
    }
  }

  fs.rmSync(stageDir, { recursive: true, force: true });

  // Smoke-test loading every packaged better-sqlite3 copy inside Electron's Node runtime
  const electronExe = require(path.join(root, "node_modules", "electron"));
  for (const targetDir of targets) {
    const testCode = `
      const Database = require(${JSON.stringify(targetDir)});
      const db = new Database(":memory:");
      const row = db.prepare("SELECT 1 + 1 AS sum").get();
      db.close();
      if (!row || row.sum !== 2) throw new Error("Unexpected SQLite result");
      console.log("[prepare-standalone] Verified " + ${JSON.stringify(path.relative(distRoot, targetDir))} + " inside Electron Node " + process.version + " (ABI " + process.versions.modules + ")");
    `;
    execFileSync(electronExe, ["-e", testCode], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
      stdio: "inherit",
    });
  }
}

async function main() {
  assertExists(path.join(nextStandalone, "server.js"), "Next.js standalone server.js (run next build first)");
  assertExists(nextStatic, ".next/static");
  assertExists(prismaMigrations, "prisma/migrations");

  console.log("[prepare-standalone] Cleaning dist-electron/...");
  fs.rmSync(distRoot, { recursive: true, force: true });
  fs.mkdirSync(outStandalone, { recursive: true });
  fs.mkdirSync(outMigrations, { recursive: true });

  console.log("[prepare-standalone] Copying .next/standalone (runtime items only)...");
  copyStandaloneTree(nextStandalone, outStandalone);

  console.log("[prepare-standalone] Copying .next/static...");
  fs.mkdirSync(path.join(outStandalone, ".next"), { recursive: true });
  copyFiltered(nextStatic, path.join(outStandalone, ".next", "static"));

  if (fs.existsSync(publicDir)) {
    console.log("[prepare-standalone] Copying public/ (excluding public/uploads and raw source images)...");
    copyFiltered(publicDir, path.join(outStandalone, "public"));
  }

  console.log("[prepare-standalone] Copying prisma/migrations...");
  copyFiltered(prismaMigrations, outMigrations);

  ensureRuntimePackages();
  await rebuildBetterSqliteForElectron();

  // Final safety audit: verify zero symlinks, zero .db, zero .env, zero uploads
  scrubAndAssertClean(outStandalone);
  scrubAndAssertClean(outMigrations);

  console.log("[prepare-standalone] Done & verified clean! Ready for electron-builder.");
}

main().catch((err) => {
  console.error("[prepare-standalone] ERROR:", err);
  process.exit(1);
});
