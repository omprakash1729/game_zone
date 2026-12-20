# GAME ZONE — Gaming Session Booking

Customer site (`/`) with a full-page WebGL dot layer built from the game artwork (characters re-form section to section as you scroll, with embers rising off them), a 3-step booking card in the hero, live slot availability and a WhatsApp hand-off. Staff dashboard (`/admin`) for attendance, walk-ins, pricing and CSV export.

**Stack:** React 19 · Vite · Tailwind CSS 4 · Framer Motion · Three.js (custom GLSL shader) · Supabase (Postgres + Auth)

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173  ·  admin at /admin
npm test           # booking-logic unit tests
npm run build      # production build in dist/
```

Without Supabase keys the app runs in **demo mode**. Bookings are saved in that browser's localStorage, and the admin password is `gamezone` (or `VITE_DEMO_ADMIN_PASSWORD`). A banner says so. Demo mode is for trying the site only. Connect Supabase before taking real bookings.

## Go live with Supabase (about 10 minutes)

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL Editor → New query**: paste all of [`supabase/schema.sql`](supabase/schema.sql) and run it. It creates the tables, security policies, booking functions and the 7 seeded games. It is safe to run again.
3. **Authentication → Users → Add user**: create the staff login (email + password).
4. Make that user an admin by running this in SQL Editor:
   ```sql
   insert into public.admin_users (user_id, email)
   select id, email from auth.users where email = 'you@example.com';
   ```
5. **Authentication → Providers → Email**: turn off "Allow new users to sign up", so nobody else can create accounts.
6. Copy `.env.example` to `.env` and fill in the values from **Project Settings → API**:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
7. Restart `npm run dev`. The demo banner disappears, and `/admin` asks for the Supabase login.

## Deploy

Build with `npm run build` and host `dist/` on Vercel, Netlify or any static host, with the two `VITE_` variables set in the host's environment settings. `vercel.json` and `public/_redirects` already route `/admin` to the app.

## How bookings stay correct

- **Saved before WhatsApp.** *Confirm booking* calls the `create_booking` database function, which validates every field, recomputes the price on the server, assigns a free station and generates the ID (`GZMMDD-XXXXX`). WhatsApp opens only after the booking is saved.
- **Pending until confirmed.** Website bookings start as **Pending WhatsApp**. Staff change the status in `/admin`: Confirm → Arrived → Completed, or No Show / Cancel.
- **No double bookings.** A Postgres exclusion constraint (`bookings_no_overlap`) rejects two active bookings on the same station at overlapping times, even if two people submit at the same moment. Cancelled and no-show bookings free their slot.
- **Stations.** Set *Settings → Stations* to the number of consoles that can run at once. A slot is shown as booked only when no single station is free for the whole session.
- **Privacy.** Visitors cannot read bookings or customer details. They see only which times are taken, through `get_booked_ranges`.
- **Abuse guard.** One phone number can hold at most 3 upcoming pending bookings.

## Admin dashboard (`/admin`)

- Six summary tiles (total, today, upcoming, pending, completed, no-shows). Click a tile to filter the list.
- Search by name, phone or booking ID, and filter by date, game and status.
- One-click buttons: Confirm, Mark as Arrived, Completed, No Show, Cancel, Restore.
- Click a booking for full details, staff notes and a "Send confirmation on WhatsApp" button.
- **+ Walk-in booking**: any 30-minute start time, defaulting to *Arrived*.
- **Export CSV** downloads the currently filtered rows.
- **Games & pricing**: edit prices for 1/2/3 players, show or hide games, set artwork URLs, accent colours and particle characters, or add new games.
- **Settings**: opening hours, slot interval, stations, how many days ahead customers can book, and the WhatsApp number.

Prices are **per group per hour** (₹150 / ₹200 / ₹250 for 1 / 2 / 3 players). GTA VI is a flat ₹140/hour for any group size (the booking card skips the players question when all three prices match). Opening hours default to 11 AM – 11 PM. Both can be changed in the dashboard.

## Dot formations

The hero draws each game's character as a field of dots. The formations are sampled from transparent cut-outs in `public/characters/` (`vice`, `warrior`, `ninja`, `ball`, `car`, `samurai`); `logo` draws the GAME ZONE wordmark. Each game picks its formation in *Games & pricing → Hero dot formation*; `spidey` draws the Spider-Man 2 title in dots. Card artwork lives in `public/games/`.

To add or replace a formation, save a **transparent-background** PNG or WebP (around 640px) in `public/characters/` and add it to `SHAPE_FILES` in [`src/particles/shapes.js`](src/particles/shapes.js). Opaque areas get dots; brighter pixels get more of them.

Only use artwork you have the rights to use.

**Performance:** about 16–22k dots on desktop and 7–9k on phones. Rendering pauses when the hero is off-screen or the tab is hidden. If WebGL is unavailable, the game artwork is shown instead. Booking never depends on the animation.

## Project map

```
src/
  Home.jsx                 customer site
  sections/                Hero, BookingCard, Pricing, Showcase (one screen per game), FinalCta
  particles/               engine.js (Three.js + shader), shapes.js, Stage.jsx (fixed layer + <DotAnchor>)
  admin/                   Admin.jsx (auth + tabs), Bookings.jsx, GamesAdmin.jsx, SettingsAdmin.jsx
  lib/booking.js           pricing, slots, overlap logic, WhatsApp message, CSV (pure + tested)
  lib/api.js               Supabase client; falls back to lib/demoStore.js in demo mode
supabase/schema.sql        tables, RLS, create_booking / get_booked_ranges
tests/booking.test.js      unit tests
```
