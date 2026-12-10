import AdmZip from "adm-zip";
import path from "path";
import fs from "fs";
import os from "os";
import { prisma, getDbPath } from "./prisma";
import { tryCloudUpload } from "./googleDriveService";
import Database from "better-sqlite3";

// ─── Constants ─────────────────────────────────────────────────────────────────
const APP_VERSION = "1.0.0";
const SQLITE_HEADER = "SQLite format 3\0";

/** Returns the AppData backup directory for storing backups */
export function getBackupDir(): string {
  const appDataDir = path.join(os.homedir(), "AppData", "Roaming", "BusinessManager", "Backups");
  if (!fs.existsSync(appDataDir)) {
    fs.mkdirSync(appDataDir, { recursive: true });
  }
  return appDataDir;
}

/** Get the project root */
function getProjectRoot(): string {
  return process.cwd();
}

/**
 * Validates that a ZIP entry name is safe (prevents Zip Slip / path traversal)
 * and only permits expected archive paths.
 */
function isSafeZipEntryName(entryName: string): boolean {
  if (!entryName || entryName.includes("\0")) return false;
  if (entryName.startsWith("/") || entryName.startsWith("\\")) return false;
  if (/^[a-zA-Z]:/.test(entryName)) return false;

  const normalized = entryName.replace(/\\/g, "/");
  const segments = normalized.split("/");
  if (segments.some((seg) => seg === ".." || seg === ".")) return false;

  if (normalized === "database.db" || normalized === "metadata.json") {
    return true;
  }
  if (normalized === "uploads/" || normalized.startsWith("uploads/")) {
    return true;
  }
  return false;
}

/**
 * Creates a safe snapshot copy of the SQLite database using VACUUM INTO.
 * This is safe to call even while the database is being written to (WAL mode).
 */
function createSafeDatabaseSnapshot(destPath: string): void {
  const dbPath = getDbPath();
  if (!fs.existsSync(dbPath)) {
    throw new Error("Database file not found");
  }
  const db = new Database(dbPath, { readonly: true });
  try {
    db.exec(`VACUUM INTO '${destPath.replace(/'/g, "''")}'`);
  } finally {
    db.close();
  }
}

// ─── Create Backup ─────────────────────────────────────────────────────────────

interface BackupResult {
  success: boolean;
  filename?: string;
  filepath?: string;
  sizeBytes?: number;
  error?: string;
}

export async function createLocalBackup(
  backupType: "Automatic" | "Manual" = "Manual"
): Promise<BackupResult> {
  try {
    const projectRoot = getProjectRoot();
    const backupDir = getBackupDir();

    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, "0");
    const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const timeStr = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const filename = `${dateStr}_${timeStr}.zip`;
    const filepath = path.join(backupDir, filename);

    if (fs.existsSync(filepath)) {
      const altFilename = `${dateStr}_${timeStr}_${Date.now()}.zip`;
      const altFilepath = path.join(backupDir, altFilename);
      return await _createZipBackup(projectRoot, altFilepath, altFilename, backupType);
    }

    return await _createZipBackup(projectRoot, filepath, filename, backupType);
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Unknown error";
    console.error("[Backup] Failed to create backup:", errorMsg);

    try {
      await prisma.backupHistory.create({
        data: {
          filename: "failed_backup",
          filepath: "",
          backupType,
          status: "Failed",
          sizeBytes: 0,
          softwareVersion: APP_VERSION,
          errorMessage: errorMsg,
        },
      });
    } catch {
      console.error("[Backup] Failed to log backup failure to DB");
    }

    return { success: false, error: errorMsg };
  }
}

async function _createZipBackup(
  projectRoot: string,
  filepath: string,
  filename: string,
  backupType: "Automatic" | "Manual"
): Promise<BackupResult> {
  const zip = new AdmZip();

  // 1. Add SQLite database via safe snapshot (VACUUM INTO) for WAL-safe backup
  const tempDbPath = filepath + ".db.tmp";
  try {
    createSafeDatabaseSnapshot(tempDbPath);
    zip.addLocalFile(tempDbPath, "", "database.db");
  } catch (snapshotErr) {
    console.warn("[Backup] VACUUM INTO failed, falling back to direct copy:", snapshotErr);
    const dbPath = getDbPath();
    if (fs.existsSync(dbPath)) {
      zip.addLocalFile(dbPath, "", "database.db");
    }
  } finally {
    if (fs.existsSync(tempDbPath)) {
      try { fs.unlinkSync(tempDbPath); } catch { /* ignore */ }
    }
  }

  // 2. Add uploads directory (both runtime uploads/ and legacy public/uploads/)
  const runtimeUploadsDir = path.join(projectRoot, "uploads");
  if (fs.existsSync(runtimeUploadsDir)) {
    _addDirectoryToZip(zip, runtimeUploadsDir, "uploads");
  }
  const legacyUploadsDir = path.join(projectRoot, "public", "uploads");
  if (fs.existsSync(legacyUploadsDir)) {
    _addDirectoryToZip(zip, legacyUploadsDir, "uploads");
  }

  // 3. Add metadata
  let creatorName = "Business Manager Backup System";
  try {
    const settings = await prisma.companySettings.findFirst();
    if (settings?.companyName) creatorName = `${settings.companyName} Backup System`;
  } catch { /* use default */ }
  const metadata = {
    backupDate: new Date().toISOString(),
    softwareVersion: APP_VERSION,
    backupType,
    databaseFile: "database.db",
    uploadsFolder: "uploads/",
    createdBy: creatorName,
  };
  zip.addFile("metadata.json", Buffer.from(JSON.stringify(metadata, null, 2)));

  // 4. Write ZIP atomically: write to temp file first, then rename
  const tempPath = filepath + ".tmp";
  zip.writeZip(tempPath);

  if (!fs.existsSync(tempPath)) {
    throw new Error("Failed to write temporary backup file");
  }

  fs.renameSync(tempPath, filepath);

  const stats = fs.statSync(filepath);
  const sizeBytes = stats.size;

  const historyRecord = await prisma.backupHistory.create({
    data: {
      filename,
      filepath,
      backupType,
      status: "Success",
      sizeBytes,
      softwareVersion: APP_VERSION,
    },
  });

  console.log(`[Backup] ${backupType} backup created: ${filename} (${(sizeBytes / 1024 / 1024).toFixed(2)} MB)`);

  tryCloudUpload(historyRecord.id).catch((err) => {
    console.error(`[Backup] Cloud upload failed for ${filename}:`, err);
  });

  return { success: true, filename, filepath, sizeBytes };
}

/** Recursively add a directory to a zip under a given zip path prefix */
function _addDirectoryToZip(zip: AdmZip, dirPath: string, zipPrefix: string) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    const zipPath = `${zipPrefix}/${entry.name}`;
    if (entry.isDirectory()) {
      _addDirectoryToZip(zip, fullPath, zipPath);
    } else {
      zip.addLocalFile(fullPath, zipPrefix);
    }
  }
}

// ─── Validate Backup ────────────────────────────────────────────────────────────

interface ValidationResult {
  valid: boolean;
  errors: string[];
  metadata?: Record<string, unknown>;
}

export function validateBackup(zipPath: string): ValidationResult {
  const errors: string[] = [];

  if (!fs.existsSync(zipPath)) {
    return { valid: false, errors: ["Backup file does not exist"] };
  }

  try {
    const zip = new AdmZip(zipPath);
    const entries = zip.getEntries();
    const entryNames = entries.map((e) => e.entryName);

    // Security: Reject any unsafe entry paths (Zip Slip / unexpected files)
    for (const entry of entries) {
      if (!isSafeZipEntryName(entry.entryName)) {
        errors.push(`Unsafe or disallowed archive entry: ${entry.entryName}`);
      }
    }

    if (!entryNames.includes("database.db")) {
      errors.push("Missing database.db in backup");
    } else {
      const dbEntry = zip.getEntry("database.db");
      const dbBuf = dbEntry?.getData();
      if (!dbBuf || dbBuf.length < 100 || dbBuf.subarray(0, 16).toString("utf8") !== SQLITE_HEADER) {
        errors.push("database.db is not a valid SQLite database");
      } else {
        // Verify SQLite database integrity on a temporary file
        const tmpVerifyPath = path.join(os.tmpdir(), `bm_verify_${Date.now()}_${Math.random().toString(36).slice(2)}.db`);
        try {
          fs.writeFileSync(tmpVerifyPath, dbBuf);
          const testDb = new Database(tmpVerifyPath, { readonly: true });
          try {
            const check = testDb.pragma("integrity_check") as Array<{ integrity_check?: string }>;
            if (!check?.[0] || check[0].integrity_check !== "ok") {
              errors.push("database.db failed SQLite integrity check");
            }
          } finally {
            testDb.close();
          }
        } catch {
          errors.push("database.db could not be opened or verified");
        } finally {
          if (fs.existsSync(tmpVerifyPath)) {
            try { fs.unlinkSync(tmpVerifyPath); } catch { /* ignore */ }
          }
        }
      }
    }

    if (!entryNames.includes("metadata.json")) {
      errors.push("Missing metadata.json in backup");
    }

    let metadata: Record<string, unknown> | undefined;
    const metaEntry = zip.getEntry("metadata.json");
    if (metaEntry) {
      try {
        metadata = JSON.parse(metaEntry.getData().toString("utf8"));
      } catch {
        errors.push("metadata.json is corrupted");
      }
    }

    return { valid: errors.length === 0, errors, metadata };
  } catch {
    return { valid: false, errors: ["Backup ZIP file is corrupted or unreadable"] };
  }
}

// ─── Restore Backup ─────────────────────────────────────────────────────────────

export async function restoreBackup(zipPath: string): Promise<{ success: boolean; error?: string }> {
  // 1. Strict validation (Zip Slip + SQLite integrity check)
  const validation = validateBackup(zipPath);
  if (!validation.valid) {
    return { success: false, error: `Validation failed: ${validation.errors.join(", ")}` };
  }

  try {
    const projectRoot = getProjectRoot();
    const zip = new AdmZip(zipPath);

    // 2. Create a full safety backup before overwriting live database
    const safetyDir = getBackupDir();
    const safetyPath = path.join(safetyDir, `pre_restore_safety_${Date.now()}.zip`);
    try {
      const safetyZip = new AdmZip();
      const tempSafetyDb = safetyPath + ".db.tmp";
      try {
        createSafeDatabaseSnapshot(tempSafetyDb);
        safetyZip.addLocalFile(tempSafetyDb, "", "database.db");
      } finally {
        if (fs.existsSync(tempSafetyDb)) {
          try { fs.unlinkSync(tempSafetyDb); } catch { /* ignore */ }
        }
      }
      safetyZip.addFile(
        "metadata.json",
        Buffer.from(JSON.stringify({ backupDate: new Date().toISOString(), backupType: "PreRestoreSafety", softwareVersion: APP_VERSION }, null, 2))
      );
      safetyZip.writeZip(safetyPath);
    } catch (safetyErr) {
      console.warn("[Backup] Could not create full pre-restore ZIP safety backup:", safetyErr);
    }

    // 3. Restore database safely (handling WAL sidecar files)
    const dbEntry = zip.getEntry("database.db");
    if (dbEntry) {
      const dbPath = getDbPath();
      const dbBackupPath = dbPath + ".pre-restore-backup";
      const walPath = dbPath + "-wal";
      const shmPath = dbPath + "-shm";

      await prisma.$disconnect();

      if (fs.existsSync(dbPath)) {
        fs.copyFileSync(dbPath, dbBackupPath);
      }

      try {
        if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
        if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);

        const tmpWritePath = dbPath + ".restoring.tmp";
        fs.writeFileSync(tmpWritePath, dbEntry.getData());
        fs.renameSync(tmpWritePath, dbPath);
      } catch (err) {
        if (fs.existsSync(dbBackupPath)) {
          fs.copyFileSync(dbBackupPath, dbPath);
        }
        throw err;
      }

      if (fs.existsSync(dbBackupPath)) {
        fs.unlinkSync(dbBackupPath);
      }
    }

    // 4. Restore uploads into runtime uploads/ directory with strict path confinement
    const uploadsDir = path.resolve(projectRoot, "uploads");
    const uploadEntries = zip.getEntries().filter((e) => e.entryName.replace(/\\/g, "/").startsWith("uploads/"));

    if (uploadEntries.length > 0) {
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      for (const entry of uploadEntries) {
        if (entry.isDirectory) continue;
        const normalized = entry.entryName.replace(/\\/g, "/");
        if (!isSafeZipEntryName(normalized)) continue;
        const relativePath = normalized.slice("uploads/".length);
        if (!relativePath) continue;

        const targetPath = path.resolve(uploadsDir, relativePath);
        if (!targetPath.startsWith(uploadsDir + path.sep)) {
          throw new Error(`Blocked unsafe upload restore path: ${entry.entryName}`);
        }

        const targetDir = path.dirname(targetPath);
        if (!fs.existsSync(targetDir)) {
          fs.mkdirSync(targetDir, { recursive: true });
        }
        fs.writeFileSync(targetPath, entry.getData());
      }
    }

    console.log(`[Backup] Restore completed from: ${zipPath}`);
    return { success: true };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Unknown error";
    console.error("[Backup] Restore failed:", errorMsg);
    return { success: false, error: errorMsg };
  }
}

// ─── Retention Policy ───────────────────────────────────────────────────────────

export async function applyRetentionPolicy(): Promise<void> {
  try {
    const settings = await prisma.backupSettings.findFirst({ where: { id: 1 } });
    const retainDaily = settings?.retainDailyCount ?? 30;
    const retainMonthly = settings?.retainMonthlyCount ?? 12;

    const allBackups = await prisma.backupHistory.findMany({
      where: { status: "Success" },
      orderBy: { backupDate: "desc" },
    });

    if (allBackups.length === 0) return;

    const dailyToKeep = allBackups.slice(0, retainDaily);
    const remaining = allBackups.slice(retainDaily);

    const monthlyMap = new Map<string, typeof allBackups[0]>();
    for (const backup of remaining) {
      const monthKey = backup.backupDate.toISOString().slice(0, 7);
      if (!monthlyMap.has(monthKey)) {
        monthlyMap.set(monthKey, backup);
      }
    }

    const monthlyToKeep = Array.from(monthlyMap.values()).slice(0, retainMonthly);
    const keepIds = new Set([
      ...dailyToKeep.map((b) => b.id),
      ...monthlyToKeep.map((b) => b.id),
    ]);

    for (const backup of allBackups) {
      if (!keepIds.has(backup.id)) {
        if (fs.existsSync(backup.filepath)) {
          try {
            fs.unlinkSync(backup.filepath);
          } catch {
            console.error(`[Backup] Failed to delete backup file: ${backup.filepath}`);
          }
        }
        await prisma.backupHistory.delete({ where: { id: backup.id } });
      }
    }

    console.log("[Backup] Retention policy applied");
  } catch (err) {
    console.error("[Backup] Retention policy error:", err);
  }
}

// ─── Backup History Helpers ─────────────────────────────────────────────────────

export async function getBackupHistory() {
  return prisma.backupHistory.findMany({
    orderBy: { backupDate: "desc" },
  });
}

export async function deleteBackupById(id: number): Promise<{ success: boolean; error?: string }> {
  try {
    const backup = await prisma.backupHistory.findUnique({ where: { id } });
    if (!backup) return { success: false, error: "Backup not found" };

    if (fs.existsSync(backup.filepath)) {
      fs.unlinkSync(backup.filepath);
    }

    await prisma.backupHistory.delete({ where: { id } });
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Unknown error" };
  }
}

export async function getBackupSettings() {
  let settings = await prisma.backupSettings.findFirst({ where: { id: 1 } });
  if (!settings) {
    settings = await prisma.backupSettings.create({ data: { id: 1 } });
  }
  return settings;
}

export async function updateBackupSettings(data: {
  cloudEnabled?: boolean;
  cloudProvider?: string;
  backupFrequency?: string;
  backupTime?: string;
  retainDailyCount?: number;
  retainMonthlyCount?: number;
  googleDriveTokens?: string | null;
  googleDriveFolderId?: string | null;
  googleConnected?: boolean;
  connectedEmail?: string | null;
}) {
  return prisma.backupSettings.upsert({
    where: { id: 1 },
    update: data,
    create: { id: 1, ...data },
  });
}

// ─── Backup Status (for Dashboard Widget) ───────────────────────────────────────

export async function getBackupStatus() {
  const settings = await getBackupSettings();

  const lastLocal = await prisma.backupHistory.findFirst({
    where: { status: "Success" },
    orderBy: { backupDate: "desc" },
  });

  const lastCloud = await prisma.backupHistory.findFirst({
    where: { cloudStatus: "Uploaded" },
    orderBy: { backupDate: "desc" },
  });

  const pendingCount = await prisma.backupHistory.count({
    where: { cloudStatus: "Pending" },
  });

  let nextBackup: string | null = null;
  if (settings.backupFrequency !== "manual") {
    const [h, m] = (settings.backupTime || "02:00").split(":").map(Number);
    const now = new Date();
    const next = new Date(now);
    next.setHours(h, m, 0, 0);
    if (next <= now) {
      next.setDate(next.getDate() + (settings.backupFrequency === "weekly" ? 7 : 1));
    }
    nextBackup = next.toISOString();
  }

  return {
    local: lastLocal
      ? {
          status: "Success" as const,
          date: lastLocal.backupDate.toISOString(),
          filename: lastLocal.filename,
          sizeBytes: lastLocal.sizeBytes,
        }
      : null,
    cloud: lastCloud
      ? {
          status: "Uploaded" as const,
          date: lastCloud.backupDate.toISOString(),
          filename: lastCloud.filename,
        }
      : null,
    cloudEnabled: settings.cloudEnabled,
    googleConnected: settings.googleConnected,
    pendingUploads: pendingCount,
    nextBackup,
    backupFrequency: settings.backupFrequency,
  };
}
