# backend/ — 4Sport REST API (Node.js + Express.js)

Owner: **Alrashadi Mohammed** · Jira FB-24, FB-25, FB-26

## Run it

```bash
cd backend
npm install
cp .env.example .env      # fill in SUPABASE_URL and SUPABASE_ANON_KEY (see database/README.md)
npm run dev               # http://localhost:4000
```

No Supabase project yet? `npm run dev:mock` runs the same API on in-memory **sample data**.
Accounts: `student@graduate.utm.my`, `staff@utm.my`, `admin@utm.my`, all with password `Password123`.

## Endpoints (Sprint 1)

| Method | Path | Auth | Result |
|---|---|---|---|
| GET | `/api/health` | none | `{ ok: true }` |
| POST | `/api/auth/register` | none | `201`; new account is always a Student |
| POST | `/api/auth/login` | none | `200` session + user, or `401` "Email or password is incorrect" |
| GET | `/api/auth/me` | Bearer | current user and role |
| GET | `/api/facilities?sport=` | Bearer | active facilities, optional sport filter (`400` for an unknown sport) |
| GET | `/api/facilities/:id` | Bearer | facility + weekly hours, or `404` |
| GET | `/api/admin/status` | Bearer, admin | `200` for admins, `403` for Students and Staff |

All reads run as the signed-in user, so Supabase Row-Level Security applies as well. No service-role key is used.

## Structure

```
src/
  app.js                  Express app (routes, errors)
  server.js               starts the API with Supabase
  mock-server.js          starts the API with sample data
  middleware/auth.js      requireAuth, requireRole
  routes/                 auth.js, facilities.js, admin.js
  services/               supabaseServices.js (real), mockServices.js (sample data)
  validation.js           input checks shared by the routes
test/                     node:test + supertest
```

## Tests

`npm test` runs 13 API tests against the mock services, covering TC01–TC08 from the Sprint 1 report at API level.
