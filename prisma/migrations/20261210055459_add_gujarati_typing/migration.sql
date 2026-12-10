-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CompanySettings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "companyName" TEXT NOT NULL DEFAULT 'My Company',
    "logo" TEXT,
    "address" TEXT NOT NULL DEFAULT '',
    "contact1" TEXT NOT NULL DEFAULT '',
    "contact2" TEXT NOT NULL DEFAULT '',
    "gst" TEXT,
    "footerText" TEXT NOT NULL DEFAULT '',
    "terms" TEXT NOT NULL DEFAULT '',
    "bankName" TEXT NOT NULL DEFAULT '',
    "accountHolderName" TEXT NOT NULL DEFAULT '',
    "accountNumber" TEXT NOT NULL DEFAULT '',
    "ifscCode" TEXT NOT NULL DEFAULT '',
    "branchName" TEXT NOT NULL DEFAULT '',
    "upiId" TEXT NOT NULL DEFAULT '',
    "signatureImage" TEXT,
    "paymentQrCode" TEXT,
    "paymentInstructions" TEXT NOT NULL DEFAULT '',
    "gujaratiTyping" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_CompanySettings" ("accountHolderName", "accountNumber", "address", "bankName", "branchName", "companyName", "contact1", "contact2", "createdAt", "footerText", "gst", "id", "ifscCode", "logo", "paymentInstructions", "paymentQrCode", "signatureImage", "terms", "updatedAt", "upiId") SELECT "accountHolderName", "accountNumber", "address", "bankName", "branchName", "companyName", "contact1", "contact2", "createdAt", "footerText", "gst", "id", "ifscCode", "logo", "paymentInstructions", "paymentQrCode", "signatureImage", "terms", "updatedAt", "upiId" FROM "CompanySettings";
DROP TABLE "CompanySettings";
ALTER TABLE "new_CompanySettings" RENAME TO "CompanySettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
