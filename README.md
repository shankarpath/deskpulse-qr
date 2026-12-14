# DeskPulse QR — Automated Daily Desk Shuffle & Availability

A production-ready Next.js + Tailwind CSS + Supabase app for 5 office desks (`Desk-1` through `Desk-5`) with:
- **Daily 6:00 AM IST Auto-Shuffle**: Randomly assigns the 5 desks across active office shifts (**2 Morning**, **1 General**, **2 Afternoon**), automatically excluding **Night_WFH** employees.
- **Employee Photos & Avatars**: Upload headshots (automatically compressed to 320×320 WebP client-side and stored in Supabase Storage `employee-photos` or local `data/uploads/`) or paste external photo URLs, with monogram fallback avatars.
- **Option A & Option B Static QR Codes**:
  - **Option B (`/`)**: Single common QR dashboard showing all 5 desks, photos, live leave availability, and today's activity log.
  - **Option A (`/desk/1` .. `/desk/5`)**: Individual desk sticker pages showing who sits at that desk today.
  - **QR Studio (`/qr`)**: Generate, download PNGs, and print stickers for both Option A and Option B.
- **Dynamic Leave Handling & Double-Occupancy Guard**: Confirm **Mark Leave** to immediately switch a desk to `Free (Leave)` so anyone else in the office can **Occupy** it for the day (while preventing one employee from occupying two desks simultaneously).
- **Optional Admin PIN Protection**: Set `ADMIN_PIN` in production to lock **Shuffle Now** and **Roster / Photo** edits behind a signed HTTP-only session cookie.
- **Health Check**: `GET /api/health` verifies database connectivity and timezone configuration.

## Screenshots

| Today's Seat Map | Individual Desk QR Pass |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Desk Pass](docs/screenshots/desk-pass.png) |

| QR Sticker Studio | Team Roster & Photos |
| --- | --- |
| ![QR Studio](docs/screenshots/qr-studio.png) | ![Team Roster](docs/screenshots/roster.png) |

## Quick Start (Local Demo Mode)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Local Demo Mode persists data in `data/db.json` and uploaded photos in `data/uploads/`.

## Production Setup (Supabase + Vercel + GitHub Actions)

1. **Create a Supabase Project** and run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor. This creates `employees` (with `photo_url`), `desks`, `daily_assignments`, `activity_logs`, enables Realtime, and creates the `employee-photos` public Storage bucket.
2. **Configure Environment Variables** (see [`.env.example`](.env.example)):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `CRON_SECRET` (random secret string for `/api/cron/shuffle`)
   - `ADMIN_PIN` (optional PIN to protect Shuffle & Roster changes)
   - `NEXT_PUBLIC_APP_URL` (your deployed Vercel URL)
   - `APP_TIMEZONE=Asia/Kolkata`
3. **Deploy to Vercel** with those environment variables set.
4. **Enable 6:00 AM IST Auto-Shuffle via GitHub Actions**:
   - In GitHub **Settings → Secrets and variables → Actions**, add `APP_URL` and `CRON_SECRET`.
   - [`.github/workflows/daily-shuffle.yml`](.github/workflows/daily-shuffle.yml) runs daily at `30 0 * * *` UTC (`6:00 AM IST`) and calls `POST /api/cron/shuffle`.
