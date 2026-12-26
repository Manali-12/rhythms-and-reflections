#!/usr/bin/env bash
# Nightly-friendly Postgres dump (run on the host via cron).
#   ./deploy/scripts/backup-db.sh
# Keeps the last 30 dumps under ./backups/
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
ENV_FILE="${ENV_FILE:-.env.production}"
OUT_DIR="${OUT_DIR:-$ROOT/backups}"
mkdir -p "$OUT_DIR"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE"
  exit 1
fi

STAMP="$(date -u +%Y-%m-%d-%H%M)"
FILE="$OUT_DIR/rr-${STAMP}.sql.gz"

echo "→ Dumping to $FILE"
docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" exec -T postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  | gzip -c >"$FILE"

find "$OUT_DIR" -name 'rr-*.sql.gz' -mtime +30 -delete 2>/dev/null || true
echo "→ OK ($(du -h "$FILE" | cut -f1))"
