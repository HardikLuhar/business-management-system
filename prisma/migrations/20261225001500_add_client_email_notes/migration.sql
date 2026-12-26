-- Phase C: Add optional email and notes columns to Client.
ALTER TABLE "Client" ADD COLUMN "email" TEXT;
ALTER TABLE "Client" ADD COLUMN "notes" TEXT NOT NULL DEFAULT '';
