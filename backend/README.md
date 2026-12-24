# backend/ — 4Sport REST API (Node.js + Express.js)

Owner: **Alrashadi Mohammed (A24MJ4015)** · Jira FB-24–FB-26 (Sprint 1), FB-34 (Sprint 2), FB-37, FB-38, FB-39, FB-48, FB-49 and FB-50 (Sprint 3)

## Run it

```bash
cd backend
npm install
cp .env.example .env      # SUPABASE_URL and SUPABASE_ANON_KEY (see database/README.md)
npm run dev               # http://localhost:4000
```

No Supabase project yet? `npm run dev:mock` runs the same API on in-memory **sample data** with the same booking rules. Accounts (password `Password123`): `student@graduate.utm.my`, `ali@graduate.utm.my`, `staff@utm.my`, `admin@utm.my`. No email is really sent: <http://localhost:4000/mock/emails> shows what would be, including password reset links.

## Endpoints

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | anyone | UTM email only; role from domain; optional matric; privacy consent |
| POST | `/api/auth/login` | anyone | session + user, or 401 with one generic message |
| POST | `/api/auth/forgot` | anyone | `{ email }` → emails a reset link; the answer is the same whether or not the email has an account |
| POST | `/api/auth/reset` | anyone with a link | `{ token, password }` → new password; the link works once, and every open session ends |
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
| GET | `/api/account/export` | signed in | everything 4Sport stores about the caller (US22) |
| POST | `/api/account/delete` | signed in | delete the caller's own account; needs `{password}` (US22) |
| GET | `/api/events`, `/api/events/:id` | signed in | upcoming events, or one event, with places taken and the caller's own place (US17) |
| POST | `/api/events/:id/register`, `/api/events/:id/unregister` | signed in | take a place or join the waitlist; leaving gives the place to the next person (US18) |
| POST, PATCH | `/api/events`, `/api/events/:id` | admin | publish an event; edit its text, places or deadline (US17) |
| POST | `/api/events/:id/cancel` | admin | cancel with a reason, tell everyone registered, free the time |
| GET | `/api/events/:id/registrations` | admin | who is registered or waiting, in order |
| GET | `/api/admin/events` | admin | every event, past and cancelled ones included |
| GET | `/api/admin/usage?from=&to=` | admin | use by facility and hour, and cancellations; totals only, no names (US19) |
| GET | `/api/admin/facilities` | admin | every facility with its hours, hidden ones included (US20) |
| PATCH | `/api/admin/facilities/:id` | admin | `{ settings, hours }`: only the settings to change; `hours` is the whole week, and a missing day is closed. Existing bookings are kept; `affectedBookings` counts those that no longer fit (US20) |
| GET | `/api/admin/audit?before=` | admin | what admins changed, newest first, 50 at a time; pass `nextBefore` back as `before` (US21) |

Errors always look like `{ "code": "SLOT_TAKEN", "error": "English message", "errorMs": "Mesej Bahasa Melayu" }` (`src/messages.js`).

All reads and writes run as the signed-in user, so Supabase Row-Level Security and the database functions' checks apply. The API uses no service-role key; only the email job below has one.

## Emails and reminders (US16)

`src/email-job` is a small program that Cloudflare runs on a schedule. It has no web address.

- **Every 2 minutes** it writes the reminders that are due (two hours before a booking or event) and emails every new notice, in both languages. An email that fails is tried again after 10 minutes, then 20, 40 and so on, for one day.
- **Every day at 03:30** it anonymises bookings older than one year, as the privacy notice promises.

It sends through [Brevo](https://www.brevo.com/features/email-api/), whose free plan allows 300 emails a day. To use another company, change `brevoSender` in `worker.js`.

To set it up, after the Supabase steps in `database/README.md`:

1. In Brevo, add the team's shared address as a sender, verify it, and create an API key. Use a shared address, not a personal one: every user sees it.
2. Fill in the addresses under `[vars]` in `src/email-job/wrangler.toml`.
3. Set the two secrets. The command asks for the value, so it never ends up in a file:
   ```bash
   npx wrangler secret put SUPABASE_SECRET_KEY --config src/email-job/wrangler.toml   # Supabase → Project Settings → API keys → Secret key
   npx wrangler secret put EMAIL_API_KEY --config src/email-job/wrangler.toml         # Brevo
   ```
4. `npx wrangler deploy --config src/email-job/wrangler.toml`

The Supabase secret key can read and change everything. Keep it out of git, chats, `.env` files of the API, and the frontend.

### Sending without a domain

The team has no web domain, so emails leave from a free address (such as Gmail) verified in Brevo. This has consequences:

- Brevo [replaces a free sender address](https://help.brevo.com/hc/en-us/articles/14925263522578) with one of its own and calls this temporary. The name stays "4Sport", and the job sets the team's address as the reply address.
- Emails are more likely to land in spam, so the app tells people to look there.
- **Test this first, before UAT:** send a sign-up, a password reset and a booking email to one real `@graduate.utm.my` and one real `@utm.my` inbox. If they don't arrive, the team needs a domain. In-app notices work without email, but sign-up and password reset don't.
- The 300 emails a day are shared with the sign-up and password reset emails Supabase sends through Brevo.

With a domain, authenticate it in Brevo and change `EMAIL_FROM`; the code stays the same.

## Tests

`npm test` runs 100 tests of the API and the email job with a fixed clock against the mock services.
