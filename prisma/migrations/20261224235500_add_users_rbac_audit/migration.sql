-- Phase A: Add multi-user table (Admin, Owner, NormalUser) and audit log user attribution.
-- Migrates existing AdminAuth row as an active Admin user without dropping AdminAuth.

CREATE TABLE "User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "username" TEXT NOT NULL,
    "displayName" TEXT NOT NULL DEFAULT '',
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'NormalUser',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "tokenVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- Preserve existing admin account as Admin role
INSERT OR IGNORE INTO "User" (
    "id", "username", "displayName", "passwordHash", "role", "isActive", "tokenVersion", "createdAt", "updatedAt"
)
SELECT
    1, "username", "username", "passwordHash", 'Admin', true, "tokenVersion", "createdAt", "updatedAt"
FROM "AdminAuth"
WHERE "id" = 1;

-- Track which user made each audited change
ALTER TABLE "AuditLog" ADD COLUMN "userId" INTEGER;
ALTER TABLE "AuditLog" ADD COLUMN "username" TEXT;
