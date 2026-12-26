-- Phase D: Add CateringEvent tables and nullable Bill.cateringEventId link.
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;

CREATE TABLE "CateringEvent" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "businessId" INTEGER NOT NULL DEFAULT 1,
    "eventNumber" TEXT NOT NULL,
    "quotationId" INTEGER,
    "clientId" INTEGER NOT NULL,
    "venue" TEXT NOT NULL DEFAULT '',
    "eventAddress" TEXT NOT NULL DEFAULT '',
    "eventType" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'Tentative',
    "advanceAmount" REAL NOT NULL DEFAULT 0,
    "advanceDate" TEXT NOT NULL DEFAULT '',
    "advanceMethod" TEXT NOT NULL DEFAULT 'Cash',
    "advanceRef" TEXT NOT NULL DEFAULT '',
    "decorationCharge" REAL NOT NULL DEFAULT 0,
    "liveCounterCharge" REAL NOT NULL DEFAULT 0,
    "otherCharges" REAL NOT NULL DEFAULT 0,
    "otherChargesNote" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CateringEvent_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CateringEvent_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "CateringEvent_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "CateringEvent_eventNumber_key" ON "CateringEvent"("eventNumber");
CREATE INDEX "CateringEvent_businessId_idx" ON "CateringEvent"("businessId");
CREATE INDEX "CateringEvent_clientId_idx" ON "CateringEvent"("clientId");

CREATE TABLE "CateringEventDay" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "cateringEventId" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    CONSTRAINT "CateringEventDay_cateringEventId_fkey" FOREIGN KEY ("cateringEventId") REFERENCES "CateringEvent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "CateringEventDay_date_idx" ON "CateringEventDay"("date");

CREATE TABLE "CateringEventSession" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "cateringEventDayId" INTEGER NOT NULL,
    "time" TEXT NOT NULL,
    "guests" INTEGER NOT NULL DEFAULT 0,
    "ratePerPerson" REAL NOT NULL DEFAULT 0,
    CONSTRAINT "CateringEventSession_cateringEventDayId_fkey" FOREIGN KEY ("cateringEventDayId") REFERENCES "CateringEventDay" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "CateringEventItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "cateringEventSessionId" INTEGER NOT NULL,
    "foodItemId" INTEGER,
    "customName" TEXT,
    "customCategoryName" TEXT,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "CateringEventItem_cateringEventSessionId_fkey" FOREIGN KEY ("cateringEventSessionId") REFERENCES "CateringEventSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Add optional cateringEventId to Bill (preserving all existing rows & snapshots)
CREATE TABLE "new_Bill" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "businessId" INTEGER NOT NULL DEFAULT 1,
    "billNumber" TEXT NOT NULL,
    "billDate" TEXT NOT NULL,
    "clientId" INTEGER,
    "customerName" TEXT NOT NULL,
    "customerAddress" TEXT NOT NULL DEFAULT '',
    "quotationId" INTEGER,
    "cateringEventId" INTEGER,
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
    CONSTRAINT "Bill_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Bill_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Bill_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Bill_cateringEventId_fkey" FOREIGN KEY ("cateringEventId") REFERENCES "CateringEvent" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "new_Bill" (
    "id", "businessId", "billNumber", "billDate", "clientId", "customerName", "customerAddress",
    "quotationId", "cateringEventId", "totalAmount", "lessAdvance", "balanceAmount", "gstEnabled",
    "gstPercent", "gstAmount", "finalAmount", "isDirectTotal", "amountInWords",
    "notes", "deletedAt", "createdAt", "updatedAt"
)
SELECT
    "id", "businessId", "billNumber", "billDate", "clientId", "customerName", "customerAddress",
    "quotationId", NULL, "totalAmount", "lessAdvance", "balanceAmount", "gstEnabled",
    "gstPercent", "gstAmount", "finalAmount", "isDirectTotal", "amountInWords",
    "notes", "deletedAt", "createdAt", "updatedAt"
FROM "Bill";

DROP TABLE "Bill";
ALTER TABLE "new_Bill" RENAME TO "Bill";
CREATE UNIQUE INDEX "Bill_billNumber_key" ON "Bill"("billNumber");
CREATE INDEX "Bill_businessId_idx" ON "Bill"("businessId");
CREATE INDEX "Bill_clientId_idx" ON "Bill"("clientId");
CREATE INDEX "Bill_cateringEventId_idx" ON "Bill"("cateringEventId");

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
