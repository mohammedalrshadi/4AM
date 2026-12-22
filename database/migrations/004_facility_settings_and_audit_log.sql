-- 4Sport · Sprint 3: facility settings (US20) and audit log (US21)
-- Requires 001–003. Safe to run again. Run the migrations in number order:
-- this file replaces cancel_booking, create_closure and lift_closure so that
-- they also write to the log.

-- ---------------------------------------------------------------
-- 1. Audit log (US21): who did what, and when. The app can only read it, and
-- only for admins. Names are not copied here: they come from the profile, so
-- they disappear when that account is deleted.
-- ---------------------------------------------------------------

create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  actor_id    uuid references public.profiles (id) on delete set null, -- null: SQL editor, or a deleted account
  action      text not null check (action in
                ('facility.updated', 'closure.created', 'closure.lifted', 'booking.cancelled', 'role.changed')),
  facility_id uuid references public.facilities (id) on delete set null,
  subject_id  uuid references public.profiles (id) on delete set null, -- whose role changed
  details     jsonb not null default '{}'
);

alter table public.audit_log enable row level security;
drop policy if exists audit_log_select on public.audit_log;
create policy audit_log_select on public.audit_log
  for select to authenticated
  using (public.is_admin());

revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;

create or replace function public.log_admin_action(
  p_action text, p_facility uuid, p_details jsonb, p_subject uuid default null)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.audit_log (actor_id, action, facility_id, details, subject_id)
  values (auth.uid(), p_action, p_facility, p_details, p_subject);
$$;
revoke execute on function public.log_admin_action(text, uuid, jsonb, uuid) from public, anon, authenticated;

-- A trigger, so a role changed in the SQL editor is recorded as well.
create or replace function public.log_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.log_admin_action('role.changed', null, jsonb_build_object('from', old.role, 'to', new.role), new.id);
  return new;
end;
$$;
revoke execute on function public.log_role_change() from public, anon, authenticated;

drop trigger if exists profiles_log_role on public.profiles;
create trigger profiles_log_role
  after update on public.profiles
  for each row when (old.role is distinct from new.role)
  execute function public.log_role_change();

-- ---------------------------------------------------------------
-- 2. Facility settings (US20). Every change goes through update_facility, so
-- none can skip the checks or the log.
-- ---------------------------------------------------------------

revoke insert, update, delete on public.facilities, public.operating_hours from authenticated;

-- People can still read a hidden facility they have booked, so My Bookings
-- keeps showing its name.
drop policy if exists facilities_select on public.facilities;
create policy facilities_select on public.facilities
  for select to authenticated
  using (is_active or public.is_admin()
         or exists (select 1 from public.bookings b where b.facility_id = facilities.id and b.user_id = auth.uid()));

create or replace function public.facility_hours(p_facility uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'day', day_of_week, 'open', to_char(open_time, 'HH24:MI'), 'close', to_char(close_time, 'HH24:MI'))
         order by day_of_week), '[]'::jsonb)
  from public.operating_hours where facility_id = p_facility;
$$;
revoke execute on function public.facility_hours(uuid) from public, anon, authenticated;

-- p_settings: only the columns to change, e.g. {"slot_minutes": 90}.
-- p_hours: the whole week, e.g. [{"day": 1, "open": "08:00", "close": "22:00"}];
--          a missing day is closed; null leaves the hours alone.
-- Existing bookings are kept. Returns how many upcoming ones no longer fit
-- (outside the new hours, or the facility is now hidden) for the admin to handle.
create or replace function public.update_facility(p_facility uuid, p_settings jsonb, p_hours jsonb default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  c_editable constant text[] := array[
    'name_en', 'name_ms', 'description_en', 'description_ms', 'location', 'source', 'contact_email', 'contact_phone',
    'indoor', 'court_count', 'existence_confirmed', 'details_confirmed', 'is_active',
    'slot_minutes', 'max_slots_per_booking', 'advance_days', 'max_active_bookings', 'cancel_cutoff_minutes'];
  f             public.facilities;
  n             public.facilities;
  v_settings    jsonb := coalesce(p_settings, '{}'::jsonb);
  v_changes     jsonb;
  v_old_hours   jsonb;
  v_new_hours   jsonb;
  v_affected    integer := 0;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  if jsonb_typeof(v_settings) <> 'object' or jsonb_typeof(coalesce(p_hours, '[]'::jsonb)) <> 'array' then
    raise exception 'INVALID_INPUT';
  end if;
  if exists (select 1 from jsonb_object_keys(v_settings) k where k <> all (c_editable)) then
    raise exception 'INVALID_INPUT';
  end if;

  select * into f from public.facilities where id = p_facility for update;
  if not found then raise exception 'FACILITY_NOT_FOUND'; end if;
  v_old_hours := public.facility_hours(f.id);

  begin
    n := jsonb_populate_record(f, v_settings);
    if trim(n.name_en) = '' or trim(n.name_ms) = '' then raise exception 'INVALID_INPUT'; end if;
    update public.facilities set
      name_en = n.name_en, name_ms = n.name_ms, description_en = n.description_en, description_ms = n.description_ms,
      location = n.location, source = n.source, contact_email = n.contact_email, contact_phone = n.contact_phone,
      indoor = n.indoor, court_count = n.court_count, existence_confirmed = n.existence_confirmed,
      details_confirmed = n.details_confirmed, is_active = n.is_active, slot_minutes = n.slot_minutes,
      max_slots_per_booking = n.max_slots_per_booking, advance_days = n.advance_days,
      max_active_bookings = n.max_active_bookings, cancel_cutoff_minutes = n.cancel_cutoff_minutes
    where id = f.id
    returning * into n;
    if p_hours is not null then
      delete from public.operating_hours where facility_id = f.id;
      insert into public.operating_hours (facility_id, day_of_week, open_time, close_time)
      select f.id, (h ->> 'day')::smallint, (h ->> 'open')::time, (h ->> 'close')::time
      from jsonb_array_elements(p_hours) h;
    end if;
  exception
    when
      check_violation or not_null_violation or unique_violation
      or invalid_text_representation or invalid_datetime_format
      or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'INVALID_INPUT';
  end;

  v_new_hours := public.facility_hours(f.id);
  select jsonb_object_agg(k, jsonb_build_array(to_jsonb(f) -> k, to_jsonb(n) -> k)) into v_changes
  from unnest(c_editable) k where (to_jsonb(f) -> k) is distinct from (to_jsonb(n) -> k);
  if v_changes is null and v_new_hours = v_old_hours then return 0; end if;

  if v_new_hours <> v_old_hours or (f.is_active and not n.is_active) then
    select count(*) into v_affected from public.bookings b
    where b.facility_id = f.id and b.status = 'confirmed' and lower(b.slot) > now()
      and (not n.is_active or not exists (
        select 1 from public.operating_hours h
        where h.facility_id = f.id
          and h.day_of_week = extract(dow from lower(b.slot) at time zone 'Asia/Kuala_Lumpur')
          and (lower(b.slot) at time zone 'Asia/Kuala_Lumpur')::time >= h.open_time
          and (upper(b.slot) at time zone 'Asia/Kuala_Lumpur')::time <= h.close_time));
  end if;

  perform public.log_admin_action('facility.updated', f.id,
    jsonb_build_object('changes', coalesce(v_changes, '{}'::jsonb), 'affected', v_affected)
    || case when v_new_hours <> v_old_hours
            then jsonb_build_object('hours', jsonb_build_array(v_old_hours, v_new_hours)) else '{}'::jsonb end);
  insert into public.slot_changes (facility_id) values (f.id); -- open calendars reload
  return v_affected;
end;
$$;
revoke execute on function public.update_facility(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.update_facility(uuid, jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------
-- 3. The existing admin actions, now logged. Rules are unchanged.
-- ---------------------------------------------------------------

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

  if b.user_id is distinct from v_uid then
    perform public.log_admin_action('booking.cancelled', b.facility_id,
      jsonb_build_object('reference', b.reference, 'start', lower(b.slot), 'reason', b.cancel_reason));
  end if;
  return b;
end;
$$;

create or replace function public.create_closure(
  p_scope text, p_facility uuid, p_start timestamptz, p_end timestamptz,
  p_reason_category text, p_note text default '')
returns table (closure_id uuid, cancelled_count integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  c     public.closures;
  v_n   integer;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  if p_start is null or p_end is null or p_end <= p_start then raise exception 'INVALID_RANGE'; end if;
  if p_scope = 'facility' and not exists (select 1 from public.facilities where id = p_facility) then
    raise exception 'FACILITY_NOT_FOUND';
  end if;

  insert into public.closures (scope, facility_id, period, reason_category, note, created_by)
  values (p_scope, case when p_scope = 'facility' then p_facility end,
          tstzrange(p_start, p_end, '[)'), p_reason_category, coalesce(p_note, ''), v_uid)
  returning * into c;

  update public.bookings b
     set status = 'cancelled', cancelled_at = now(), cancelled_by = v_uid,
         cancel_reason = 'Closure: ' || c.reason_category || coalesce(nullif(': ' || c.note, ': '), '')
    from public.facilities f
   where f.id = b.facility_id and b.status = 'confirmed'
     and public.closure_applies(c, f) and b.slot && c.period;
  get diagnostics v_n = row_count;

  perform public.log_admin_action('closure.created', c.facility_id, jsonb_build_object(
    'scope', c.scope, 'reasonCategory', c.reason_category, 'note', c.note,
    'start', p_start, 'end', p_end, 'cancelled', v_n));
  return query select c.id, v_n;
end;
$$;

create or replace function public.lift_closure(p_closure uuid)
returns public.closures
language plpgsql
security definer
set search_path = public
as $$
declare c public.closures;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  update public.closures set active = false where id = p_closure and active returning * into c;
  if not found then raise exception 'CLOSURE_NOT_FOUND'; end if;
  perform public.log_admin_action('closure.lifted', c.facility_id, jsonb_build_object(
    'scope', c.scope, 'reasonCategory', c.reason_category, 'start', lower(c.period), 'end', upper(c.period)));
  return c;
end;
$$;
