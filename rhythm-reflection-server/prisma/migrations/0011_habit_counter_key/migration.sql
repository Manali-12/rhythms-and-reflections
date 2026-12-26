-- 🔗 Widget ↔ habit link: which dashboard counter this habit mirrors
-- ('water'|'steps'|'study'|'meds'|'chores'|'jobs'). NULL = never linked.
ALTER TABLE "habits" ADD COLUMN "counter_key" TEXT;

-- Backfill the seeded preset habits so the four dashboard widgets and the
-- four habit rows sync out of the box. Idempotent: only rows never linked,
-- and at most ONE habit per widget per workspace (oldest sort order wins).
UPDATE "habits" h SET "counter_key" = v.key
FROM (
  SELECT DISTINCT ON (h2."workspace_id", v2.key) h2.id AS id, v2.key AS key
  FROM "habits" h2
  CROSS JOIN (VALUES ('steps'), ('water'), ('study'), ('jobs')) AS v2(key)
  WHERE h2."counter_key" IS NULL
    AND (
      (v2.key = 'steps'  AND h2."name" ILIKE '%steps%')
      OR (v2.key = 'water' AND h2."name" ILIKE '%water%')
      OR (v2.key = 'study' AND (h2."name" ILIKE '%study%' OR h2."name" ILIKE '%learn%'))
      OR (v2.key = 'jobs'  AND (h2."name" ILIKE '%job%' OR h2."name" ILIKE '%application%'))
    )
    AND NOT EXISTS (
      SELECT 1 FROM "habits" x
      WHERE x."workspace_id" = h2."workspace_id" AND x."counter_key" = v2.key
    )
  ORDER BY h2."workspace_id", v2.key, h2."sort_order", h2."created_at"
) v
WHERE h.id = v.id AND h."counter_key" IS NULL;
