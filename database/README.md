# database/ — Supabase schema, access rules, seed and tests

Owner: **Adnan Ghadhban (A24MJ4019)** · Jira FB-21, FB-22, FB-23 (Sprint 1), FB-35 (Sprint 2)

| File | What it does |
|---|---|
| `migrations/001_init_sprint1.sql` | F1/F2: `profiles`, `facilities` (bilingual names, site, indoor, evidence flags, booking rules), `operating_hours`; UTM-email-only sign-up (trigger + Before User Created hook); role from email domain; role-change guard; Row-Level Security |
| `migrations/002_sprint2_bookings.sql` | F3/F4: `bookings` with an **exclusion constraint** (no overlapping bookings), `closures` (haze, maintenance…), `slot_changes` feed for Realtime; functions `get_availability`, `create_booking`, `cancel_booking`, `create_closure`, `lift_closure` |
| `seed/001_facilities.sql` | 8 facilities from official UTM sources (UTM KL campus + Kolej Siswa Jaya). Hours are assumptions until confirmed |
| `tests/` | 46 checks plus a 20-request concurrency test, on plain PostgreSQL |

## Set up Supabase

1. Create a project in the **Southeast Asia (Singapore)** region (the region cannot be changed later).
2. **SQL Editor:** run `migrations/001_init_sprint1.sql`, `migrations/002_sprint2_bookings.sql`, then `seed/001_facilities.sql`.
3. **Authentication → Hooks → Before User Created:** choose Postgres function `public.hook_before_user_created`.
4. **Authentication → Sign In / Providers → Email:** keep *Confirm email* ON. Set up custom SMTP (the built-in mailer sends only 2 emails per hour).
5. **Project Settings → API:** copy the Project URL and anon key into `backend/.env` and `frontend/.env`.
6. Make the first admin in the SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'name@utm.my';
   ```
7. Free projects pause after a week without activity: open the project before every demo.

## Run the tests (no Supabase needed)

```bash
PSQL="psql -h localhost -U postgres" ./database/tests/run_tests.sh
```

They create a scratch database, add a small stand-in for Supabase's `auth` schema, run both migrations twice (to prove they are re-runnable), then check the rules (UTM domains, roles, RLS, every booking rule, closures) and fire 20 simultaneous bookings at one slot: exactly one succeeds.

## How double-booking is prevented

```sql
constraint bookings_no_overlap exclude using gist (facility_id with =, slot with &&)
  where (status = 'confirmed')
```

`slot` is a half-open `tstzrange` `[start, end)`, so 10:00–11:00 and 11:00–12:00 can sit back to back. Cancelled bookings drop out of the constraint and free the slot. If two requests race, PostgreSQL lets one commit and the other fails; `create_booking` turns that into `SLOT_TAKEN`, which the API returns as HTTP 409.
