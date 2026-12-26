# Rhythm & Reflection

Guided planning + journaling across Day, Week, Month, Year, and Lifetime horizons — presented as a **bento "life on one screen" dashboard** with a warm paper light mode and a deep ink/navy-plum **dark mode**, plus two interface styles: **Calm** (default — flat canvas, hairline cards, silky zero-bounce motion) and **Punch** (ambient sage/peach canvas, deeper cards, springy motion).

## Folders

- `client/` — React + TypeScript + Vite PWA
- `server/` — NestJS API + Prisma + PostgreSQL
- `web-app/` — earlier prototype (kept untouched)
- `docker-compose.yml` — local PostgreSQL
- `docker-compose.prod.yml` + `deploy/` — AWS Free Tier / single-box production (Caddy + API + Postgres)

## Local setup

### 1. Database

```bash
docker compose up -d
```

If Docker is unavailable, run PostgreSQL 16 locally with database `rhythm_reflection`, user/password `postgres`/`postgres`, port `5432`.

### 2. Server

```bash
cd server
npm install
npm run prisma:generate
npx prisma migrate deploy
npm run prisma:seed
npm run start:dev
```

Server runs at `http://localhost:4000/api/v1`. Health: `GET /health`.

### 3. Client

```bash
cd client
npm install
npm run dev
```

Client runs at `http://localhost:5173` (Vite picks the next free port, e.g. `5174`, if 5173 is busy — `CORS_ORIGIN` in `server/.env` allows both by default). PWA manifest and service worker are in `public/`.

### Production (AWS Free Tier ~12 months)

See **[`deploy/AWS-EC2.md`](deploy/AWS-EC2.md)** — one EC2 instance runs Postgres + API + Caddy via `docker-compose.prod.yml`. On the server: copy `deploy/.env.production.example` → `.env.production`, then `./deploy/scripts/deploy.sh`.

## Implemented so far

- **Responsive app shell + collapsible sidebar/drawer, PWA install metadata.** v2 nav: **Today · Plans (Day/Week/Month/Year/Lifetime) · Health · Library · Journal** in the sidebar, with a **bottom nav + More drawer** on mobile. The top **breadcrumb** (`Rhythm & Reflection / page`) links back to the Home dashboard, every horizon/page **opens on its first tab** (no tab memory), and **signing in lands you on the dashboard**. One-click **☀️/🌙 light-dark toggle** (smooth transition, remembered per device) with a compact **Calm/Punch style switch** beside it — both are pre-painted before React mounts (no flash); headings use chunky display type with Lucide-style stroke icons in soft tinted chips.
- **Day page**
  - Priorities & to-dos: add, rename, delete, **drag to reorder by priority** (persisted). Each to-do has three states: unchecked = incomplete, **◐ In progress** pill, and a checked circle = complete. To-dos planned from the Week page show a 📌 marker.
  - **Carry-over**: unfinished to-dos (including in-progress ones) from earlier days appear in a banner on today with "Add to today" / "Add all to today" / "Drop".
  - **Time stamps** — a 24-hour timeline (grouped into Night / Morning / Afternoon / Evening) with two tabs: 🗓️ Planning and ✅ What I actually did. Type in any hour, pick a colour with the dot swatches (🟢 Productive, 🔵 Rest, 🟡 Neutral, 🔴 Wasted), and tap ✓ on a planned hour to move it to Actual (↩ moves it back). **Drag a stamp by its grip to reschedule it to another hour** (snaps to the row; keyboard alternative — focus the grip and press ↑ / ↓). A “Show all 24 hours” switch toggles between the full day and only the filled hours (remembered in the browser). With the switch **off**, **＋ Add time stamp** lets you pick any hour (e.g. 15:00) to show and fill — no more “turn on all 24 hours” just to log one moment.
  - Habits for today: tick the circle to mark any habit done — no typing needed. Numeric habits accept an optional value; ticking one fills in its target only when nothing is logged yet. If you did 8,000 of 10,000 steps and that's enough, tick it (or type 8,000) and the number stays 8,000 while the habit counts as done.
  - **📸 Photo of the day**: add one photo, pick an emoji from a quick palette, add a caption and how it made you feel (auto-downscaled to a compact JPEG, saved with the day's entry). Swap it (🔄) or remove it (🗑) any time — photos ride along in your Google Drive backup.
  - Reflect: mood, memory, learned — saved to `daily_entries` (debounced autosave, shared with Week).
- **Week page**
  - **Weekly goals**: add, rename, delete, mark done or in progress, and **drag to reorder by priority** (persisted via `goals` with `horizon = WEEK`). Your goals also render as a **mountain climb** — the route fills as goals get done, a climber stands at your current height, and a flag plants on the summit when everything's complete.
  - **Weekly focus + reflection**: focus, wins & highlights, lessons — saved per week (`weekly_reviews`, debounced autosave).
  - **📌 Set daily priorities** button opens a section listing all 7 days with an input for each day's top priority. Saving creates a pinned to-do on that day automatically (top of the Day page list), and editing/clearing the input updates or removes it.
  - **7-day overview**: memory + learned edit the same daily records as Day (two-way reflection).
- **Month page**
  - **Habit tracker grid**: a clean, scrollable table — every day header shows its **weekday letter and date** (weekends tinted, **today highlighted**, and tapping a date jumps straight to that day), the habit column stays **pinned while you scroll** with a colour dot, target, `N ✓` month count and a mini progress bar, and each row's **✏️ edit** button appears on hover. Tick days by tapping the circles; values are optional (empty cells stay blank instead of showing dashes, and the number box only appears when it holds a value or you hover it). For numeric habits you can log the real number (e.g. 8,000 of 10,000 steps) and tick the circle yourself — a number below the target never unticks a habit you checked. Hitting/exceeding the target when typing still ticks it automatically, and clearing the field removes the logged value. Shared with Day.
  - **🎯 Goals & milestones**: monthly focus plus a milestone list. Add milestones with emojis (type/paste any emoji or use the 😊 quick-picker), give each box a colour from 8 pastel swatches (recolour any box from its colour dot), check them off or mark **◐ In progress**, delete, and **move them up/down with ▲ ▼** to set priority order (persisted via `milestones` with `horizon = MONTH`).
  - **🪞 Reflect**: wins & lessons autosave (`monthly_reviews`). **Weekly wins and lessons from the weeks belonging to that month appear in the monthly lists automatically** (tagged with their week, one item per line); any of them can be kept with ＋ in your own monthly list, and you can add/remove your own wins and lessons.
  - **📈 Habit progress**: choose the graph you like — 📊 Progress bars, 🍩 Circles (one animated ring per habit plus an overall ring), 📈 Line graph (running total of days checked, one coloured line per habit) or 🗓️ Heatmap (every day of the month shaded by how many habits you checked). The choice is remembered per browser.
  - **➕ Manage habits**: “+ Add habit” in the tracker header (and on Insights) and a **✏️ edit** button on every row open the same form — name, 🔢 numeric vs ✓ checkbox, daily target + unit, colour swatches and **“Show on dashboard as”** (link the habit to a dashboard widget; links already taken are greyed out). 🗑 Delete needs a second confirming click.
  - **📚 Library tab**: chips for **Books**, **📸 Photos**, every library you create and **＋ New library**. Your own libraries pick an entry type — ✍️ Text, 📷 Photo or 📷✍️ Both — and their entries show as cards you can open (photo + title + text, remove from there). Books and photo memories keep working exactly as before.
- Year + Lifetime templates (UI scaffolding).
- **🏠 Home = Rhythm Hub (bento dashboard)**: a sky hero that follows the time of day (morning → afternoon → sunset → night, sun/moon arc) with your greeting, date, clock, reminders and CTA; a central **circular day clock** segmented by your real time blocks (what's now, time left, what's next); tap-to-log widgets; the horizon chips; and the **🎛️ daily widget row** — 💧 **Water** (a glass that fills as you log glasses, goal 8), 🚶 **Steps** (a 10-bar path where each bar is 1K — tap a bar to jump to that mark; 10 bars = 10,000, and going past 10K keeps the widget at 10 bars with a “+2000 over” badge), 📚 **Study** (a ring filling toward 2h, +30 min per tap), 💊 **Medicines** (three capsule toggles for daily doses), 🧹 **Chores** (five tiles you knock out one by one) and 📝 **Job applications** (a 10-bar path, one bar per application, goal 10). Four more wait behind the picker: 🙏 **Gratitude** (three stars — tap one for each thing you’re grateful for, goal 3), 💤 **Sleep** (a moon that waxes toward 8 hours as you log them), 📖 **Reading** (page lines filling toward 30 pages — each line is 5) and 🌳 **Time outside** (the tree grows toward 2 hours). The original six are what you see until you pick your own set. A **⚙️ card at the end of the row lets you choose which widgets you actually track** — untick the rest and they disappear (your choice is remembered). Every value saves instantly and is included in Drive backups. **🔗 Widgets and habits update each other**: ticking a linked habit (Day or Month) moves its widget, tapping a widget moves the habit's log for that day — same number both ways, with study converted between minutes and hours.
- **✨ Quote/joke of the day + favorites**: the Home spark card shows one quote or joke per day (alternating days) — it's fetched **at most once a day** and remembered in your account, so reopening the app never re-downloads it. Tap **⭐** to keep one and **✨ Saved (N)** to browse everything you've kept (remove any with 🗑) — favorites are saved to your account and included in Drive backups.
- **📊 Insights page**: three tabs — 📈 **Habits** (30-day completion, current/best streaks, a year-long heatmap you can filter per habit, 12-month trend), 🏔️ **Milestones** (status donut, created-vs-completed over time, per-horizon progress bars, recent movement) and 🎨 **Moods** (your days as colours: a 90-day mood river, a clickable mood calendar, shade distribution and mood-by-weekday patterns). Pairs with the new **mood picker** on the Day page — six colours (🌞 sunny, 😌 calm, 😖 tense, 😔 low, 🌙 reflective, 🌫️ foggy) plus an optional note.
- **📷 Gallery page**: browse your **photos of the day month by month** — ‹ › to move between months, each photo shown as a card with its emoji, date and caption. Tap one for a bigger view with the caption, how it made you feel, and a link straight to that day's page. Only days with a photo appear; empty months say so.
- **📓 Journal page**: every reflection you've written in one place — newest first, browsable month by month, each entry linking back to its day. Clean empty state when you haven't written yet.
- **🖼️ Vision board** (Lifetime page → Vision board tab, and the Year page → 🖼️ Board tab): your life areas as visual cards — pick an emoji, a colour and a **target year** for each, write the long-term intention, and stick up to **four photos in a 2×2 collage** on each card (tap a photo to view it big or remove it). A new **🎬 Entertainment & fun** area joins the defaults, and every card has a **✅ “already accomplished” toggle**. Tick it and that area's photos flow into Lifetime's new **📸 Collage tab** — a massive masonry wall of everything you've achieved, with lightbox viewing. The 🧭 Plan tab shows the same intentions as simple text fields, and everything **autosaves to your account** (included in Drive backups) — nothing is lost on refresh any more.
- **🖼️ Six theme moods, each with its own background picture**: Cream 🥛, Dawn 🌅, Ocean 🌊, Forest 🌲, Lavender 💜 and Rose 🌹 — every theme changes the whole site's colours **and** shows its own soft illustration behind everything (a gradient stays underneath as the fallback). Pick one in Settings → Appearance. On top of that, the **☀️/🌙 toggle** switches between warm paper light mode and a purpose-built **deep ink/navy-plum dark mode** (remembered per device, smooth transition).
- **🎭 Two interface styles — Calm (default) and Punch**: a compact **Calm/Punch** switch sits next to the light/dark toggle and flips `data-mode` on `<html>` (persisted, pre-painted). **Calm** = flat `#F8F9F7` canvas, white cards with a 1px `#EAECE8` hairline + whisper shadow, muted sage/dusty-sky/terracotta/lavender fills, 380–480ms silky zero-bounce motion, and *quiet* goal completion (checkmark fade + one soft border glow). **Punch** = ambient sage/peach canvas, crisper cards with deeper shadow + a colored top accent strip on active trackers, emerald/cobalt/coral/amber fills, 260–320ms springy motion, and a subtle sparkle + bold ✓ badge on goal completion. Both live entirely in CSS tokens (`styles/tokens.css`), so every widget/page follows automatically; typography is on a shared scale (28–32px hero, 40–44px tabular clock, 14–15px card titles) with `font-variant-numeric: tabular-nums` on the clock and every counter, an 8px spacing rhythm (24px sections / 16px grid gaps / 20px card padding), micro-animations (water-glass silk fill + ~1s wave slosh, capsule press-and-fill, digit roll on every increment, 400ms goal glow, sliding shared-element tab pill, 180ms tab cross-fade, 240ms sidebar push), a single **💡 Hints** toggle in the ⚙️ card for the "tap the glass…" instructions, and a global `prefers-reduced-motion` guard (CSS kill-switch + `<MotionConfig reducedMotion="user">`).
- **👤 Google sign-in, your own data**: everyone signs in with their own Google account (Settings shows the account + sign-out). Each account gets its **own workspace** — tasks, habits, reviews and settings are fully isolated per user — and the **first account to sign in adopts the existing data**. Signing in always lands you on the **Home dashboard**. The app verifies Google ID tokens server-side and issues its own 30-day session; a local **dev login** is available as a fallback while no OAuth client ID is configured (the in-app guide shows how).
- **☁️ Google Drive auto-backup**: sign in with Google once (Settings → Google Drive) and your data saves **automatically** into a “Rhythm & Reflection” folder in your own Drive; restore any time from the confirmation modal (shows counts, downloads a safety copy first). Uses the minimal `drive.file` scope — the app only ever sees files it creates. Requires a free `VITE_GOOGLE_CLIENT_ID` (the in-app panel shows the 5-step setup guide until then). Uploaded gallery files are not included; a manual JSON export is still available (photos stored *inside* the JSON — photo of the day, library entries, vision collages — do ride along).
- Habit presets seeded: 10k steps, 5L water, 2hrs study, 10 job applications.

## API (v1)

- `GET /health`
- `GET|PUT /daily-entries/:date`, `GET /daily-entries?from=&to=`, `PUT /daily-entries/:date/counters` (atomic merge of widget counters)
- `GET|POST /tasks`, `GET /tasks/day/:date`, `PATCH /tasks/reorder`, `POST /tasks/carry-over`, `GET /tasks/priorities?from=&to=`, `PUT /tasks/priority`, `PATCH|DELETE /tasks/:id`
- `GET|POST /goals`, `PATCH /goals/reorder`, `PATCH|DELETE /goals/:id`
- `GET /weekly-reviews?from=&to=`, `GET|PUT /weekly-reviews/:weekStart`
- `GET|PUT /monthly-reviews/:month`
- `GET|POST /milestones`, `PATCH /milestones/reorder`, `PATCH|DELETE /milestones/:id`
- `GET /time-blocks?date=`, `POST /time-blocks`, `PATCH|DELETE /time-blocks/:id`
- `GET|POST /habits`, `PATCH|DELETE /habits/:id`, `GET /habit-logs?from=&to=`, `PUT /habits/:habitId/logs/:date`, `GET /habits/stats?month=YYYY-MM` (habit create/update accepts `counterKey` to mirror a dashboard widget — both sides stay in sync)
- `GET|POST /libraries`, `PATCH|DELETE /libraries/:id`, `POST /libraries/:libraryId/entries`, `DELETE /libraries/entries/:entryId` — your own libraries (text / photo / both)
- `GET|PUT /settings/:key`, `GET /settings` — app settings (theme, widgets, vision board + photos, favorites…)
- `GET|POST /books`, `PATCH|DELETE /books/:id`
- `GET /assets?month=YYYY-MM`, `POST /assets/upload`, `PATCH|DELETE /assets/:id`
- `POST /auth/login`, `GET /auth/me` — Google sign-in (server-verified ID token → 30-day session JWT); every other endpoint requires `Authorization: Bearer <token>` and is scoped to the signed-in user's workspace.
- `GET /backup/export`, `POST /backup/import` (full transactional restore — powers Google Drive fetch)

## Notes

- Multi-user by design: each Google account gets its own workspace (the first sign-in adopts the seeded `default-workspace`).
- The client calls the API on the same hostname it was opened from (`:4000`), and the server accepts localhost / 127.0.0.1 / LAN origins, so `http://localhost:5174`, `http://127.0.0.1:5174` and phone access on the same Wi-Fi all work.
- The PWA service worker is registered in production builds only (network-first); in dev any old registration/cache is removed automatically so stale shells never hide fresh code.
- Images upload to `server/uploads` and are served at `/uploads/<filename>`.
- Backup JSON excludes uploaded image files.
- Numeric habit check-off rule: `PUT /habits/:habitId/logs/:date` with `{ isDone: true }` and no `valueNumeric` fills the target only when no value is logged; `valueNumeric` edits never change `isDone` unless a value at/above target is sent by the client; `valueNumeric: null` clears the logged value.
- Weekly reviews feed the monthly Reflect lists by the month that owns most of the week (the month containing the week's Thursday), so each week appears in exactly one month.
