# Production plan — Rhythm & Reflection

> Goal: **ship new changes without ever putting existing data at risk.**
> Host is still undecided (see §9) — everything here is written so it works on
> any host; only §5's deploy job needs filling in once you pick one.

---

## 1. The core doctrine: backup → migrate → ship, every time

Every deploy runs in this order, no exceptions:

```
1. tests + build (CI, fails the deploy if red)
2. pg_dump  ← automatic pre-migration backup, retained 30 days
3. prisma migrate deploy   ← forward-only, additive
4. ship new code           ← old build stays one tag behind for rollback
5. smoke test (/health + sign-in page)
```

Why this ordering protects your data:

- **Nothing is ever "migrated by hand."** The only thing that touches the DB in
  a deploy is `prisma migrate deploy`, which applies *pre-written, reviewed*
  SQL files in order and stops on the first failure (each migration runs in a
  transaction on Postgres — a failed one leaves the schema as it was).
- **A backup exists before the first SQL statement runs.** Worst case = restore
  from the dump taken 30 seconds earlier; you lose at most the deploy window.
- **New code only ever meets a schema it understands**, because migrations
  (which are additive) land *before* the code that uses them, and the previous
  code keeps working against the new schema (see §4 expand–contract).

## 2. Non-negotiable data rules

1. **`prisma migrate deploy` only in production.** Never `db push` (it diffs
   and can DROP things), never `migrate dev` (interactive, rewrites history).
   Note: `migrate dev` already refuses non-interactive terminals — good.
2. **Never edit an applied migration.** Fix mistakes with a *new* migration
   folder. CI/CD applies migrations from `prisma/migrations/` verbatim.
3. **Expand–contract for every schema change.**
   - *Expand*: add the new column/table/columns as **nullable or with
     defaults** (e.g. `0010_day_photo` added 4 nullable TEXT columns — old
     code kept writing rows fine).
   - *Migrate*: backfill in small batches if needed (separate, idempotent
     migration).
   - *Contract*: only much later, in a dedicated maintenance deploy, drop the
     old column — never in the same release that stops using it.
4. **Destructive SQL is a manual, separate step** — never bundled into routine
   CI. Renames/drops happen in a maintenance window with a fresh `pg_dump`.
5. **Dev and prod are different databases.** Local `rhythm_reflection` never
   shares a connection string with production; `DATABASE_URL` is per-environment.
6. **App-level data and DB data are both backed up.** The Google Drive backup
   is per-user JSON (good for *their* data), the `pg_dump` is the whole-system
   safety net — they complement each other, neither replaces the other.
7. **Backups are only real if they've been restored.** Monthly restore drill
   (§7) into a scratch DB + spot-check queries.

## 3. Environments & configuration

| | dev (this machine) | production |
|---|---|---|
| DB | local Postgres 16 `rhythm_reflection` | host's Postgres (separate!) |
| `NODE_ENV` | development | `production` |
| `CORS_ORIGIN` | `http://localhost:5174` | `https://yourdomain.com` |
| `GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID` | dev OAuth client (or `dev-mock`) | **prod OAuth client** (§3.1) |
| `AUTH_JWT_SECRET` | dev fallback (warns at boot) | **required, 32+ random chars** |
| `VITE_API_BASE_URL` | `http://localhost:4000/api/v1` | `https://yourdomain.com/api/v1` |

**Before first deploy — current gaps to close:**

- [ ] `AUTH_JWT_SECRET` is unset today (dev fallback secret is public in the
      repo). Generate: `openssl rand -base64 48` → set on the server, restart.
      Signatures made with the old secret just force a re-login — no data loss.
- [ ] `dev-mock` login path: only works when `GOOGLE_CLIENT_ID=dev-mock`; the
      prod env must carry the real client ID (it does this by construction —
      never copy the dev value).
- [ ] No rate limiting on `/auth/login` yet — add a simple in-memory/IP limiter
      before going public (listed as a pre-launch task).
- [ ] Server has no `uploads/` in prod (photo-of-the-day lives in the DB —
      fine), but keep `UPLOAD_DIR` pointed at a disposable path anyway.

**Secrets hygiene:** `.env` files are git-ignored (`.env.example` templates are
committed with empty values). On the host, store them as `Environment=` entries
or a `600`-permission file owned by the app user — never in the image, never in
the repo, never in CI logs (GitHub `secrets.*`).

### 3.1 Google OAuth for production

1. Google Cloud Console → new **OAuth client ID (Web)** for the prod domain.
2. Authorized JavaScript origins: `https://yourdomain.com` (and
   `https://www.yourdomain.com` if used). Localhost entries stay in the dev
   client only.
3. Consent screen → **Publish to production** (removes the "test user"
   limitation that currently blocks new sign-ins).
4. Scopes stay minimal: `openid email profile` for sign-in + `drive.file`
   for backup (only sees files the app creates).
5. Put the new ID in **both** `server/.env` and `client/.env` on the host.

## 4. API & data compatibility (so old/new never collide)

- **Additive first**: new endpoints and new response fields only; never repurpose
  or remove a field in the release that introduces its replacement.
- **Client tolerates missing fields** (`photo?: string | null`, optional
  settings keys default in code) — an old cached PWA bundle against a new API
  keeps working.
- **JSON body limit** (`25mb`, set in `main.ts`) and `schemaVersion: 1` backup
  format are versioned chokepoints: bump `schemaVersion` only with a
  migrate+adapt story, and keep accepting `1` forever (import already validates).
- **Settings keys** are schemaless JSON — adding a key (`visionBoard`,
  `dailySpark`, …) is backward/forward compatible by design; removing one later
  means a release that first stops reading it.

## 5. CI/CD (GitHub Actions)

**Committed now:** `.github/workflows/ci.yml` runs on every push/PR to `main`:

```
server: npm ci → prisma generate → tsc --noEmit → vitest (8 tests) → build
client: npm ci → tsc -b → vite build
```

**Deploy job** (commented template in the same file) activates once the host is
chosen; its shape is fixed by §1:

```yaml
deploy:
  needs: verify
  if: startsWith(github.ref, 'refs/tags/v')
  environment: production      # ← manual approval gate in GitHub
  steps: [pg_dump → prisma migrate deploy → ship → smoke test]
```

- Trigger: **tags** (`v1.4.0`) so every production release is an explicit,
  named event; PRs and branch pushes only run `verify`.
- Gate: GitHub *environment* `production` with **required reviewers** — a human
  clicks Approve; nothing touches prod on its own.
- The previous release's image/build is kept (one tag behind) so rollback is a
  re-point, not a rebuild.

## 6. Release runbook

```bash
# 1. local
npm ci && (cd server && npx prisma migrate deploy && npm test -- --run) \
       && (cd client && npx tsc -b && npm run build)
git tag v1.x.y && git push origin main --tags

# 2. GitHub → CI green → Deploy job appears → click Approve (environment gate)

# 3. what the deploy job does on the host
pg_dump … > /var/backups/rr-<timestamp>.sql.gz   # kept 30 days
npx prisma migrate deploy                          # forward-only
docker compose up -d --build app                   # or equivalent
curl -fsS https://domain/api/v1/health             # smoke test

# 4. if smoke test fails → roll back (see §7)
```

**Rollback matrix:**

| Failure | Action | Data impact |
|---|---|---|
| App bug, schema unchanged | redeploy previous tag | none |
| App bug, new columns added | redeploy previous tag — old code ignores new nullable columns | none (expand phase is safe to leave) |
| Migration applied + broken | restore the pre-migration `pg_dump`, redeploy previous tag, fix forward with a *new* migration | lost only writes since the backup (seconds) |
| Bad data written by new code | restore table from dump, redeploy | targeted |

## 7. Backups, monitoring, restore drill

- **Nightly `pg_dump`** (cron on the host or CI scheduled job), gzipped,
  **30 days** retention on-host + one copy off-host (object storage / rclone).
- **Weekly automated restore test** into a scratch DB + `SELECT count(*)` on
  core tables — a backup that never restores is a rumour.
- **Monitoring:** `/health` endpoint already exists → point UptimeRobot /
  Better Stack at it; Sentry (or GlitchTip) for exceptions; `docker compose logs`
  with logrotate; disk/DB-size alert at 80%.
- **Restore runbook:**
  ```bash
  gunzip -c rr-2026-12-23-0300.sql.gz | psql "$PROD_DATABASE_URL"
  # verify: users/settings counts, latest daily_entries row, then restart app
  ```
  App-level alternative for a single user: Settings → Drive → restore (safety
  copy downloads first), or `POST /backup/import` with a JSON export.

## 8. First production cutover checklist

- [ ] Host provisioned (Ubuntu 24.04, 2 vCPU/2 GB, firewall 22/80/443, swap)
- [ ] Postgres provisioned (managed or the committed `docker-compose.yml`)
- [ ] Domain + TLS (Caddy auto-HTTPS, or your host's certs)
- [ ] `prisma migrate deploy` on an **empty** prod DB (creates all 11 migrations)
- [ ] Env vars set (§3 table) — `AUTH_JWT_SECRET` generated, real Google client ID
- [ ] Google consent screen published; origins added (§3.1)
- [ ] Seed decision: import your current data via `GET /backup/export` →
      `POST /backup/import`, or start fresh
- [ ] First tag `v1.0.0` → CI → approved deploy → smoke test
- [ ] Nightly backup cron enabled + first restore drill done
- [ ] Uptime check live

## 9. Host decision — AWS Free Tier for ~12 months

**Chosen path:** one EC2/Lightsail box + `docker-compose.prod.yml` (Postgres + API + Caddy).  
Step-by-step: [`deploy/AWS-EC2.md`](deploy/AWS-EC2.md). After Free Tier, migrate to Neon/Cloudflare/etc. using the same dump/Drive backup story (§7).

| Option | Fits when | Notes |
|---|---|---|
| **AWS EC2 Free Tier + Compose** *(current)* | first ~12 months free | see `deploy/AWS-EC2.md`; cron `deploy/scripts/backup-db.sh` |
| PaaS (Render/Fly/Railway) | you'd rather not operate a box | managed Postgres + easy rollbacks |
| Split (Cloudflare Pages + managed Postgres + small Node) | after Free Tier | client CDN-fast; update `CORS_ORIGIN` + `VITE_API_BASE_URL` |

§1–§4 and the CI `verify` job stay as written; ship updates with `./deploy/scripts/deploy.sh` on the box.

## 10. Repo state (this document's context)

- Canonical repo: `/Users/manali/Projects/rhythm-and-reflection` — **now a git
  repo on `main`**, `.env*` excluded, `.env.example` templates committed.
- `web-app/` (earlier scaffold) is ignored but kept on disk.
- Deploy target for CI: `github.com/<you>/rhythm-and-reflection` (private).
