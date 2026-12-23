import path from "path";
import os from "os";

/** Returns true when running inside the CatNess Electron desktop app. */
export function isDesktopMode(): boolean {
  return process.env.CATNESS_DESKTOP === "1";
}

/** Returns the base directory for CatNess runtime data (desktop mode) or cwd. */
export function getDataDir(): string {
  if (process.env.CATNESS_DATA_DIR) {
    return path.resolve(process.env.CATNESS_DATA_DIR);
  }
  return process.cwd();
}

/** Returns the path to the SQLite database file. */
export function getDbPath(): string {
  if (process.env.DATABASE_PATH) {
    return path.resolve(process.env.DATABASE_PATH);
  }
  return path.join(getDataDir(), "dev.db");
}

/** Returns the directory where runtime uploads (e.g. cash book attachments) are stored. */
export function getUploadsDir(): string {
  if (process.env.CATNESS_UPLOADS_DIR) {
    return path.resolve(process.env.CATNESS_UPLOADS_DIR);
  }
  return path.join(getDataDir(), "uploads");
}

/** Returns the directory where local backup ZIP archives are stored. */
export function getBackupsDir(): string {
  if (process.env.CATNESS_BACKUPS_DIR) {
    return path.resolve(process.env.CATNESS_BACKUPS_DIR);
  }
  if (process.env.CATNESS_DATA_DIR) {
    return path.join(path.resolve(process.env.CATNESS_DATA_DIR), "Backups");
  }
  const envAppData = process.env.APPDATA;
  if (envAppData) {
    return path.join(envAppData, "BusinessManager", "Backups");
  }
  const parts = ["AppData", "Roaming", "BusinessManager", "Backups"];
  return path.join(os.homedir(), ...parts);
}

/** Returns the path to the desktop config.json file (if applicable). */
export function getConfigPath(): string {
  if (process.env.CATNESS_CONFIG_PATH) {
    return path.resolve(process.env.CATNESS_CONFIG_PATH);
  }
  return path.join(getDataDir(), "config.json");
}
