-- 4Sport · Sprint 3: download my data, delete my account (US22, NFR-P3)
-- Requires 001–007. Safe to run again.
-- Both functions work only on the caller's own account, so the API needs no
-- service-role key.

-- ---------------------------------------------------------------
-- 1. Everything 4Sport stores about the caller. Nothing about anyone else: an
-- admin's own actions are included, but not the names of the people affected.
-- ---------------------------------------------------------------

create or replace function public.my_data()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  return jsonb_build_object(
    'profile', (
      select to_jsonb(p) - 'id' || jsonb_build_object('last_sign_in_at', to_jsonb(u) -> 'last_sign_in_at')
      from public.profiles p join auth.users u on u.id = p.id where p.id = v_uid),
    'bookings', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'reference', b.reference, 'name_en', f.name_en, 'name_ms', f.name_ms,
        'start', lower(b.slot), 'end', upper(b.slot), 'status', b.status, 'created_at', b.created_at,
        'cancelled_at', b.cancelled_at, 'cancelled_by_me', b.cancelled_by is not distinct from v_uid,
        'cancel_reason', b.cancel_reason) order by b.created_at, b.id), '[]')
      from public.bookings b join public.facilities f on f.id = b.facility_id where b.user_id = v_uid),
    'registrations', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'title_en', e.title_en, 'title_ms', e.title_ms, 'name_en', f.name_en, 'name_ms', f.name_ms,
        'start', e.starts_at, 'end', e.ends_at, 'event_status', e.status,
        'status', r.status, 'created_at', r.created_at) order by r.id), '[]')
      from public.event_registrations r join public.events e on e.id = r.event_id
      join public.facilities f on f.id = e.facility_id where r.user_id = v_uid),
    'notices', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'created_at', n.created_at, 'kind', n.kind, 'read_at', n.read_at,
        'reference', b.reference, 'title_en', e.title_en, 'title_ms', e.title_ms) order by n.id), '[]')
      from public.notices n left join public.bookings b on b.id = n.booking_id
      left join public.events e on e.id = n.event_id where n.user_id = v_uid),
    'admin_log', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'created_at', l.created_at, 'action', l.action, 'by_me', l.actor_id is not distinct from v_uid,
        'about_me', l.subject_id is not distinct from v_uid,
        'name_en', f.name_en, 'name_ms', f.name_ms, 'details', l.details) order by l.id), '[]')
      from public.audit_log l left join public.facilities f on f.id = l.facility_id
      where l.actor_id = v_uid or l.subject_id = v_uid)
  );
end;
$$;

-- ---------------------------------------------------------------
-- 2. Deleting the account. The rules in 003 and 006 do the rest in the same
-- transaction: upcoming bookings are cancelled, event places go to the
-- waitlist, and past bookings and log entries stay without a name.
--
-- The password must have been entered in the last five minutes, so a phone left
-- signed in is not enough to erase someone's account. Supabase Auth records in
-- the token (`amr`) when the password was entered, and renewing the token does
-- not change it.
-- ---------------------------------------------------------------

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_amr   jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb -> 'amr';
  v_admin boolean := public.is_admin();
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if jsonb_typeof(v_amr) is distinct from 'array' or not exists (
    select 1 from jsonb_array_elements(v_amr) a
    where a ->> 'method' = 'password'
      and to_timestamp((a ->> 'timestamp')::double precision) > now() - interval '5 minutes'
  ) then
    raise exception 'PASSWORD_NEEDED';
  end if;

  -- Without an admin nobody could manage the facilities. The lock makes two
  -- admins who leave at the same moment take turns, so one of them stays.
  if v_admin then
    perform 1 from public.profiles where role = 'admin' order by id for update;
    if not exists (select 1 from public.profiles where role = 'admin' and id <> v_uid) then
      raise exception 'LAST_ADMIN';
    end if;
  end if;

  delete from auth.users where id = v_uid;

  -- Supabase Auth's own sign-in log holds the email address too. It can be
  -- switched off or out of reach in a project; the account is deleted either way.
  begin
    delete from auth.audit_log_entries where payload ->> 'actor_id' = v_uid::text;
  exception when undefined_table or insufficient_privilege then null;
  end;
end;
$$;

revoke execute on function public.my_data(), public.delete_my_account() from public, anon, authenticated;
grant execute on function public.my_data(), public.delete_my_account() to authenticated;
