# backend/ — 4Sport REST API (Node.js + Express.js)

Owner: **Alrashadi Mohammed (A24MJ4015)** · Jira FB-24–FB-26 (Sprint 1), FB-34 (Sprint 2), FB-38, FB-39 and FB-48 (Sprint 3)

## Run it

```bash
cd backend
npm install
cp .env.example .env      # SUPABASE_URL and SUPABASE_ANON_KEY (see database/README.md)
npm run dev               # http://localhost:4000
```

No Supabase project yet? `npm run dev:mock` runs the same API on in-memory **sample data** with the same booking rules. Accounts (password `Password123`): `student@graduate.utm.my`, `ali@graduate.utm.my`, `staff@utm.my`, `admin@utm.my`.

## Endpoints

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | anyone | UTM email only; role from domain; optional matric; privacy consent |
| POST | `/api/auth/login` | anyone | session + user, or 401 with one generic message |
| POST | `/api/auth/refresh` | anyone | `{ refreshToken }` → new session, or 401 when it can't be renewed |
| POST | `/api/auth/logout` | signed in | ends this device's session |
| GET | `/api/auth/me` | signed in | current user |
| GET | `/api/facilities?sport=&site=&indoor=&q=` | signed in | directory with Open/Closed status |
| GET | `/api/facilities/:id` | signed in | detail, rules, hours |
| GET | `/api/facilities/:id/availability?date=YYYY-MM-DD` | signed in | slots for one day, up to the facility's booking window (7 days unless an admin changes it) |
| POST | `/api/bookings` | signed in | `{ facilityId, start, slots }` → 201, or 409 `SLOT_TAKEN` / 422 rule codes |
| GET | `/api/bookings/me` | signed in | upcoming and past |
| POST | `/api/bookings/:id/cancel` | owner / admin | admin must send `{ reason }` |
| GET | `/api/closures` | signed in | current and upcoming closures |
| POST | `/api/closures` | admin | close a facility, all outdoor facilities, or all; cancels affected bookings |
| POST | `/api/closures/:id/lift` | admin | reopen |
| GET | `/api/notices?before=` | signed in | your own notices with the booking they are about, newest first, 20 at a time; pass `nextBefore` back as `before` (US16) |
| GET | `/api/notices/unread` | signed in | `{ unread }` for the badge |
| POST | `/api/notices/read` | signed in | `{ ids }` → marks those as read and returns the new `{ unread }` |
| GET | `/api/admin/status` | admin | admin check (TC05) |
| GET | `/api/admin/bookings?date=YYYY-MM-DD&facilityId=` | admin | one day's confirmed bookings with the holder's name and email (US14) |
| GET | `/api/admin/facilities` | admin | every facility with its hours, hidden ones included (US20) |
| PATCH | `/api/admin/facilities/:id` | admin | `{ settings, hours }`: only the settings to change; `hours` is the whole week, and a missing day is closed. Existing bookings are kept; `affectedBookings` counts those that no longer fit (US20) |
| GET | `/api/admin/audit?before=` | admin | what admins changed, newest first, 50 at a time; pass `nextBefore` back as `before` (US21) |

Errors always look like `{ "code": "SLOT_TAKEN", "error": "English message", "errorMs": "Mesej Bahasa Melayu" }` (`src/messages.js`).

All reads and writes run as the signed-in user, so Supabase Row-Level Security and the database functions' checks apply. No service-role key is used.

## Tests

`npm test` runs 61 API tests with a fixed clock against the mock services.
