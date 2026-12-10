import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import path from 'path';
import os from 'os';
import fs from 'fs';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/** Returns the path to the SQLite database file */
export function getDbPath(): string {
  // In production (Electron), use AppData so updates never touch data
  if (process.env.NODE_ENV === 'production' || process.env.ELECTRON === 'true') {
    const appDataDir = path.join(os.homedir(), 'AppData', 'Roaming', 'BusinessManager');
    if (!fs.existsSync(appDataDir)) {
      fs.mkdirSync(appDataDir, { recursive: true });
    }
    const dbPath = path.join(appDataDir, 'business.db');
    // On first production run, copy dev.db if business.db doesn't exist yet
    if (!fs.existsSync(dbPath)) {
      const devDb = path.join(process.cwd(), 'dev.db');
      if (fs.existsSync(devDb)) {
        fs.copyFileSync(devDb, dbPath);
      }
    }
    return dbPath;
  }
  // In development, use project-local dev.db
  return path.join(process.cwd(), 'dev.db');
}

function createPrismaClient() {
  const dbPath = getDbPath();
  const adapter = new PrismaBetterSqlite3({
    url: `file:${dbPath}`,
    // Enable WAL mode for concurrent read safety and corruption prevention
    pragmas: {
      journal_mode: 'WAL',
      busy_timeout: '5000',
      foreign_keys: 'ON',
    },
  });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;


