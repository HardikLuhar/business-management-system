-- Phase B: Add AppConfig table for first-time setup wizard, enabled businesses,
-- enabled modules, and max catering events per day (default 3).
-- Existing installs default to Catering with all current modules and setupCompleted = true
-- so they are NOT forced through the wizard.

CREATE TABLE "AppConfig" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "setupCompleted" BOOLEAN NOT NULL DEFAULT false,
    "cateringEnabled" BOOLEAN NOT NULL DEFAULT true,
    "farmhouseEnabled" BOOLEAN NOT NULL DEFAULT false,
    "enabledModulesJson" TEXT NOT NULL DEFAULT '[]',
    "maxCateringEventsPerDay" INTEGER NOT NULL DEFAULT 3,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- Detect existing install (has any User, AdminAuth, Quotation, Bill, or CashBookDay)
INSERT OR IGNORE INTO "AppConfig" (
    "id",
    "setupCompleted",
    "cateringEnabled",
    "farmhouseEnabled",
    "enabledModulesJson",
    "maxCateringEventsPerDay",
    "createdAt",
    "updatedAt"
)
VALUES (
    1,
    CASE WHEN (
        (SELECT COUNT(*) FROM "User") > 0 OR
        (SELECT COUNT(*) FROM "AdminAuth") > 0 OR
        (SELECT COUNT(*) FROM "Quotation") > 0 OR
        (SELECT COUNT(*) FROM "Bill") > 0 OR
        (SELECT COUNT(*) FROM "CashBookDay") > 0
    ) THEN true ELSE false END,
    true,
    false,
    '["customers","cashbook","employees","calendar","settings","reports","catering_quotations","catering_bills","catering_menu","catering_events"]',
    3,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);
