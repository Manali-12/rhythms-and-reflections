-- 📚 User-created libraries (Month → Library → “+ New library”): free-form
-- collections with text and/or photo entries (photos = compressed data-URLs,
-- so they ride the JSON/Drive backup like photo-of-the-day).
CREATE TYPE "LibraryKind" AS ENUM ('TEXT', 'PHOTO', 'BOTH');

CREATE TABLE "libraries" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "emoji" TEXT NOT NULL DEFAULT '📁',
    "kind" "LibraryKind" NOT NULL DEFAULT 'TEXT',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "libraries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "library_entries" (
    "id" TEXT NOT NULL,
    "workspace_id" TEXT NOT NULL,
    "library_id" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "text" TEXT NOT NULL DEFAULT '',
    "photo" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "library_entries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "libraries_workspace_id_idx" ON "libraries"("workspace_id");
CREATE INDEX "library_entries_workspace_id_library_id_idx" ON "library_entries"("workspace_id", "library_id");

ALTER TABLE "libraries" ADD CONSTRAINT "libraries_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "library_entries" ADD CONSTRAINT "library_entries_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "library_entries" ADD CONSTRAINT "library_entries_library_id_fkey" FOREIGN KEY ("library_id") REFERENCES "libraries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
