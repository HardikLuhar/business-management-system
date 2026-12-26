-- AlterTable: add job role field to Employee (NOT a login role)
ALTER TABLE "Employee" ADD COLUMN "role" TEXT NOT NULL DEFAULT '';
