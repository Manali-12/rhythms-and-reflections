-- AlterTable
ALTER TABLE "daily_entries" ADD COLUMN "counters" JSONB NOT NULL DEFAULT '{}';
