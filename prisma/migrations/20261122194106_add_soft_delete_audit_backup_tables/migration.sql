-- AlterTable
ALTER TABLE "Bill" ADD COLUMN "deletedAt" DATETIME;

-- AlterTable
ALTER TABLE "CashBookEntry" ADD COLUMN "deletedAt" DATETIME;

-- AlterTable
ALTER TABLE "Quotation" ADD COLUMN "deletedAt" DATETIME;

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityType" TEXT NOT NULL,
    "entityId" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "changes" TEXT NOT NULL DEFAULT '{}',
    "description" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
