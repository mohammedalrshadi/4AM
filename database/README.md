# database/ — Supabase schema, access rules, seed and tests

Owner: **Adnan Ghadhban (A24MJ4019)** · Jira FB-21, FB-22, FB-23 (Sprint 1), FB-35 (Sprint 2), FB-47 (Sprint 3)

| File | What it does |
|---|---|
| `migrations/001_init_sprint1.sql` | F1/F2: `profiles`, `facilities` (bilingual names, site, indoor, evidence flags, booking rules), `operating_hours`; UTM-email-only sign-up (trigger + Before User Created hook); role from email domain; role-change guard; Row-Level Security |
| `migrations/002_sprint2_bookings.sql` | F3/F4: `bookings` with an **exclusion constraint** (no overlapping bookings), `closures` (haze, maintenance…), `slot_changes` feed for Realtime; functions `get_availability`, `create_booking`, `cancel_booking`, `create_closure`, `lift_closure` |
| `migrations/003_permissions_and_account_deletion.sql` | Visitors who aren't signed in can't call any function or read any table; signed-in users get only what the app needs; deleting an account cancels its upcoming bookings and keeps past ones without a name |
| `seed/001_facilities.sql` | 8 facilities from official UTM sources (UTM KL campus + Kolej Siswa Jaya). Hours are assumptions until confirmed |
| `tests/` | 60 checks plus two concurrency tests (20 requests for one slot; booking while the account is being deleted), on plain PostgreSQL |

## Set up Supabase

1. Create a project in the **Southeast Asia (Singapore)** region (the region cannot be changed later).
2. **SQL Editor:** run the three files in `migrations/` in number order, then `seed/001_facilities.sql`. If you ever re-run 002, run 003 again after it.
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

They create a scratch database, add a small stand-in for Supabase's `auth` schema, run every migration twice (to prove they are re-runnable), then check the rules (UTM domains, roles, RLS, every booking rule, closures, permissions, account deletion) and fire 20 simultaneous bookings at one slot: exactly one succeeds.

## Permissions: what each new migration must do

Supabase opens new tables and functions to everyone by default, and migration 003 closes that. So when you add:

- **a table:** enable Row-Level Security, then `revoke all ... from authenticated` and grant back only what the app needs;
- **a function:** `revoke execute ... from public, anon, authenticated`, then grant it to `authenticated` if the app calls it, and add its name to the list in `tests/run_tests.sql`.

The tests fail if a visitor who isn't signed in can reach anything.

## How double-booking is prevented

```sql
constraint bookings_no_overlap exclude using gist (facility_id with =, slot with &&)
  where (status = 'confirmed')
```

`slot` is a half-open `tstzrange` `[start, end)`, so 10:00–11:00 and 11:00–12:00 can sit back to back. Cancelled bookings drop out of the constraint and free the slot. If two requests race, PostgreSQL lets one commit and the other fails; `create_booking` turns that into `SLOT_TAKEN`, which the API returns as HTTP 409.
