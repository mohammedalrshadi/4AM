# frontend/ — 4Sport React app

Owner: **Abdelrahman Abdelkerim (A24MJ3025)** · Jira FB-27–FB-29 (Sprint 1), FB-33 (Sprint 2), FB-37, FB-38, FB-39, FB-48, FB-49 and FB-50 (Sprint 3)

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
| `/forgot-password`, `/reset-password` | Ask for a reset link by email; choose a new password from the link | F1 |
| `/privacy` | Bilingual privacy notice | NFR-P2 |
| `/` | Home: next bookings and events, upcoming events | US17 |
| `/account` | My account: details, download my data, delete my account | US22 |
| `/events`, `/events/:id` | Browse events; register, join the waitlist or leave | US17, US18 |
| `/facilities` | Directory: sport tabs, site, indoor/outdoor, search, Open/Closed, evidence badges | F2 |
| `/facilities/:id` | Detail: rules, hours, managing unit, source | F2 |
| `/facilities/:id/book` | Live calendar: pick a date and consecutive slots, within the facility's rules | F3, F4 |
| `/my-bookings` | Upcoming and past bookings, cancel | F4 |
| `/notices` | Notices about your bookings (confirmed, cancelled, closed), with an unread badge in the navigation bar | US16 |
| `/admin` | Haze / maintenance closures; cancel a single booking with a reason (admins only) | F7 (early), US14 |
| `/admin/events`, `/admin/events/new`, `/admin/events/:id` | Publish, edit or cancel an event; see who registered (admins only) | US17 |
| `/admin/dashboard` | Use by facility and by hour, bookings, cancellations and events, for a chosen period (admins only) | US19 |
| `/admin/facilities`, `/admin/facilities/:id` | Edit a facility's details, booking rules and opening hours, or hide it (admins only) | US20 |
| `/admin/log` | What admins changed, when and why (admins only) | US21 |

- **Language:** EN/BM switch in the navigation bar, remembered on the device.
- **Session:** renewed automatically before it expires (`src/lib/session.js`), so users stay signed in until they sign out.
- **Time:** every time is shown in Malaysia time (MYT, UTC+8), whatever the device's time zone.
- **Notices:** the unread badge is checked on every page change, when the user returns to the tab, and once a minute while the tab is visible. Emails and the 2-hour reminder are not built yet.
- **Live updates:** with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set, the calendar listens to Supabase Realtime. Without them, or if the connection drops, it refreshes every 10 seconds.

## Tests and build

```bash
npm test          # 51 tests: validation, closures, password reset, session renewal, facility form, events, dashboard figures, Malaysia time, BM/EN completeness
npm run build     # dist/ for Cloudflare Pages (public/_redirects handles routes)
```
