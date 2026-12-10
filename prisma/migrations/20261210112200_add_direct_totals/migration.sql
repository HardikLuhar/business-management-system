-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Bill" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "billNumber" TEXT NOT NULL,
    "billDate" TEXT NOT NULL,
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
    CONSTRAINT "Bill_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Bill" ("amountInWords", "balanceAmount", "billDate", "billNumber", "createdAt", "customerAddress", "customerName", "deletedAt", "finalAmount", "gstAmount", "gstEnabled", "gstPercent", "id", "lessAdvance", "notes", "quotationId", "totalAmount", "updatedAt") SELECT "amountInWords", "balanceAmount", "billDate", "billNumber", "createdAt", "customerAddress", "customerName", "deletedAt", "finalAmount", "gstAmount", "gstEnabled", "gstPercent", "id", "lessAdvance", "notes", "quotationId", "totalAmount", "updatedAt" FROM "Bill";
DROP TABLE "Bill";
ALTER TABLE "new_Bill" RENAME TO "Bill";
CREATE UNIQUE INDEX "Bill_billNumber_key" ON "Bill"("billNumber");
CREATE TABLE "new_Quotation" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quotationNumber" TEXT NOT NULL,
    "quotationType" TEXT NOT NULL DEFAULT 'Catering + Decoration',
    "clientId" INTEGER NOT NULL,
    "venue" TEXT NOT NULL DEFAULT '',
    "eventAddress" TEXT NOT NULL DEFAULT '',
    "eventType" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "decorationCharge" REAL NOT NULL DEFAULT 0,
    "decorationItems" TEXT NOT NULL DEFAULT '[]',
    "liveCounterCharge" REAL NOT NULL DEFAULT 0,
    "otherCharges" REAL NOT NULL DEFAULT 0,
    "otherChargesNote" TEXT NOT NULL DEFAULT '',
    "extraNotes" TEXT NOT NULL DEFAULT '',
    "terms" TEXT NOT NULL DEFAULT '',
    "showPricingTotal" BOOLEAN NOT NULL DEFAULT true,
    "isDirectTotal" BOOLEAN NOT NULL DEFAULT false,
    "directTotal" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'Draft',
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Quotation_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Quotation" ("clientId", "createdAt", "decorationCharge", "decorationItems", "deletedAt", "eventAddress", "eventType", "extraNotes", "id", "liveCounterCharge", "notes", "otherCharges", "otherChargesNote", "quotationNumber", "quotationType", "showPricingTotal", "status", "terms", "updatedAt", "venue") SELECT "clientId", "createdAt", "decorationCharge", "decorationItems", "deletedAt", "eventAddress", "eventType", "extraNotes", "id", "liveCounterCharge", "notes", "otherCharges", "otherChargesNote", "quotationNumber", "quotationType", "showPricingTotal", "status", "terms", "updatedAt", "venue" FROM "Quotation";
DROP TABLE "Quotation";
ALTER TABLE "new_Quotation" RENAME TO "Quotation";
CREATE UNIQUE INDEX "Quotation_quotationNumber_key" ON "Quotation"("quotationNumber");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

