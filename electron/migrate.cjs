const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

/**
 * Formats a Date into a filesystem-safe timestamp string (YYYY-MM-DD_HHMMSS).
 */
function formatTimestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

/**
 * Ensures the standard Prisma `_prisma_migrations` metadata table exists.
 */
function ensureMigrationsTable(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
      "id"                    TEXT PRIMARY KEY NOT NULL,
      "checksum"              TEXT NOT NULL,
      "finished_at"           DATETIME,
      "migration_name"        TEXT NOT NULL,
      "logs"                  TEXT,
      "rolled_back_at"        DATETIME,
      "started_at"            DATETIME NOT NULL DEFAULT current_timestamp,
      "applied_steps_count"   INTEGER UNSIGNED NOT NULL DEFAULT 0
    );
  `);
}

/**
 * Reads sorted migration subdirectories containing migration.sql.
 */
function readMigrations(migrationsDir) {
  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`Migrations directory not found: ${migrationsDir}`);
  }
  const entries = fs.readdirSync(migrationsDir, { withFileTypes: true });
  const migrations = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const sqlPath = path.join(migrationsDir, entry.name, "migration.sql");
    if (!fs.existsSync(sqlPath)) continue;
    const sql = fs.readFileSync(sqlPath, "utf8");
    const checksum = crypto.createHash("sha256").update(sql, "utf8").digest("hex");
    migrations.push({ name: entry.name, sqlPath, sql, checksum });
  }
  migrations.sort((a, b) => a.name.localeCompare(b.name));
  return migrations;
}

/**
 * Creates a WAL-safe backup of an existing SQLite database before applying new migrations.
 */
function backupDatabaseBeforeMigration(db, dbPath, backupsDir, logger) {
  fs.mkdirSync(backupsDir, { recursive: true });
  const backupPath = path.join(backupsDir, `pre_migration_${formatTimestamp()}.db`);
  const uniqueBackupPath = fs.existsSync(backupPath)
    ? path.join(backupsDir, `pre_migration_${formatTimestamp()}_${Date.now()}.db`)
    : backupPath;

  try {
    const escaped = uniqueBackupPath.replace(/'/g, "''");
    db.exec(`VACUUM INTO '${escaped}'`);
  } catch (err) {
    logger?.(`VACUUM INTO failed for pre-migration backup, falling back to file copy: ${err.message}`);
    fs.copyFileSync(dbPath, uniqueBackupPath);
  }

  if (!fs.existsSync(uniqueBackupPath) || fs.statSync(uniqueBackupPath).size === 0) {
    throw new Error(`Failed to verify pre-migration backup at ${uniqueBackupPath}`);
  }

  logger?.(`Created pre-migration database backup: ${uniqueBackupPath}`);
  return uniqueBackupPath;
}

/**
 * Creates an empty SQLite database from Prisma migrations on first run,
 * or backs up an existing database and applies any newly pending migrations.
 * Uses Electron's compiled better-sqlite3 directly (no Node.js / Prisma CLI needed).
 */
function runMigrations({ dbPath, migrationsDir, backupsDir, betterSqlite3Path, logger }) {
  const Database = require(betterSqlite3Path);
  const dbDir = path.dirname(dbPath);
  fs.mkdirSync(dbDir, { recursive: true });

  const dbExisted = fs.existsSync(dbPath) && fs.statSync(dbPath).size > 0;
  const migrations = readMigrations(migrationsDir);
  if (migrations.length === 0) {
    throw new Error(`No migration.sql files found in ${migrationsDir}`);
  }

  const db = new Database(dbPath);
  let backupPath = null;
  const applied = [];

  try {
    db.pragma("busy_timeout = 5000");
    ensureMigrationsTable(db);

    const appliedRows = db
      .prepare(
        `SELECT "migration_name" FROM "_prisma_migrations" WHERE "finished_at" IS NOT NULL AND "rolled_back_at" IS NULL`
      )
      .all();
    const appliedSet = new Set(appliedRows.map((r) => r.migration_name));

    const pending = migrations.filter((m) => !appliedSet.has(m.name));
    if (pending.length === 0) {
      db.pragma("journal_mode = WAL");
      db.pragma("foreign_keys = ON");
      logger?.(`Database is up to date (${appliedSet.size} migrations applied).`);
      return { applied, backupPath, dbExisted };
    }

    // Back up existing database before applying later migrations
    if (dbExisted) {
      const userTables = db
        .prepare(
          `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name != '_prisma_migrations'`
        )
        .all();
      if (appliedSet.size > 0 || userTables.length > 0) {
        backupPath = backupDatabaseBeforeMigration(db, dbPath, backupsDir, logger);
      }
    }

    const insertMigration = db.prepare(`
      INSERT INTO "_prisma_migrations"
        ("id", "checksum", "finished_at", "migration_name", "logs", "rolled_back_at", "started_at", "applied_steps_count")
      VALUES (?, ?, ?, ?, '', NULL, ?, 1)
    `);

    for (const migration of pending) {
      logger?.(`Applying migration: ${migration.name}`);
      // PRAGMA foreign_keys = OFF must run OUTSIDE a transaction in SQLite
      db.pragma("foreign_keys = OFF");
      const startedAt = new Date().toISOString();

      db.exec("BEGIN");
      try {
        db.exec(migration.sql);
        const finishedAt = new Date().toISOString();
        insertMigration.run(
          crypto.randomUUID(),
          migration.checksum,
          finishedAt,
          migration.name,
          startedAt
        );
        db.exec("COMMIT");
        applied.push(migration.name);
      } catch (err) {
        try {
          db.exec("ROLLBACK");
        } catch {
          /* ignore rollback failure */
        }
        throw new Error(`Migration "${migration.name}" failed: ${err.message}`);
      } finally {
        db.pragma("foreign_keys = ON");
      }
    }

    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");

    const fkIssues = db.pragma("foreign_key_check");
    if (Array.isArray(fkIssues) && fkIssues.length > 0) {
      logger?.(`Warning: PRAGMA foreign_key_check reported ${fkIssues.length} issue(s).`);
    }

    logger?.(`Successfully applied ${applied.length} migration(s).`);
    return { applied, backupPath, dbExisted };
  } finally {
    db.close();
  }
}

module.exports = { runMigrations, readMigrations, ensureMigrationsTable };
