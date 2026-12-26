-- Add optional clientId link to Bill while preserving customerName and customerAddress snapshots.
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;

CREATE TABLE "new_Bill" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "billNumber" TEXT NOT NULL,
    "billDate" TEXT NOT NULL,
    "clientId" INTEGER,
    "customerName" TEXT NOT NULL,
    "customerAddress" TEXT NOT NULL DEFAULT '',
    "quotationId" INTEGER,
    "totalAmount" REAL NOT NULL DEFAULT 0,
    "lessAdvance" REAL NOT NULL DEFAULT 0,
    "balanceAmount" REAL NOT NULL DEFAULT 0,
    "gstEnabled" BOOLEAN NOT NULL DEFAULT false,
    "gstPercent" REAL NOT NULL DEFAULT 0,
    "gstAmount" REAL NOT NULL DEFAULT 0,
    "finalAmount" REAL NOT NULL DEFAULT 0,
    "isDirectTotal" BOOLEAN NOT NULL DEFAULT false,
    "amountInWords" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Bill_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Bill_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "new_Bill" (
    "id", "billNumber", "billDate", "clientId", "customerName", "customerAddress",
    "quotationId", "totalAmount", "lessAdvance", "balanceAmount", "gstEnabled",
    "gstPercent", "gstAmount", "finalAmount", "isDirectTotal", "amountInWords",
    "notes", "deletedAt", "createdAt", "updatedAt"
)
SELECT
    "id", "billNumber", "billDate", NULL, "customerName", "customerAddress",
    "quotationId", "totalAmount", "lessAdvance", "balanceAmount", "gstEnabled",
    "gstPercent", "gstAmount", "finalAmount", "isDirectTotal", "amountInWords",
    "notes", "deletedAt", "createdAt", "updatedAt"
FROM "Bill";

DROP TABLE "Bill";
ALTER TABLE "new_Bill" RENAME TO "Bill";
CREATE UNIQUE INDEX "Bill_billNumber_key" ON "Bill"("billNumber");
CREATE INDEX "Bill_clientId_idx" ON "Bill"("clientId");

-- Safe backfill 1: linked quotation's clientId is authoritative.
UPDATE "Bill"
SET "clientId" = (
    SELECT "Quotation"."clientId"
    FROM "Quotation"
    WHERE "Quotation"."id" = "Bill"."quotationId"
)
WHERE "quotationId" IS NOT NULL
  AND EXISTS (
      SELECT 1 FROM "Quotation" WHERE "Quotation"."id" = "Bill"."quotationId"
  );

-- Safe backfill 2: for bills without a quotation, link ONLY on an unambiguous exact (trimmed, case-insensitive) name match.
UPDATE "Bill"
SET "clientId" = (
    SELECT "Client"."id"
    FROM "Client"
    WHERE LOWER(TRIM("Client"."name")) = LOWER(TRIM("Bill"."customerName"))
    LIMIT 1
)
WHERE "quotationId" IS NULL
  AND "clientId" IS NULL
  AND TRIM("customerName") != ''
  AND (
      SELECT COUNT(*)
      FROM "Client"
      WHERE LOWER(TRIM("Client"."name")) = LOWER(TRIM("Bill"."customerName"))
  ) = 1;

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
