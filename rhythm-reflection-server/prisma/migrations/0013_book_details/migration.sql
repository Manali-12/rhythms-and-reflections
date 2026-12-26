-- 📚 Bookshelf details: rating, reading dates, spine/cover colours, quotes & takeaways.
ALTER TABLE "books"
  ADD COLUMN "rating" INTEGER,
  ADD COLUMN "started_at" TIMESTAMP(3),
  ADD COLUMN "finished_at" TIMESTAMP(3),
  ADD COLUMN "spine_color" TEXT NOT NULL DEFAULT '#6f9fd8',
  ADD COLUMN "cover_color" TEXT NOT NULL DEFAULT '#efe7d8',
  ADD COLUMN "quotes" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "takeaways" TEXT NOT NULL DEFAULT '';
