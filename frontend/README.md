# frontend/ — 4Sport React app

Owner: **Abdelrahman Abdelkerim (A24MJ3025)** · Jira FB-27–FB-29 (Sprint 1), FB-33 (Sprint 2)

## Run it

```bash
cd frontend
npm install
cp .env.example .env      # optional: Supabase URL + anon key turn on live updates
npm run dev               # http://localhost:5173 (calls the API on :4000)
```

## Screens

| Route | Screen | Requirement |
|---|---|---|
| `/login`, `/register` | Sign in; register with UTM email, optional matric, privacy consent | F1 |
| `/privacy` | Bilingual privacy notice | NFR-P2 |
| `/facilities` | Directory: sport tabs, site, indoor/outdoor, search, Open/Closed, evidence badges | F2 |
| `/facilities/:id` | Detail: rules, hours, managing unit, source | F2 |
| `/facilities/:id/book` | Live calendar: pick a date (today … +7) and up to 2 consecutive slots | F3, F4 |
| `/my-bookings` | Upcoming and past bookings, cancel | F4 |
| `/admin` | Haze / maintenance closures; cancel a single booking with a reason (admins only) | F7 (early), US14 |

- **Language:** EN/BM switch in the navigation bar, remembered on the device.
- **Session:** renewed automatically before it expires (`src/lib/session.js`), so users stay signed in until they sign out.
- **Time:** every time is shown in Malaysia time (MYT, UTC+8), whatever the device's time zone.
- **Live updates:** with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set, the calendar listens to Supabase Realtime. Without them, or if the connection drops, it refreshes every 10 seconds.

## Tests and build

```bash
npm test          # 29 tests: validation, session renewal, Malaysia time, BM/EN completeness
npm run build     # dist/ for Cloudflare Pages (public/_redirects handles routes)
```
