import cron, { type ScheduledTask } from "node-cron";
import { createLocalBackup, applyRetentionPolicy, getBackupSettings } from "./backupService";
import { uploadPendingBackups } from "./googleDriveService";
import { prisma } from "./prisma";

let cronTask: ScheduledTask | null = null;
let initialized = false;

/**
 * Initialize the backup scheduler.
 * - Checks if a backup was missed (last backup > 24h ago) and runs one immediately.
 * - Schedules a daily cron job at the configured time (default: 2:00 AM).
 * - Retries any pending cloud uploads from previous sessions.
 */
export async function initBackupScheduler(): Promise<void> {
  if (initialized) return;
  initialized = true;

  console.log("[BackupScheduler] Initializing...");

  try {
    // Check for missed backup on startup
    await checkAndRunMissedBackup();

    // Schedule the recurring backup
    await scheduleBackup();

    // Retry any pending cloud uploads (non-blocking)
    uploadPendingBackups().catch((err) => {
      console.error("[BackupScheduler] Failed to process pending uploads:", err);
    });

    console.log("[BackupScheduler] Initialized successfully");
  } catch (err) {
    console.error("[BackupScheduler] Failed to initialize:", err);
  }
}

/**
 * Check if the last successful backup is older than 24 hours.
 * If yes, run a backup immediately.
 */
async function checkAndRunMissedBackup(): Promise<void> {
  try {
    const lastBackup = await prisma.backupHistory.findFirst({
      where: { status: "Success" },
      orderBy: { backupDate: "desc" },
    });

    const now = new Date();

    if (!lastBackup) {
      // No backup exists at all — create the first one
      console.log("[BackupScheduler] No previous backup found. Creating initial backup...");
      await createLocalBackup("Automatic");
      await applyRetentionPolicy();
      return;
    }

    const hoursSinceLastBackup =
      (now.getTime() - lastBackup.backupDate.getTime()) / (1000 * 60 * 60);

    if (hoursSinceLastBackup >= 24) {
      console.log(
        `[BackupScheduler] Last backup was ${hoursSinceLastBackup.toFixed(1)}h ago. Running missed backup...`
      );
      await createLocalBackup("Automatic");
      await applyRetentionPolicy();
    } else {
      console.log(
        `[BackupScheduler] Last backup was ${hoursSinceLastBackup.toFixed(1)}h ago. No missed backup.`
      );
    }
  } catch (err) {
    console.error("[BackupScheduler] Error checking missed backup:", err);
  }
}

/**
 * Schedule the daily backup cron job.
 * Reads backupTime from BackupSettings (default "02:00").
 */
async function scheduleBackup(): Promise<void> {
  // Stop existing cron if re-scheduling
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
  }

  try {
    const settings = await getBackupSettings();
    const frequency = settings.backupFrequency;

    if (frequency === "manual") {
      console.log("[BackupScheduler] Backup frequency is manual. No cron scheduled.");
      return;
    }

    // Parse time "HH:mm"
    const [hours, minutes] = (settings.backupTime || "02:00").split(":").map(Number);
    const cronMinute = isNaN(minutes) ? 0 : minutes;
    const cronHour = isNaN(hours) ? 2 : hours;

    let cronExpression: string;
    if (frequency === "weekly") {
      // Run every Sunday at the specified time
      cronExpression = `${cronMinute} ${cronHour} * * 0`;
    } else {
      // Daily
      cronExpression = `${cronMinute} ${cronHour} * * *`;
    }

    cronTask = cron.schedule(cronExpression, async () => {
      console.log(`[BackupScheduler] Scheduled backup triggered at ${new Date().toISOString()}`);
      try {
        await createLocalBackup("Automatic");
        await applyRetentionPolicy();

        // Retry any pending cloud uploads after scheduled backup
        await uploadPendingBackups();
      } catch (err) {
        console.error("[BackupScheduler] Scheduled backup failed:", err);
      }
    });

    console.log(
      `[BackupScheduler] Cron scheduled: "${cronExpression}" (${frequency} at ${String(cronHour).padStart(2, "0")}:${String(cronMinute).padStart(2, "0")})`
    );
  } catch (err) {
    console.error("[BackupScheduler] Failed to schedule backup:", err);
  }
}

/** Re-initialize the scheduler (called when settings change) */
export async function restartBackupScheduler(): Promise<void> {
  initialized = false;
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
  }
  await initBackupScheduler();
}
