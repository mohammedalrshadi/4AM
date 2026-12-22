-- 4Sport · Sprint 3: database permissions and account-deletion rules
-- Requires 001 and 002. Safe to run again. If 002 is ever re-run, run this
-- file after it: both define cancel_booking.

-- ---------------------------------------------------------------
-- 1. Permissions (NFR-S1): least access, on top of Row-Level Security.
-- Supabase grants everything in `public` to `anon` (not signed in) and
-- `authenticated` by default. 4Sport shows nothing before sign-in, so `anon`
-- gets nothing. Later migrations must grant what `authenticated` needs.
-- ---------------------------------------------------------------

revoke all on public.profiles, public.facilities, public.operating_hours,
              public.bookings, public.closures, public.slot_changes
  from anon, authenticated;

grant select on public.profiles, public.facilities, public.operating_hours,
                public.bookings, public.closures, public.slot_changes to authenticated;
grant update on public.profiles to authenticated;                                        -- own profile, or admin (RLS)
grant insert, update, delete on public.facilities, public.operating_hours to authenticated; -- admin only (RLS)
-- Bookings and closures change only through the functions below.

-- Called by the app as a signed-in user. is_admin() is also used by the RLS policies.
revoke execute on function
  public.is_admin(),
  public.get_availability(uuid, date),
  public.create_booking(uuid, timestamptz, integer),
  public.cancel_booking(uuid, text),
  public.create_closure(text, uuid, timestamptz, timestamptz, text, text),
  public.lift_closure(uuid)
  from public, anon;
grant execute on function
  public.is_admin(),
  public.get_availability(uuid, date),
  public.create_booking(uuid, timestamptz, integer),
  public.cancel_booking(uuid, text),
  public.create_closure(text, uuid, timestamptz, timestamptz, text, text),
  public.lift_closure(uuid)
  to authenticated;

-- Internal: used only by triggers, other functions and the sign-up hook.
revoke execute on function
  public.utm_role_for_email(text),
  public.handle_new_user(),
  public.hook_before_user_created(jsonb),
  public.guard_profile_update(),
  public.closure_applies(public.closures, public.facilities),
  public.notify_slot_change()
  from public, anon, authenticated;

-- Supabase Auth runs the sign-up hook as this role; the hook calls utm_role_for_email.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant usage on schema public to supabase_auth_admin;
    grant execute on function public.hook_before_user_created(jsonb), public.utm_role_for_email(text) to supabase_auth_admin;
  end if;
end $$;

-- New tables and functions start without the default grants to `anon`.
-- PostgreSQL still lets everyone execute a new function, so each new one needs
-- its own `revoke ... from public`; database/tests fails if one is forgotten.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from anon;

-- ---------------------------------------------------------------
-- 2. Deleting an account (needed by US22). Past bookings stay, without a
-- name, so usage figures remain correct. Upcoming ones are cancelled.
-- ---------------------------------------------------------------

alter table public.bookings alter column user_id drop not null;

alter table public.bookings drop constraint if exists bookings_user_id_fkey;
alter table public.bookings add constraint bookings_user_id_fkey
  foreign key (user_id) references public.profiles (id) on delete set null;

alter table public.bookings drop constraint if exists bookings_cancelled_by_fkey;
alter table public.bookings add constraint bookings_cancelled_by_fkey
  foreign key (cancelled_by) references public.profiles (id) on delete set null;

alter table public.closures drop constraint if exists closures_created_by_fkey;
alter table public.closures add constraint closures_created_by_fkey
  foreign key (created_by) references public.profiles (id) on delete set null;

-- Frees the user's upcoming slots. The profile row is already locked when this
-- runs, so a booking made at the same moment is either seen here or refused.
create or replace function public.release_bookings_of_deleted_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.bookings
     set status = 'cancelled', cancelled_at = now(), cancel_reason = 'Account deleted'
   where user_id = old.id and status = 'confirmed' and lower(slot) > now();
  return old;
end;
$$;
revoke execute on function public.release_bookings_of_deleted_user() from public, anon, authenticated;

drop trigger if exists profiles_release_bookings on public.profiles;
create trigger profiles_release_bookings
  before delete on public.profiles
  for each row execute function public.release_bookings_of_deleted_user();

-- Same rules as in 002. A booking can now have no user, and `null <> uid` is
-- neither true nor false, which would have skipped the ownership check.
create or replace function public.cancel_booking(p_booking uuid, p_reason text default null)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_admin boolean := public.is_admin();
  b       public.bookings;
  f       public.facilities;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into b from public.bookings where id = p_booking for update;
  if not found or (b.user_id is distinct from v_uid and not v_admin) then
    raise exception 'BOOKING_NOT_FOUND';
  end if;
  if b.status = 'cancelled' then raise exception 'ALREADY_CANCELLED'; end if;
  if lower(b.slot) <= now() then raise exception 'BOOKING_PAST'; end if;

  if b.user_id is distinct from v_uid then
    if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  elsif not v_admin then
    select * into f from public.facilities where id = b.facility_id;
    if lower(b.slot) - now() < make_interval(mins => f.cancel_cutoff_minutes) then
      raise exception 'TOO_LATE_TO_CANCEL';
    end if;
  end if;

  update public.bookings
     set status = 'cancelled', cancelled_at = now(), cancelled_by = v_uid,
         cancel_reason = nullif(trim(coalesce(p_reason, '')), '')
   where id = b.id
   returning * into b;
  return b;
end;
$$;
