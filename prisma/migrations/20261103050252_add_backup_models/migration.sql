-- CreateTable
CREATE TABLE "BackupSettings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "cloudEnabled" BOOLEAN NOT NULL DEFAULT false,
    "cloudProvider" TEXT NOT NULL DEFAULT 'google_drive',
    "backupFrequency" TEXT NOT NULL DEFAULT 'daily',
    "backupTime" TEXT NOT NULL DEFAULT '02:00',
    "googleDriveTokens" TEXT,
    "googleDriveFolderId" TEXT,
    "googleConnected" BOOLEAN NOT NULL DEFAULT false,
    "connectedEmail" TEXT,
    "retainDailyCount" INTEGER NOT NULL DEFAULT 30,
    "retainMonthlyCount" INTEGER NOT NULL DEFAULT 12,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "BackupHistory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "filename" TEXT NOT NULL,
    "filepath" TEXT NOT NULL,
    "backupDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "backupType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Success',
    "sizeBytes" INTEGER NOT NULL DEFAULT 0,
    "cloudSynced" BOOLEAN NOT NULL DEFAULT false,
    "cloudProvider" TEXT,
    "cloudFileId" TEXT,
    "cloudFolderPath" TEXT,
    "cloudStatus" TEXT NOT NULL DEFAULT 'None',
    "lastUploadAttempt" DATETIME,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "softwareVersion" TEXT NOT NULL DEFAULT '0.1.0',
    "errorMessage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_CompanySettings" ("accountHolderName", "accountNumber", "address", "bankName", "branchName", "companyName", "contact1", "contact2", "createdAt", "footerText", "gst", "id", "ifscCode", "logo", "paymentInstructions", "paymentQrCode", "signatureImage", "terms", "updatedAt", "upiId") SELECT "accountHolderName", "accountNumber", "address", "bankName", "branchName", "companyName", "contact1", "contact2", "createdAt", "footerText", "gst", "id", "ifscCode", "logo", "paymentInstructions", "paymentQrCode", "signatureImage", "terms", "updatedAt", "upiId" FROM "CompanySettings";
DROP TABLE "CompanySettings";
ALTER TABLE "new_CompanySettings" RENAME TO "CompanySettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
