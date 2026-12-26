-- CreateTable
CREATE TABLE "FarmhouseQuotation" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "businessId" INTEGER NOT NULL DEFAULT 2,
    "quotationNumber" TEXT NOT NULL,
    "clientId" INTEGER NOT NULL,
    "propertyId" INTEGER NOT NULL,
    "checkInDate" TEXT NOT NULL,
    "checkInTime" TEXT NOT NULL DEFAULT '12:00',
    "checkOutDate" TEXT NOT NULL,
    "checkOutTime" TEXT NOT NULL DEFAULT '10:00',
    "guests" INTEGER NOT NULL DEFAULT 0,
    "daysCount" INTEGER NOT NULL DEFAULT 1,
    "pricePerDay" REAL NOT NULL DEFAULT 0,
    "rentAmount" REAL NOT NULL DEFAULT 0,
    "facilitiesJson" TEXT NOT NULL DEFAULT '[]',
    "facilitiesAmount" REAL NOT NULL DEFAULT 0,
    "discountAmount" REAL NOT NULL DEFAULT 0,
    "taxPercent" REAL NOT NULL DEFAULT 0,
    "taxAmount" REAL NOT NULL DEFAULT 0,
    "totalAmount" REAL NOT NULL DEFAULT 0,
    "terms" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'Draft',
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "FarmhouseQuotation_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "FarmhouseQuotation_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "FarmhouseQuotation_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "FarmhouseProperty" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FarmhouseEvent" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "businessId" INTEGER NOT NULL DEFAULT 2,
    "eventNumber" TEXT NOT NULL,
    "farmhouseQuotationId" INTEGER,
    "clientId" INTEGER NOT NULL,
    "propertyId" INTEGER NOT NULL,
    "checkInDate" TEXT NOT NULL,
    "checkInTime" TEXT NOT NULL DEFAULT '12:00',
    "checkOutDate" TEXT NOT NULL,
    "checkOutTime" TEXT NOT NULL DEFAULT '10:00',
    "guests" INTEGER NOT NULL DEFAULT 0,
    "actualGuests" INTEGER,
    "actualCheckInTime" TEXT NOT NULL DEFAULT '',
    "actualCheckOutTime" TEXT NOT NULL DEFAULT '',
    "daysCount" INTEGER NOT NULL DEFAULT 1,
    "pricePerDay" REAL NOT NULL DEFAULT 0,
    "rentAmount" REAL NOT NULL DEFAULT 0,
    "facilitiesJson" TEXT NOT NULL DEFAULT '[]',
    "facilitiesAmount" REAL NOT NULL DEFAULT 0,
    "extraCharges" REAL NOT NULL DEFAULT 0,
    "extraChargesNote" TEXT NOT NULL DEFAULT '',
    "damageDeduction" REAL NOT NULL DEFAULT 0,
    "discountAmount" REAL NOT NULL DEFAULT 0,
    "taxPercent" REAL NOT NULL DEFAULT 0,
    "taxAmount" REAL NOT NULL DEFAULT 0,
    "totalAmount" REAL NOT NULL DEFAULT 0,
    "advanceAmount" REAL NOT NULL DEFAULT 0,
    "advanceDate" TEXT NOT NULL DEFAULT '',
    "advanceMethod" TEXT NOT NULL DEFAULT 'Cash',
    "advanceRef" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'Tentative',
    "terms" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "FarmhouseEvent_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "FarmhouseEvent_farmhouseQuotationId_fkey" FOREIGN KEY ("farmhouseQuotationId") REFERENCES "FarmhouseQuotation" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "FarmhouseEvent_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "FarmhouseEvent_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "FarmhouseProperty" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SecurityDeposit" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "businessId" INTEGER NOT NULL DEFAULT 2,
    "farmhouseEventId" INTEGER NOT NULL,
    "propertyId" INTEGER NOT NULL,
    "clientId" INTEGER NOT NULL,
    "depositAmount" REAL NOT NULL DEFAULT 0,
    "receivedDate" TEXT NOT NULL DEFAULT '',
    "paymentMethod" TEXT NOT NULL DEFAULT 'Cash',
    "referenceNumber" TEXT NOT NULL DEFAULT '',
    "deductionAmount" REAL NOT NULL DEFAULT 0,
    "deductionReason" TEXT NOT NULL DEFAULT '',
    "refundedAmount" REAL NOT NULL DEFAULT 0,
    "refundDate" TEXT NOT NULL DEFAULT '',
    "refundMethod" TEXT NOT NULL DEFAULT '',
    "refundRef" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'Held',
    "notes" TEXT NOT NULL DEFAULT '',
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SecurityDeposit_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SecurityDeposit_farmhouseEventId_fkey" FOREIGN KEY ("farmhouseEventId") REFERENCES "FarmhouseEvent" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SecurityDeposit_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "FarmhouseProperty" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SecurityDeposit_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "FarmhouseQuotation_quotationNumber_key" ON "FarmhouseQuotation"("quotationNumber");
CREATE UNIQUE INDEX "FarmhouseEvent_eventNumber_key" ON "FarmhouseEvent"("eventNumber");

-- RedefineTables
-- Add nullable farmhouseEventId column to Bill while preserving all existing rows & snapshots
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
    "farmhouseEventId" INTEGER,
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
    CONSTRAINT "Bill_cateringEventId_fkey" FOREIGN KEY ("cateringEventId") REFERENCES "CateringEvent" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Bill_farmhouseEventId_fkey" FOREIGN KEY ("farmhouseEventId") REFERENCES "FarmhouseEvent" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "new_Bill" (
    "id", "businessId", "billNumber", "billDate", "clientId", "customerName", "customerAddress",
    "quotationId", "cateringEventId", "totalAmount", "lessAdvance", "balanceAmount",
    "gstEnabled", "gstPercent", "gstAmount", "finalAmount", "isDirectTotal", "amountInWords",
    "notes", "deletedAt", "createdAt", "updatedAt"
)
SELECT
    "id", "businessId", "billNumber", "billDate", "clientId", "customerName", "customerAddress",
    "quotationId", "cateringEventId", "totalAmount", "lessAdvance", "balanceAmount",
    "gstEnabled", "gstPercent", "gstAmount", "finalAmount", "isDirectTotal", "amountInWords",
    "notes", "deletedAt", "createdAt", "updatedAt"
FROM "Bill";

DROP TABLE "Bill";
ALTER TABLE "new_Bill" RENAME TO "Bill";
CREATE UNIQUE INDEX "Bill_billNumber_key" ON "Bill"("billNumber");
