/*
  Warnings:

  - You are about to drop the `QuotationItem` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the column `guests` on the `Quotation` table. All the data in the column will be lost.
  - You are about to drop the column `ratePerPerson` on the `Quotation` table. All the data in the column will be lost.
  - You are about to drop the column `dinner` on the `QuotationDay` table. All the data in the column will be lost.
  - You are about to drop the column `evening` on the `QuotationDay` table. All the data in the column will be lost.
  - You are about to drop the column `lunch` on the `QuotationDay` table. All the data in the column will be lost.
  - You are about to drop the column `morning` on the `QuotationDay` table. All the data in the column will be lost.

*/
-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "QuotationItem";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "SubCategory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "categoryId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SubCategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EventSession" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quotationDayId" INTEGER NOT NULL,
    "time" TEXT NOT NULL,
    "guests" INTEGER NOT NULL DEFAULT 0,
    "ratePerPerson" REAL NOT NULL DEFAULT 0,
    CONSTRAINT "EventSession_quotationDayId_fkey" FOREIGN KEY ("quotationDayId") REFERENCES "QuotationDay" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SessionItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "eventSessionId" INTEGER NOT NULL,
    "foodItemId" INTEGER NOT NULL,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "SessionItem_eventSessionId_fkey" FOREIGN KEY ("eventSessionId") REFERENCES "EventSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SessionItem_foodItemId_fkey" FOREIGN KEY ("foodItemId") REFERENCES "FoodItem" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_FoodItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "gujaratiName" TEXT NOT NULL,
    "englishName" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "categoryId" INTEGER NOT NULL,
    "subCategoryId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "FoodItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "FoodItem_subCategoryId_fkey" FOREIGN KEY ("subCategoryId") REFERENCES "SubCategory" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_FoodItem" ("categoryId", "createdAt", "englishName", "gujaratiName", "id", "isActive", "updatedAt") SELECT "categoryId", "createdAt", "englishName", "gujaratiName", "id", "isActive", "updatedAt" FROM "FoodItem";
DROP TABLE "FoodItem";
ALTER TABLE "new_FoodItem" RENAME TO "FoodItem";
CREATE TABLE "new_Quotation" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quotationNumber" TEXT NOT NULL,
    "clientId" INTEGER NOT NULL,
    "venue" TEXT NOT NULL DEFAULT '',
    "eventAddress" TEXT NOT NULL DEFAULT '',
    "eventType" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "decorationCharge" REAL NOT NULL DEFAULT 0,
    "liveCounterCharge" REAL NOT NULL DEFAULT 0,
    "otherCharges" REAL NOT NULL DEFAULT 0,
    "otherChargesNote" TEXT NOT NULL DEFAULT '',
    "extraNotes" TEXT NOT NULL DEFAULT '',
    "terms" TEXT NOT NULL DEFAULT '',
    "showPricingTotal" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL DEFAULT 'Draft',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Quotation_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Quotation" ("clientId", "createdAt", "decorationCharge", "eventAddress", "eventType", "extraNotes", "id", "liveCounterCharge", "notes", "otherCharges", "otherChargesNote", "quotationNumber", "status", "terms", "updatedAt", "venue") SELECT "clientId", "createdAt", "decorationCharge", "eventAddress", "eventType", "extraNotes", "id", "liveCounterCharge", "notes", "otherCharges", "otherChargesNote", "quotationNumber", "status", "terms", "updatedAt", "venue" FROM "Quotation";
DROP TABLE "Quotation";
ALTER TABLE "new_Quotation" RENAME TO "Quotation";
CREATE UNIQUE INDEX "Quotation_quotationNumber_key" ON "Quotation"("quotationNumber");
CREATE TABLE "new_QuotationDay" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quotationId" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    CONSTRAINT "QuotationDay_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_QuotationDay" ("date", "id", "quotationId") SELECT "date", "id", "quotationId" FROM "QuotationDay";
DROP TABLE "QuotationDay";
ALTER TABLE "new_QuotationDay" RENAME TO "QuotationDay";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
