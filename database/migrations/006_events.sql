-- 4Sport · Sprint 3: sporting events (US17), registration and waitlist (US18)
-- Requires 001–005. Safe to run again.

-- ---------------------------------------------------------------
-- 1. Tables. An event reserves its time as a row in `bookings` (with no user),
-- so the no-overlap rule covers events and ordinary bookings together. Time and
-- place are fixed once published: to move an event, cancel it and create another.
-- ---------------------------------------------------------------

create table if not exists public.events (
  id                    uuid primary key default gen_random_uuid(),
  title_en              text not null check (char_length(trim(title_en)) between 1 and 120),
  title_ms              text not null check (char_length(trim(title_ms)) between 1 and 120),
  description_en        text not null default '',
  description_ms        text not null default '',
  sport                 text not null
                          check (sport in ('football', 'badminton', 'tennis', 'futsal', 'basketball', 'volleyball')),
  facility_id           uuid not null references public.facilities (id),
  starts_at             timestamptz not null,
  ends_at               timestamptz not null check (ends_at > starts_at),
  capacity              integer not null check (capacity between 1 and 500),
  registration_deadline timestamptz not null check (registration_deadline <= starts_at),
  status                text not null default 'published' check (status in ('published', 'cancelled')),
  cancel_reason         text,
  created_by            uuid references public.profiles (id) on delete set null,
  created_at            timestamptz not null default now()
);
create index if not exists events_starts_at on public.events (starts_at);

-- `id` gives the order of the waitlist. Leaving an event deletes the row.
create table if not exists public.event_registrations (
  id         bigint generated always as identity primary key,
  event_id   uuid not null references public.events (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  status     text not null check (status in ('registered', 'waitlisted')),
  created_at timestamptz not null default now(),
  constraint event_registrations_once unique (event_id, user_id)
);
create index if not exists event_registrations_user on public.event_registrations (user_id);

alter table public.bookings add column if not exists event_id uuid references public.events (id);
alter table public.bookings drop constraint if exists bookings_event_has_no_user;
alter table public.bookings add constraint bookings_event_has_no_user check (event_id is null or user_id is null);

alter table public.events              enable row level security;
alter table public.event_registrations enable row level security;

drop policy if exists events_select on public.events;
create policy events_select on public.events
  for select to authenticated
  using (true);

-- Who registered is private: users see their own row, admins see all.
drop policy if exists event_registrations_select on public.event_registrations;
create policy event_registrations_select on public.event_registrations
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

revoke all on public.events, public.event_registrations from anon, authenticated;
grant select on public.events, public.event_registrations to authenticated;

-- An event at a facility that was hidden later still shows where it takes place.
drop policy if exists facilities_select on public.facilities;
create policy facilities_select on public.facilities
  for select to authenticated
  using (is_active or public.is_admin()
         or exists (select 1 from public.bookings b where b.facility_id = facilities.id and b.user_id = auth.uid())
         or exists (select 1 from public.events e where e.facility_id = facilities.id));

-- ---------------------------------------------------------------
-- 2. The log and the notices learn about events
-- ---------------------------------------------------------------

alter table public.audit_log drop constraint if exists audit_log_action_check;
alter table public.audit_log add constraint audit_log_action_check check (action in
  ('facility.updated', 'closure.created', 'closure.lifted', 'booking.cancelled', 'role.changed',
   'event.created', 'event.updated', 'event.cancelled'));

alter table public.notices add column if not exists event_id uuid references public.events (id) on delete cascade;
alter table public.notices alter column booking_id drop not null;
alter table public.notices drop constraint if exists notices_kind_check;
alter table public.notices add constraint notices_kind_check check (kind in
  ('booking.confirmed', 'booking.cancelled',
   'event.registered', 'event.waitlisted', 'event.promoted', 'event.cancelled'));
alter table public.notices drop constraint if exists notices_one_subject;
alter table public.notices add constraint notices_one_subject check (num_nonnulls(booking_id, event_id) = 1);

create or replace function public.write_registration_notice()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notices (user_id, kind, event_id, read_at)
  values (new.user_id, case when tg_op = 'UPDATE' then 'event.promoted' else 'event.' || new.status end, new.event_id,
          case when new.user_id = auth.uid() then now() end);
  return new;
end;
$$;
revoke execute on function public.write_registration_notice() from public, anon, authenticated;

drop trigger if exists registrations_notice_new on public.event_registrations;
create trigger registrations_notice_new
  after insert on public.event_registrations
  for each row execute function public.write_registration_notice();

drop trigger if exists registrations_notice_promoted on public.event_registrations;
create trigger registrations_notice_promoted
  after update on public.event_registrations
  for each row when (old.status = 'waitlisted' and new.status = 'registered')
  execute function public.write_registration_notice();

-- ---------------------------------------------------------------
-- 3. Waitlist: a free place goes to whoever has waited longest, in the same
-- transaction that freed it. Every function that changes registrations locks the
-- event row first, so two people can't take the last place.
-- ---------------------------------------------------------------

create or replace function public.promote_waitlist(p_event uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.event_registrations set status = 'registered'
  where id in (
    select w.id from public.event_registrations w
    where w.event_id = p_event and w.status = 'waitlisted'
    order by w.id
    limit (select greatest(0, e.capacity - (select count(*) from public.event_registrations r
                                            where r.event_id = e.id and r.status = 'registered'))
           from public.events e where e.id = p_event));
$$;
revoke execute on function public.promote_waitlist(uuid) from public, anon, authenticated;

-- A trigger, so a place is also passed on when an account is deleted.
create or replace function public.fill_freed_place()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform 1 from public.events
   where id = old.event_id and status = 'published' and starts_at > now() for update;
  if found then perform public.promote_waitlist(old.event_id); end if;
  return old;
end;
$$;
revoke execute on function public.fill_freed_place() from public, anon, authenticated;

drop trigger if exists registrations_fill_place on public.event_registrations;
create trigger registrations_fill_place
  after delete on public.event_registrations
  for each row when (old.status = 'registered')
  execute function public.fill_freed_place();

create or replace function public.register_for_event(p_event uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  e        public.events;
  v_status text;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into e from public.events where id = p_event for update;
  if not found then raise exception 'EVENT_NOT_FOUND'; end if;
  if e.status = 'cancelled' then raise exception 'EVENT_CANCELLED'; end if;
  if e.registration_deadline <= now() then raise exception 'REGISTRATION_CLOSED'; end if;
  if exists (select 1 from public.event_registrations where event_id = e.id and user_id = v_uid) then
    raise exception 'ALREADY_REGISTERED';
  end if;
  select case when count(*) < e.capacity then 'registered' else 'waitlisted' end into v_status
  from public.event_registrations where event_id = e.id and status = 'registered';
  insert into public.event_registrations (event_id, user_id, status) values (e.id, v_uid, v_status);
  return v_status;
end;
$$;

-- Allowed after the deadline too, until the event starts, so the place can be used.
create or replace function public.unregister_from_event(p_event uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare e public.events;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into e from public.events where id = p_event for update;
  if not found then raise exception 'EVENT_NOT_FOUND'; end if;
  if e.status = 'cancelled' then raise exception 'EVENT_CANCELLED'; end if;
  if e.starts_at <= now() then raise exception 'EVENT_STARTED'; end if;
  delete from public.event_registrations where event_id = e.id and user_id = auth.uid();
  if not found then raise exception 'NOT_REGISTERED'; end if;
end;
$$;

-- How full each event is and the caller's own place, without revealing names.
create or replace function public.event_counts(p_events uuid[])
returns table (event_id uuid, registered integer, waitlisted integer, my_status text, my_position integer)
language sql
stable
security definer
set search_path = public
as $$
  select e.id,
    (count(r.id) filter (where r.status = 'registered'))::integer,
    (count(r.id) filter (where r.status = 'waitlisted'))::integer,
    max(me.status),
    case when max(me.status) = 'waitlisted'
         then (count(r.id) filter (where r.status = 'waitlisted' and r.id <= me.id))::integer end
  from public.events e
  left join public.event_registrations me on me.event_id = e.id and me.user_id = auth.uid()
  left join public.event_registrations r on r.event_id = e.id
  where e.id = any (p_events)
  group by e.id;
$$;

-- ---------------------------------------------------------------
-- 4. Admin: create, edit, cancel (US17)
-- ---------------------------------------------------------------

-- p_details: title_en, title_ms, description_en, description_ms, sport, capacity, registration_deadline.
create or replace function public.create_event(
  p_facility uuid, p_start timestamptz, p_end timestamptz, p_details jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  f             public.facilities;
  e             public.events;
  v_local_start timestamp := p_start at time zone 'Asia/Kuala_Lumpur';
  v_local_end   timestamp := p_end at time zone 'Asia/Kuala_Lumpur';
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  select * into f from public.facilities where id = p_facility and is_active;
  if not found then raise exception 'FACILITY_NOT_FOUND'; end if;
  if p_start is null or p_end is null or p_end <= p_start then raise exception 'INVALID_RANGE'; end if;
  if p_start <= now() then raise exception 'IN_PAST'; end if;
  if v_local_end::date <> v_local_start::date or not exists (
    select 1 from public.operating_hours h
    where h.facility_id = f.id and h.day_of_week = extract(dow from v_local_start)
      and v_local_start::time >= h.open_time and v_local_end::time <= h.close_time) then
    raise exception 'OUTSIDE_HOURS';
  end if;
  if exists (select 1 from public.closures c
             where public.closure_applies(c, f) and c.period && tstzrange(p_start, p_end)) then
    raise exception 'FACILITY_CLOSED';
  end if;

  begin
    e := jsonb_populate_record(null::public.events, p_details);
    if e.registration_deadline > p_start then raise exception 'DEADLINE_AFTER_START'; end if;
    if not (e.sport = any (f.sports)) then raise exception 'INVALID_INPUT'; end if;
    insert into public.events (title_en, title_ms, description_en, description_ms, sport, facility_id,
                               starts_at, ends_at, capacity, registration_deadline, created_by)
    values (e.title_en, e.title_ms, coalesce(e.description_en, ''), coalesce(e.description_ms, ''), e.sport, f.id,
            p_start, p_end, e.capacity, e.registration_deadline, auth.uid())
    returning * into e;
    insert into public.bookings (facility_id, event_id, slot) values (f.id, e.id, tstzrange(p_start, p_end, '[)'));
  exception
    when exclusion_violation then raise exception 'EVENT_CLASH';
    when check_violation or not_null_violation or invalid_text_representation or invalid_datetime_format
      or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'INVALID_INPUT';
  end;

  perform public.log_admin_action('event.created', f.id, jsonb_build_object(
    'title', jsonb_build_object('en', e.title_en, 'ms', e.title_ms), 'start', p_start, 'end', p_end, 'capacity', e.capacity));
  return e.id;
end;
$$;

-- p_details: only what changes. More places let people in from the waitlist.
create or replace function public.update_event(p_event uuid, p_details jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c_editable constant text[] := array[
    'title_en', 'title_ms', 'description_en', 'description_ms', 'capacity', 'registration_deadline'];
  e         public.events;
  n         public.events;
  v_details jsonb := coalesce(p_details, '{}'::jsonb);
  v_changes jsonb;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  if jsonb_typeof(v_details) <> 'object' then raise exception 'INVALID_INPUT'; end if;
  if exists (select 1 from jsonb_object_keys(v_details) k where k <> all (c_editable)) then
    raise exception 'INVALID_INPUT';
  end if;
  select * into e from public.events where id = p_event for update;
  if not found then raise exception 'EVENT_NOT_FOUND'; end if;
  if e.status = 'cancelled' then raise exception 'EVENT_CANCELLED'; end if;
  if e.starts_at <= now() then raise exception 'EVENT_STARTED'; end if;

  begin
    n := jsonb_populate_record(e, v_details);
    if n.registration_deadline > e.starts_at then raise exception 'DEADLINE_AFTER_START'; end if;
    if n.capacity < (select count(*) from public.event_registrations
                     where event_id = e.id and status = 'registered') then
      raise exception 'CAPACITY_TOO_LOW';
    end if;
    update public.events set
      title_en = n.title_en, title_ms = n.title_ms, description_en = n.description_en, description_ms = n.description_ms,
      capacity = n.capacity, registration_deadline = n.registration_deadline
    where id = e.id
    returning * into n;
  exception
    when check_violation or not_null_violation or invalid_text_representation or invalid_datetime_format
      or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'INVALID_INPUT';
  end;

  select jsonb_object_agg(k, jsonb_build_array(to_jsonb(e) -> k, to_jsonb(n) -> k)) into v_changes
  from unnest(c_editable) k where (to_jsonb(e) -> k) is distinct from (to_jsonb(n) -> k);
  if v_changes is null then return; end if;
  if n.capacity > e.capacity then perform public.promote_waitlist(e.id); end if;
  perform public.log_admin_action('event.updated', e.facility_id, jsonb_build_object(
    'title', jsonb_build_object('en', n.title_en, 'ms', n.title_ms), 'changes', v_changes));
end;
$$;

-- An event ends with its booking. Cancelling the event and closing the facility
-- both cancel that booking, and this trigger does the rest.
create or replace function public.cancel_event_of_booking()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare e public.events;
begin
  update public.events set status = 'cancelled', cancel_reason = new.cancel_reason
   where id = new.event_id returning * into e;
  insert into public.notices (user_id, kind, event_id, read_at)
  select r.user_id, 'event.cancelled', e.id, case when r.user_id = auth.uid() then now() end
  from public.event_registrations r where r.event_id = e.id;
  perform public.log_admin_action('event.cancelled', e.facility_id, jsonb_build_object(
    'title', jsonb_build_object('en', e.title_en, 'ms', e.title_ms), 'start', e.starts_at, 'reason', e.cancel_reason,
    'notified', (select count(*) from public.event_registrations r where r.event_id = e.id)));
  return new;
end;
$$;
revoke execute on function public.cancel_event_of_booking() from public, anon, authenticated;

drop trigger if exists bookings_cancel_event on public.bookings;
create trigger bookings_cancel_event
  after update on public.bookings
  for each row when (new.event_id is not null and old.status = 'confirmed' and new.status = 'cancelled')
  execute function public.cancel_event_of_booking();

create or replace function public.cancel_event(p_event uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare e public.events;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  select * into e from public.events where id = p_event for update;
  if not found then raise exception 'EVENT_NOT_FOUND'; end if;
  if e.status = 'cancelled' then raise exception 'EVENT_CANCELLED'; end if;
  if e.starts_at <= now() then raise exception 'EVENT_STARTED'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  update public.bookings
     set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid(), cancel_reason = trim(p_reason)
   where event_id = e.id and status = 'confirmed';
end;
$$;

revoke execute on function
  public.register_for_event(uuid), public.unregister_from_event(uuid), public.event_counts(uuid[]),
  public.create_event(uuid, timestamptz, timestamptz, jsonb), public.update_event(uuid, jsonb), public.cancel_event(uuid, text)
  from public, anon;
grant execute on function
  public.register_for_event(uuid), public.unregister_from_event(uuid), public.event_counts(uuid[]),
  public.create_event(uuid, timestamptz, timestamptz, jsonb), public.update_event(uuid, jsonb), public.cancel_event(uuid, text)
  to authenticated;

-- ---------------------------------------------------------------
-- 5. Existing functions that now meet event rows in `bookings`
-- ---------------------------------------------------------------

-- As in 002, but an event's slots show as closed for an event, not as booked by someone.
create or replace function public.get_availability(p_facility uuid, p_date date)
returns table (
  slot_start  timestamptz,
  slot_end    timestamptz,
  status      text,       -- available | booked | mine | closed | past
  reason      text,       -- closure reason category when closed
  booking_id  uuid,       -- only for the caller's own booking
  holder_name text        -- only for admins
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  f     public.facilities;
  h     public.operating_hours;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into f from public.facilities where id = p_facility and is_active;
  if not found then raise exception 'FACILITY_NOT_FOUND'; end if;
  select * into h from public.operating_hours
   where facility_id = p_facility and day_of_week = extract(dow from p_date);
  if not found then return; end if;

  return query
  with grid as (
    select gs as s, gs + make_interval(mins => f.slot_minutes) as e
    from generate_series(
      (p_date + h.open_time) at time zone 'Asia/Kuala_Lumpur',
      (p_date + h.close_time) at time zone 'Asia/Kuala_Lumpur' - make_interval(mins => f.slot_minutes),
      make_interval(mins => f.slot_minutes)) gs
  )
  select g.s, g.e,
    case
      when g.s < now() then 'past'
      when c.reason_category is not null or b.event_id is not null then 'closed'
      when b.user_id = v_uid then 'mine'
      when b.id is not null then 'booked'
      else 'available'
    end,
    coalesce(c.reason_category, case when b.event_id is not null then 'event' end),
    case when b.user_id = v_uid then b.id end,
    case when public.is_admin() then p.full_name end
  from grid g
  left join lateral (
    select cl.reason_category from public.closures cl
    where public.closure_applies(cl, f) and cl.period && tstzrange(g.s, g.e)
    order by cl.created_at desc limit 1
  ) c on true
  left join lateral (
    select bk.id, bk.user_id, bk.event_id from public.bookings bk
    where bk.facility_id = f.id and bk.status = 'confirmed' and bk.slot && tstzrange(g.s, g.e)
    order by bk.event_id nulls last limit 1
  ) b on true
  left join public.profiles p on p.id = b.user_id
  order by g.s;
end;
$$;

-- As in 004, but an event's row can only be cancelled with the event itself.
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
  if not found or b.event_id is not null or (b.user_id is distinct from v_uid and not v_admin) then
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
