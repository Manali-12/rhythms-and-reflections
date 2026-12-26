-- CreateEnum
CREATE TYPE "TimeBlockKind" AS ENUM ('PLANNED', 'ACTUAL');

-- CreateEnum
CREATE TYPE "TimeBlockCategory" AS ENUM ('PRODUCTIVE', 'NEUTRAL', 'REST', 'WASTE');

-- CreateTable
CREATE TABLE "time_blocks" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "entry_date" DATE NOT NULL,
    "kind" "TimeBlockKind" NOT NULL DEFAULT 'PLANNED',
    "start_time" TEXT NOT NULL,
    "end_time" TEXT,
    "title" TEXT NOT NULL,
    "category" "TimeBlockCategory" NOT NULL DEFAULT 'PRODUCTIVE',
    "notes" TEXT NOT NULL DEFAULT '',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "time_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "time_blocks_workspace_id_entry_date_kind_idx" ON "time_blocks"("workspace_id", "entry_date", "kind");

-- AddForeignKey
ALTER TABLE "time_blocks" ADD CONSTRAINT "time_blocks_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
