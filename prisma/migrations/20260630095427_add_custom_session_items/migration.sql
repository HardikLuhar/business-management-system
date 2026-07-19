-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SessionItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "eventSessionId" INTEGER NOT NULL,
    "foodItemId" INTEGER,
    "customName" TEXT,
    "customCategoryName" TEXT,
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "SessionItem_eventSessionId_fkey" FOREIGN KEY ("eventSessionId") REFERENCES "EventSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SessionItem_foodItemId_fkey" FOREIGN KEY ("foodItemId") REFERENCES "FoodItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_SessionItem" ("eventSessionId", "foodItemId", "id", "orderIndex") SELECT "eventSessionId", "foodItemId", "id", "orderIndex" FROM "SessionItem";
DROP TABLE "SessionItem";
ALTER TABLE "new_SessionItem" RENAME TO "SessionItem";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
