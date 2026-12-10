import AdmZip from "adm-zip";
import path from "path";
import fs from "fs";
import os from "os";
import { prisma, getDbPath } from "./prisma";
import { tryCloudUpload } from "./googleDriveService";
import Database from "better-sqlite3";

// ─── Constants ─────────────────────────────────────────────────────────────────
const APP_VERSION = "1.0.0";

/** Returns the AppData backup directory for storing backups */
export function getBackupDir(): string {
  const appDataDir = path.join(os.homedir(), "AppData", "Roaming", "BusinessManager", "Backups");
  if (!fs.existsSync(appDataDir)) {
    fs.mkdirSync(appDataDir, { recursive: true });
  }
  return appDataDir;
}

/** Get the project root (where dev.db lives) */
function getProjectRoot(): string {
  return process.cwd();
}

/**
 * Creates a safe snapshot copy of the SQLite database using VACUUM INTO.
 * This is safe to call even while the database is being written to (WAL mode).
 * Returns the path to the temporary snapshot file.
 */
function createSafeDatabaseSnapshot(destPath: string): void {
  const dbPath = getDbPath();
  if (!fs.existsSync(dbPath)) {
    throw new Error("Database file not found");
  }
  // VACUUM INTO creates a consistent snapshot even during concurrent writes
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

    // Generate filename: 2027-07-18_020000.zip
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, "0");
    const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const timeStr = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const filename = `${dateStr}_${timeStr}.zip`;
    const filepath = path.join(backupDir, filename);

    // Ensure we never overwrite an existing backup
    if (fs.existsSync(filepath)) {
      const altFilename = `${dateStr}_${timeStr}_${Date.now()}.zip`;
      const altFilepath = path.join(backupDir, altFilename);
      return await _createZipBackup(projectRoot, altFilepath, altFilename, backupType);
    }

    return await _createZipBackup(projectRoot, filepath, filename, backupType);
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Unknown error";
    console.error("[Backup] Failed to create backup:", errorMsg);

    // Log failure to history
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
      // If even logging fails, just console.error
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
    // Fallback: direct copy if VACUUM INTO fails (e.g. very old SQLite)
    console.warn("[Backup] VACUUM INTO failed, falling back to direct copy:", snapshotErr);
    const dbPath = getDbPath();
    if (fs.existsSync(dbPath)) {
      zip.addLocalFile(dbPath, "", "database.db");
    }
  } finally {
    // Clean up temp snapshot
    if (fs.existsSync(tempDbPath)) {
      try { fs.unlinkSync(tempDbPath); } catch { /* ignore */ }
    }
  }

  // 2. Add uploads directory (all uploaded files)
  const uploadsDir = path.join(projectRoot, "public", "uploads");
  if (fs.existsSync(uploadsDir)) {
    _addDirectoryToZip(zip, uploadsDir, "uploads");
  }

  // 3. Add metadata
  // Fetch company name dynamically for metadata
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

  // Verify temp file exists and is valid
  if (!fs.existsSync(tempPath)) {
    throw new Error("Failed to write temporary backup file");
  }

  // Rename temp to final
  fs.renameSync(tempPath, filepath);

  const stats = fs.statSync(filepath);
  const sizeBytes = stats.size;

  // Log to backup history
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

  // Attempt cloud upload in background (non-blocking)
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

    // Check required files
    if (!entryNames.includes("database.db")) {
      errors.push("Missing database.db in backup");
    }

    if (!entryNames.includes("metadata.json")) {
      errors.push("Missing metadata.json in backup");
    }

    // Parse metadata if exists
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
  // 1. Validate first
  const validation = validateBackup(zipPath);
  if (!validation.valid) {
    return { success: false, error: `Validation failed: ${validation.errors.join(", ")}` };
  }

  try {
    const projectRoot = getProjectRoot();
    const zip = new AdmZip(zipPath);

    // 2. Restore database
    const dbEntry = zip.getEntry("database.db");
    if (dbEntry) {
      const dbPath = getDbPath();
      const dbBackupPath = dbPath + ".pre-restore-backup";

      // Create a safety backup of current database before overwriting
      if (fs.existsSync(dbPath)) {
        fs.copyFileSync(dbPath, dbBackupPath);
      }

      try {
        fs.writeFileSync(dbPath, dbEntry.getData());
      } catch (err) {
        // Rollback: restore the pre-restore backup
        if (fs.existsSync(dbBackupPath)) {
          fs.copyFileSync(dbBackupPath, dbPath);
        }
        throw err;
      }

      // Clean up the safety backup on success
      if (fs.existsSync(dbBackupPath)) {
        fs.unlinkSync(dbBackupPath);
      }
    }

    // 3. Restore uploads directory
    const uploadsDir = path.join(projectRoot, "public", "uploads");
    const uploadEntries = zip.getEntries().filter((e) => e.entryName.startsWith("uploads/"));

    if (uploadEntries.length > 0) {
      // Ensure uploads dir exists
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }

      // Extract upload files
      for (const entry of uploadEntries) {
        if (entry.isDirectory) continue;
        const relativePath = entry.entryName.replace("uploads/", "");
        if (!relativePath) continue;
        const targetPath = path.join(uploadsDir, relativePath);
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

    // Keep the last N daily backups
    const dailyToKeep = allBackups.slice(0, retainDaily);
    const remaining = allBackups.slice(retainDaily);

    // From the remaining, keep one per month (the latest one per month) up to retainMonthly
    const monthlyMap = new Map<string, typeof allBackups[0]>();
    for (const backup of remaining) {
      const monthKey = backup.backupDate.toISOString().slice(0, 7); // YYYY-MM
      if (!monthlyMap.has(monthKey)) {
        monthlyMap.set(monthKey, backup);
      }
    }

    const monthlyToKeep = Array.from(monthlyMap.values()).slice(0, retainMonthly);
    const keepIds = new Set([
      ...dailyToKeep.map((b) => b.id),
      ...monthlyToKeep.map((b) => b.id),
    ]);

    // Delete backups not in the keep set
    for (const backup of allBackups) {
      if (!keepIds.has(backup.id)) {
        // Delete the file
        if (fs.existsSync(backup.filepath)) {
          try {
            fs.unlinkSync(backup.filepath);
          } catch {
            console.error(`[Backup] Failed to delete backup file: ${backup.filepath}`);
          }
        }
        // Delete the DB record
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

    // Delete file
    if (fs.existsSync(backup.filepath)) {
      fs.unlinkSync(backup.filepath);
    }

    // Delete record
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

  // Last successful local backup
  const lastLocal = await prisma.backupHistory.findFirst({
    where: { status: "Success" },
    orderBy: { backupDate: "desc" },
  });

  // Last successful cloud backup
  const lastCloud = await prisma.backupHistory.findFirst({
    where: { cloudStatus: "Uploaded" },
    orderBy: { backupDate: "desc" },
  });

  // Pending uploads count
  const pendingCount = await prisma.backupHistory.count({
    where: { cloudStatus: "Pending" },
  });

  // Next backup time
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
