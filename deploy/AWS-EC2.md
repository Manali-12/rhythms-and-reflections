# Deploy Rhythm & Reflection on AWS Free Tier (EC2)

**Plan:** run the full stack on one Free Tier instance for ~12 months, then migrate (Neon/Cloudflare/etc.) when Free Tier ends.  
**Stack:** Postgres + Nest API + Caddy (HTTPS + PWA) via `docker-compose.prod.yml`.

---

## 0. Before you touch AWS

- [ ] Domain you control (or a free subdomain) — Caddy needs a DNS name for HTTPS
- [ ] Google Cloud **OAuth Web client** for that domain (see `PRODUCTION.md` §3.1)
- [ ] Generate secrets locally:
  ```bash
  openssl rand -base64 48   # → AUTH_JWT_SECRET
  openssl rand -base64 24   # → POSTGRES_PASSWORD
  ```

---

## 1. Create the EC2 instance (Free Tier)

1. AWS Console → **EC2** → Launch instance  
2. **Name:** `rhythm-reflection`  
3. **AMI:** Ubuntu Server 24.04 LTS  
4. **Type:** `t2.micro` or `t3.micro` (Free Tier eligible)  
5. **Key pair:** create/download `.pem` (keep private)  
6. **Storage:** 20–30 GB gp3 (stay within Free Tier disk)  
7. **Security group** inbound:
   - `22` SSH — your IP only  
   - `80` HTTP — `0.0.0.0/0`  
   - `443` HTTPS — `0.0.0.0/0`  
8. Launch → note the **public IPv4** (or allocate an **Elastic IP** and associate it so the address doesn’t change on stop/start)

**Billing tip:** set a CloudWatch billing alarm (~$5–10) so Free Tier expiry doesn’t surprise you.

---

## 2. Point DNS at the instance

Create an **A record**: `rr.yourdomain.com` → Elastic IP / public IP.  
Wait until it resolves (`dig rr.yourdomain.com`) before starting Caddy.

---

## 3. Bootstrap the box

```bash
# from your laptop
ssh -i your-key.pem ubuntu@YOUR_IP

# on the instance
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose-v2 git curl
sudo usermod -aG docker ubuntu
# log out and back in so docker works without sudo
exit
ssh -i your-key.pem ubuntu@YOUR_IP
```

Clone the repo (private: use a deploy key or HTTPS token):

```bash
git clone https://github.com/YOUR_ORG/YOUR_REPO.git rhythm-and-reflection
cd rhythm-and-reflection
```

---

## 4. Configure production env

```bash
cp deploy/.env.production.example .env.production
nano .env.production
```

Fill in at least:

| Variable | Example |
|----------|---------|
| `DOMAIN` | `rr.yourdomain.com` |
| `CORS_ORIGIN` | `https://rr.yourdomain.com` |
| `POSTGRES_PASSWORD` | long random |
| `GOOGLE_CLIENT_ID` | from Google Console |
| `AUTH_JWT_SECRET` | from `openssl rand` |
| `VITE_API_BASE_URL` | `/api/v1` (same-origin; leave as-is) |

Google Console → OAuth client → **Authorized JavaScript origins**: `https://rr.yourdomain.com`

---

## 5. First deploy

```bash
chmod +x deploy/scripts/*.sh
./deploy/scripts/deploy.sh
```

Smoke checks:

```bash
curl -fsS https://rr.yourdomain.com/api/v1/health
# open https://rr.yourdomain.com in a browser → sign in
```

PWA install works over HTTPS once the service worker registers (production build).

---

## 6. Nightly DB backup (cron)

```bash
mkdir -p ~/rhythm-and-reflection/backups
crontab -e
```

Add:

```
15 3 * * * cd $HOME/rhythm-and-reflection && ./deploy/scripts/backup-db.sh >> backups/cron.log 2>&1
```

Optional: sync `backups/` to S3 Free Tier later. Keep Drive JSON backup in-app too.

---

## 7. Ship updates later

```bash
cd ~/rhythm-and-reflection
git pull
./deploy/scripts/deploy.sh
```

Entrypoint runs `prisma migrate deploy` before starting the API (forward-only).

---

## 8. Useful commands

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production ps
docker compose -f docker-compose.prod.yml --env-file .env.production logs -f api
docker compose -f docker-compose.prod.yml --env-file .env.production logs -f caddy
```

---

## 9. When Free Tier ends (~month 12)

1. Take a fresh `./deploy/scripts/backup-db.sh` + in-app Drive export  
2. Stand up Postgres elsewhere (e.g. Neon) + static client (Cloudflare Pages) + small Node host  
3. Restore dump / import JSON, update DNS, shut down EC2  

Same app code — only env URLs and host change.

---

## Cost / safety checklist

- [ ] Billing alarm on  
- [ ] SSH restricted to your IP  
- [ ] Elastic IP associated (or accept IP changes)  
- [ ] `.env.production` never committed  
- [ ] Cron backup verified once (`ls -lh backups/`)  
- [ ] Stop/terminate unused AWS resources (ALB, RDS, unused volumes) — this compose needs **none** of those
