-- AlterTable
ALTER TABLE "tasks" ADD COLUMN "is_priority" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "weekly_reviews" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "week_start" DATE NOT NULL,
    "focus" TEXT NOT NULL DEFAULT '',
    "wins" TEXT NOT NULL DEFAULT '',
    "lessons" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "weekly_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "weekly_reviews_workspace_id_week_start_key" ON "weekly_reviews"("workspace_id", "week_start");

-- CreateIndex
CREATE INDEX "weekly_reviews_workspace_id_week_start_idx" ON "weekly_reviews"("workspace_id", "week_start");

-- AddForeignKey
ALTER TABLE "weekly_reviews" ADD CONSTRAINT "weekly_reviews_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
