-- Add multi-business support (Catering and Farmhouse).
-- All existing rows are assigned to Catering (id = 1). Existing numbers are unchanged.
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;

CREATE TABLE "Business" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quotationPrefix" TEXT NOT NULL,
    "billPrefix" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX "Business_slug_key" ON "Business"("slug");

INSERT OR IGNORE INTO "Business" ("id", "slug", "name", "quotationPrefix", "billPrefix", "isActive", "createdAt", "updatedAt")
VALUES
    (1, 'catering', 'Catering', 'TC', 'CAT', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    (2, 'farmhouse', 'Farmhouse', 'FH', 'FH', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Rebuild Quotation with businessId (default 1 = Catering)
CREATE TABLE "new_Quotation" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "businessId" INTEGER NOT NULL DEFAULT 1,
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
    CONSTRAINT "Quotation_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Quotation_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "new_Quotation" (
    "id", "businessId", "quotationNumber", "quotationType", "clientId", "venue",
    "eventAddress", "eventType", "notes", "decorationCharge", "decorationItems",
    "liveCounterCharge", "otherCharges", "otherChargesNote", "extraNotes", "terms",
    "showPricingTotal", "isDirectTotal", "directTotal", "status", "deletedAt",
    "createdAt", "updatedAt"
)
SELECT
    "id", 1, "quotationNumber", "quotationType", "clientId", "venue",
    "eventAddress", "eventType", "notes", "decorationCharge", "decorationItems",
    "liveCounterCharge", "otherCharges", "otherChargesNote", "extraNotes", "terms",
    "showPricingTotal", "isDirectTotal", "directTotal", "status", "deletedAt",
    "createdAt", "updatedAt"
FROM "Quotation";

DROP TABLE "Quotation";
ALTER TABLE "new_Quotation" RENAME TO "Quotation";
CREATE UNIQUE INDEX "Quotation_quotationNumber_key" ON "Quotation"("quotationNumber");
CREATE INDEX "Quotation_businessId_idx" ON "Quotation"("businessId");

-- Rebuild Bill with businessId (default 1 = Catering)
CREATE TABLE "new_Bill" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "businessId" INTEGER NOT NULL DEFAULT 1,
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
    CONSTRAINT "Bill_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Bill_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Bill_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "new_Bill" (
    "id", "businessId", "billNumber", "billDate", "clientId", "customerName", "customerAddress",
    "quotationId", "totalAmount", "lessAdvance", "balanceAmount", "gstEnabled",
    "gstPercent", "gstAmount", "finalAmount", "isDirectTotal", "amountInWords",
    "notes", "deletedAt", "createdAt", "updatedAt"
)
SELECT
    "id", 1, "billNumber", "billDate", "clientId", "customerName", "customerAddress",
    "quotationId", "totalAmount", "lessAdvance", "balanceAmount", "gstEnabled",
    "gstPercent", "gstAmount", "finalAmount", "isDirectTotal", "amountInWords",
    "notes", "deletedAt", "createdAt", "updatedAt"
FROM "Bill";

DROP TABLE "Bill";
ALTER TABLE "new_Bill" RENAME TO "Bill";
CREATE UNIQUE INDEX "Bill_billNumber_key" ON "Bill"("billNumber");
CREATE INDEX "Bill_businessId_idx" ON "Bill"("businessId");
CREATE INDEX "Bill_clientId_idx" ON "Bill"("clientId");

-- Rebuild CashBookDay: replace unique(date) with unique(businessId, date)
CREATE TABLE "new_CashBookDay" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "businessId" INTEGER NOT NULL DEFAULT 1,
    "date" TEXT NOT NULL,
    "totalIncome" REAL NOT NULL DEFAULT 0,
    "totalExpense" REAL NOT NULL DEFAULT 0,
    "netAmount" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CashBookDay_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "new_CashBookDay" (
    "id", "businessId", "date", "totalIncome", "totalExpense", "netAmount", "createdAt", "updatedAt"
)
SELECT
    "id", 1, "date", "totalIncome", "totalExpense", "netAmount", "createdAt", "updatedAt"
FROM "CashBookDay";

DROP TABLE "CashBookDay";
ALTER TABLE "new_CashBookDay" RENAME TO "CashBookDay";
CREATE UNIQUE INDEX "CashBookDay_businessId_date_key" ON "CashBookDay"("businessId", "date");

-- Rebuild CashBookEntry with businessId (matching its CashBookDay)
CREATE TABLE "new_CashBookEntry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "businessId" INTEGER NOT NULL DEFAULT 1,
    "cashBookDayId" INTEGER NOT NULL,
    "entryType" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "referenceNumber" TEXT NOT NULL DEFAULT '',
    "amount" REAL NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "attachment" TEXT NOT NULL DEFAULT '',
    "quotationId" INTEGER,
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CashBookEntry_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CashBookEntry_cashBookDayId_fkey" FOREIGN KEY ("cashBookDayId") REFERENCES "CashBookDay" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CashBookEntry_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "new_CashBookEntry" (
    "id", "businessId", "cashBookDayId", "entryType", "description", "paymentMethod",
    "referenceNumber", "amount", "notes", "attachment", "quotationId", "deletedAt",
    "createdAt", "updatedAt"
)
SELECT
    e."id", COALESCE(d."businessId", 1), e."cashBookDayId", e."entryType", e."description", e."paymentMethod",
    e."referenceNumber", e."amount", e."notes", e."attachment", e."quotationId", e."deletedAt",
    e."createdAt", e."updatedAt"
FROM "CashBookEntry" e
LEFT JOIN "CashBookDay" d ON d."id" = e."cashBookDayId";

DROP TABLE "CashBookEntry";
ALTER TABLE "new_CashBookEntry" RENAME TO "CashBookEntry";
CREATE INDEX "CashBookEntry_businessId_idx" ON "CashBookEntry"("businessId");

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
