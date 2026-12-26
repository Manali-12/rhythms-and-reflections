-- 📸 Photo of the day: compressed data-URL stored with the day's row (rides
-- along in the JSON Drive backup), plus its caption, emoji and feeling.
ALTER TABLE "daily_entries"
  ADD COLUMN "photo" TEXT,
  ADD COLUMN "photo_caption" TEXT,
  ADD COLUMN "photo_emoji" TEXT,
  ADD COLUMN "photo_feeling" TEXT;
