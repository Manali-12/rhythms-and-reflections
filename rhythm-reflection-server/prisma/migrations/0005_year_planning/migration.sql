-- CreateTable
CREATE TABLE "yearly_reviews" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "year" TEXT NOT NULL,
    "theme" TEXT NOT NULL DEFAULT '',
    "top_goal" TEXT NOT NULL DEFAULT '',
    "quarters" JSONB NOT NULL DEFAULT '["", "", "", ""]',
    "wins" JSONB NOT NULL DEFAULT '[]',
    "lessons" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "yearly_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "yearly_reviews_workspace_id_year_key" ON "yearly_reviews"("workspace_id", "year");

-- AddForeignKey
ALTER TABLE "yearly_reviews" ADD CONSTRAINT "yearly_reviews_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
