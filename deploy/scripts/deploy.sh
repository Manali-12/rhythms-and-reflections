#!/usr/bin/env bash
# Rebuild and restart the production stack on this host.
# Run from the repo root on the EC2/Lightsail box:
#   ./deploy/scripts/deploy.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

ENV_FILE="${ENV_FILE:-.env.production}"
COMPOSE=(docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE")

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE — copy deploy/.env.production.example and fill it in."
  exit 1
fi

echo "→ Building & starting stack (env: $ENV_FILE)"
"${COMPOSE[@]}" up -d --build

echo "→ Waiting for API health…"
ok=0
for i in $(seq 1 40); do
  if "${COMPOSE[@]}" exec -T api \
    node -e "fetch('http://127.0.0.1:4000/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" \
    2>/dev/null; then
    ok=1
    break
  fi
  sleep 2
done

if [[ "$ok" -ne 1 ]]; then
  echo "API did not become healthy in time."
  "${COMPOSE[@]}" logs --tail=80 api
  exit 1
fi

DOMAIN="$(grep -E '^DOMAIN=' "$ENV_FILE" | head -1 | cut -d= -f2- | tr -d '\r')"
echo "→ Healthy. Open https://${DOMAIN}/"
"${COMPOSE[@]}" ps
