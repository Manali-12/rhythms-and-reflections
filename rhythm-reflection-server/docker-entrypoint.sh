#!/bin/sh
set -eu

echo "→ prisma migrate deploy"
npx prisma migrate deploy

echo "→ starting API"
exec node dist/main.js
