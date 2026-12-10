# database/ — Supabase schema, access rules and seed (Sprint 1)

Owner: **Adnan Ghadhban** · Jira FB-21, FB-22, FB-23

| File | What it does |
|---|---|
| `migrations/001_init_sprint1.sql` | Tables `profiles`, `facilities`, `operating_hours`; sign-up trigger (every new user is a `student`); role-change guard; Row-Level Security policies |
| `seed/001_facilities.sql` | One sample facility per sport (6) with weekly hours. **Replace names and locations with the real UTMKL details.** |

## Set up a Supabase project

1. Create a project at supabase.com (free plan).
2. **SQL Editor →** run `migrations/001_init_sprint1.sql`, then `seed/001_facilities.sql`. Both are safe to run again.
3. **Authentication → Sign In / Providers → Email:** for class testing you can turn off *Confirm email* so new accounts can sign in at once.
4. **Project Settings → API:** copy the *Project URL* and *anon public* key into `backend/.env`.
5. Register your first account through the app, then make it an admin in the SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@graduate.utm.my';
   ```

## Access rules (RLS)

| Table | Read | Write |
|---|---|---|
| `profiles` | own row; admins read all | own row (role changes blocked unless admin); admins update any |
| `facilities` | signed-in users read active rows; admins read all | admins only |
| `operating_hours` | when the facility is readable | admins only |

Verified on PostgreSQL 16 with a stubbed `auth` schema: the metadata `role` is ignored at sign-up, students see only active facilities, a student can't promote themselves or edit facilities, and an admin can change roles.

Sprint 2 adds `bookings` and `maintenance_blocks`, with an exclusion constraint that stops overlapping bookings.
