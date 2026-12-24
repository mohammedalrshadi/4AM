# database/ — Supabase schema, access rules, seed and tests

Owner: **Adnan Ghadhban (A24MJ4019)** · Jira FB-21, FB-22, FB-23 (Sprint 1), FB-35 (Sprint 2), FB-37, FB-38, FB-39, FB-47, FB-48 and FB-49 (Sprint 3)

| File | What it does |
|---|---|
| `migrations/001_init_sprint1.sql` | F1/F2: `profiles`, `facilities` (bilingual names, site, indoor, evidence flags, booking rules), `operating_hours`; UTM-email-only sign-up (trigger + Before User Created hook); role from email domain; role-change guard; Row-Level Security |
| `migrations/002_sprint2_bookings.sql` | F3/F4: `bookings` with an **exclusion constraint** (no overlapping bookings), `closures` (haze, maintenance…), `slot_changes` feed for Realtime; functions `get_availability`, `create_booking`, `cancel_booking`, `create_closure`, `lift_closure` |
| `migrations/003_permissions_and_account_deletion.sql` | Visitors who aren't signed in can't call any function or read any table; signed-in users get only what the app needs; deleting an account cancels its upcoming bookings and keeps past ones without a name |
| `migrations/004_facility_settings_and_audit_log.sql` | `update_facility`: the only way to change a facility's details, rules and hours (admins only, all or nothing); `audit_log`: every admin action, readable by admins and not editable from the app |
| `migrations/005_notices.sql` | `notices`: written by a trigger together with every booking and cancellation, so none can be missed; users see only their own and can only mark them as read. What a user did themself starts as read |
| `migrations/006_events.sql` | `events` and `event_registrations`. An event reserves its time as a row in `bookings`, so events and bookings can't overlap. Freed places go to the waitlist in order, also when an account is deleted; a closure cancels the event and tells everyone |
| `migrations/007_usage_report.sql` | `usage_report`: how much of each facility's opening time was used, hour by hour, and who cancelled bookings. Admins only, up to a year at a time, no names |
| `migrations/008_my_data.sql` | `my_data`: everything stored about the caller. `delete_my_account`: deletes the caller's own account if the password was entered in the last five minutes; the only admin can't leave |
| `migrations/009_emails_and_retention.sql` | Functions for the scheduled email job, closed to users: reminders two hours before, the queue of emails to send, and anonymising bookings older than one year |
| `seed/001_facilities.sql` | 8 facilities from official UTM sources (UTM KL campus + Kolej Siswa Jaya). Hours are assumptions until confirmed |
| `tests/` | 191 checks plus five concurrency tests (20 requests for one slot; 20 people for 5 event places; booking while the account is being deleted; the last two admins leaving at once; ten email runs at once), on plain PostgreSQL |

## Set up Supabase

1. Create a project in the **Southeast Asia (Singapore)** region (the region cannot be changed later).
2. **SQL Editor:** run the files in `migrations/` in number order, then `seed/001_facilities.sql`. If you ever re-run one, run every later one again after it: they replace parts of the earlier files. Once the first reminder exists, 006 refuses to run again; write a new migration instead.
3. **Authentication → Hooks → Before User Created:** choose Postgres function `public.hook_before_user_created`.
4. **Authentication → Sign In / Providers → Email:** keep *Confirm email* ON. Set up custom SMTP, because the built-in mailer only reaches the project's own team: use the SMTP server, login and SMTP key shown in Brevo (the SMTP key is not the API key), with the same sender as the email job (`backend/README.md`). Supabase then allows 30 emails an hour; raise this under *Rate Limits* before UAT. Also keep *Email OTP expiration* at 3600 seconds, the hour our email promises.
   - **Authentication → URL Configuration → Site URL:** the address of the app. Links in emails start with it.
   - **Authentication → Emails → Confirm sign up:** paste `backend/email-templates/confirm-email.html`.
   - **Authentication → Emails → Reset password:** paste `backend/email-templates/reset-password.html`; the subject is in its first line. Without it, reset links don't open our page.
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

They create a scratch database, add a small stand-in for Supabase's `auth` schema, run every migration twice (to prove they are re-runnable), then check the rules (UTM domains, roles, RLS, every booking rule, closures, permissions, facility settings, audit log, notices, account deletion) and fire 20 simultaneous bookings at one slot: exactly one succeeds.

## Permissions: what each new migration must do

Supabase opens new tables and functions to everyone by default, and migration 003 closes that. So when you add:

- **a table:** enable Row-Level Security, then `revoke all ... from authenticated` and grant back only what the app needs;
- **a function:** `revoke execute ... from public, anon, authenticated`, then grant it to `authenticated` if the app calls it, and add its name to the list in `tests/run_tests.sql`;
- **an admin action:** call `log_admin_action(...)` in the same function, and add the action to the check on `audit_log`.

The tests fail if a visitor who isn't signed in can reach anything.

## How double-booking is prevented

```sql
constraint bookings_no_overlap exclude using gist (facility_id with =, slot with &&)
  where (status = 'confirmed')
```

`slot` is a half-open `tstzrange` `[start, end)`, so 10:00–11:00 and 11:00–12:00 can sit back to back. Cancelled bookings drop out of the constraint and free the slot. If two requests race, PostgreSQL lets one commit and the other fails; `create_booking` turns that into `SLOT_TAKEN`, which the API returns as HTTP 409.
