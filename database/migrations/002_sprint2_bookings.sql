-- 4Sport · Sprint 2 schema
-- F3 Live availability calendar, F4 Booking & cancellation with conflict check,
-- facility closures (haze / maintenance, Pekeliling Pentadbiran Bil. 54/2026).
-- Requires 001_init_sprint1.sql. Safe to run again.

create extension if not exists btree_gist;

-- ---------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------

create table if not exists public.bookings (
  id            uuid primary key default gen_random_uuid(),
  reference     text generated always as ('4S-' || upper(substr(replace(id::text, '-', ''), 1, 8))) stored,
  facility_id   uuid not null references public.facilities (id),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  slot          tstzrange not null
                  check (not isempty(slot) and lower_inc(slot) and not upper_inc(slot)),
  status        text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  created_at    timestamptz not null default now(),
  cancelled_at  timestamptz,
  cancelled_by  uuid references public.profiles (id),
  cancel_reason text,
  -- FR4.1: no two confirmed bookings may overlap on the same facility.
  -- Half-open [start, end) ranges let 10:00–11:00 and 11:00–12:00 sit back to back (FR4.2).
  constraint bookings_no_overlap exclude using gist (facility_id with =, slot with &&)
    where (status = 'confirmed')
);

create index if not exists bookings_user_idx on public.bookings (user_id, status);

create table if not exists public.closures (
  id              uuid primary key default gen_random_uuid(),
  scope           text not null check (scope in ('facility', 'outdoor', 'all')),
  facility_id     uuid references public.facilities (id),
  period          tstzrange not null check (not isempty(period)),
  reason_category text not null
                    check (reason_category in ('haze', 'maintenance', 'event', 'public_holiday', 'exam_week', 'other')),
  note            text not null default '',
  active          boolean not null default true,
  created_by      uuid references public.profiles (id),
  created_at      timestamptz not null default now(),
  constraint closures_scope_facility check ((scope = 'facility') = (facility_id is not null))
);

-- Change feed for the live calendar (FR3.2). Holds only facility ids, so a
-- client can subscribe through Supabase Realtime without learning who booked.
create table if not exists public.slot_changes (
  id          bigint generated always as identity primary key,
  facility_id uuid not null references public.facilities (id) on delete cascade,
  changed_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Row-Level Security: bookings and closures change only through the
-- functions below; users read their own bookings only.
-- ---------------------------------------------------------------

alter table public.bookings     enable row level security;
alter table public.closures     enable row level security;
alter table public.slot_changes enable row level security;

drop policy if exists bookings_select on public.bookings;
create policy bookings_select on public.bookings
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists closures_select on public.closures;
create policy closures_select on public.closures
  for select to authenticated
  using (true);

drop policy if exists slot_changes_select on public.slot_changes;
create policy slot_changes_select on public.slot_changes
  for select to authenticated
  using (true);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and tablename = 'slot_changes') then
    alter publication supabase_realtime add table public.slot_changes;
  end if;
end $$;

-- ---------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------

-- Facilities a closure applies to.
create or replace function public.closure_applies(c public.closures, f public.facilities)
returns boolean
language sql
immutable
as $$
  select c.active and (
    c.scope = 'all'
    or (c.scope = 'facility' and c.facility_id = f.id)
    or (c.scope = 'outdoor' and not f.indoor)
  );
$$;

create or replace function public.notify_slot_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_table_name = 'bookings' then
    insert into public.slot_changes (facility_id) values (new.facility_id);
  else
    insert into public.slot_changes (facility_id)
    select f.id from public.facilities f where public.closure_applies(new, f) or
      (tg_op = 'UPDATE' and public.closure_applies(old, f));
  end if;
  return new;
end;
$$;

drop trigger if exists bookings_slot_change on public.bookings;
create trigger bookings_slot_change
  after insert or update on public.bookings
  for each row execute function public.notify_slot_change();

drop trigger if exists closures_slot_change on public.closures;
create trigger closures_slot_change
  after insert or update on public.closures
  for each row execute function public.notify_slot_change();

-- ---------------------------------------------------------------
-- F3: availability for one facility and day (Asia/Kuala_Lumpur).
-- Never reveals who holds a slot, except to admins (FR3.5).
-- ---------------------------------------------------------------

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
      when c.reason_category is not null then 'closed'
      when b.user_id = v_uid then 'mine'
      when b.id is not null then 'booked'
      else 'available'
    end,
    c.reason_category,
    case when b.user_id = v_uid then b.id end,
    case when public.is_admin() then p.full_name end
  from grid g
  left join lateral (
    select cl.reason_category from public.closures cl
    where public.closure_applies(cl, f) and cl.period && tstzrange(g.s, g.e)
    order by cl.created_at desc limit 1
  ) c on true
  left join lateral (
    select bk.id, bk.user_id from public.bookings bk
    where bk.facility_id = f.id and bk.status = 'confirmed' and bk.slot && tstzrange(g.s, g.e)
    limit 1
  ) b on true
  left join public.profiles p on p.id = b.user_id
  order by g.s;
end;
$$;

-- ---------------------------------------------------------------
-- F4: create a booking. All rules are checked here, inside one transaction,
-- and the exclusion constraint makes double-booking impossible even under
-- concurrent requests (FR4.1–FR4.4, FR4.8).
-- ---------------------------------------------------------------

create or replace function public.create_booking(p_facility uuid, p_start timestamptz, p_slots integer default 1)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid         uuid := auth.uid();
  f             public.facilities;
  h             public.operating_hours;
  v_end         timestamptz;
  v_local_start timestamp;
  v_local_end   timestamp;
  v_minutes     integer;
  v_today       date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  v_active      integer;
  b             public.bookings;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;

  select * into f from public.facilities where id = p_facility and is_active;
  if not found then raise exception 'FACILITY_NOT_FOUND'; end if;

  if p_slots is null or p_slots < 1 or p_slots > f.max_slots_per_booking then
    raise exception 'TOO_LONG';
  end if;
  if p_start <= now() then raise exception 'IN_PAST'; end if;

  v_end         := p_start + make_interval(mins => f.slot_minutes * p_slots);
  v_local_start := p_start at time zone 'Asia/Kuala_Lumpur';
  v_local_end   := v_end at time zone 'Asia/Kuala_Lumpur';

  if v_local_start::date > v_today + f.advance_days then raise exception 'BEYOND_WINDOW'; end if;

  select * into h from public.operating_hours
   where facility_id = f.id and day_of_week = extract(dow from v_local_start::date);
  if not found
     or v_local_start::time < h.open_time
     or v_local_end::date <> v_local_start::date
     or v_local_end::time > h.close_time then
    raise exception 'OUTSIDE_HOURS';
  end if;

  v_minutes := extract(epoch from (v_local_start::time - h.open_time))::integer / 60;
  if extract(second from v_local_start) <> 0 or v_minutes % f.slot_minutes <> 0 then
    raise exception 'NOT_ALIGNED';
  end if;

  if exists (select 1 from public.closures c
             where public.closure_applies(c, f) and c.period && tstzrange(p_start, v_end)) then
    raise exception 'FACILITY_CLOSED';
  end if;

  -- One booking request per user at a time, so the cap can't be raced.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 4));
  select count(*) into v_active from public.bookings
   where user_id = v_uid and facility_id = f.id and status = 'confirmed' and upper(slot) > now();
  if v_active >= f.max_active_bookings then raise exception 'LIMIT_REACHED'; end if;

  begin
    insert into public.bookings (facility_id, user_id, slot)
    values (f.id, v_uid, tstzrange(p_start, v_end, '[)'))
    returning * into b;
  exception when exclusion_violation then
    raise exception 'SLOT_TAKEN';
  end;
  return b;
end;
$$;

-- ---------------------------------------------------------------
-- F4: cancel. Users cancel their own bookings up to the cutoff (FR4.5);
-- admins cancel any booking with a reason (FR4.6). Records are kept.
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
  if not found or (b.user_id <> v_uid and not v_admin) then
    raise exception 'BOOKING_NOT_FOUND';
  end if;
  if b.status = 'cancelled' then raise exception 'ALREADY_CANCELLED'; end if;
  if lower(b.slot) <= now() then raise exception 'BOOKING_PAST'; end if;

  if b.user_id <> v_uid then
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

-- ---------------------------------------------------------------
-- Closures (admin): haze, maintenance, events… Closing cancels the
-- confirmed bookings it covers, with the reason recorded (FR5.3 sends the
-- notifications in Sprint 3).
-- ---------------------------------------------------------------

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
  return c;
end;
$$;

-- Callable by signed-in users only.
revoke execute on function public.get_availability(uuid, date)                                   from public;
revoke execute on function public.create_booking(uuid, timestamptz, integer)                     from public;
revoke execute on function public.cancel_booking(uuid, text)                                     from public;
revoke execute on function public.create_closure(text, uuid, timestamptz, timestamptz, text, text) from public;
revoke execute on function public.lift_closure(uuid)                                             from public;
grant execute on function public.get_availability(uuid, date)                                   to authenticated;
grant execute on function public.create_booking(uuid, timestamptz, integer)                     to authenticated;
grant execute on function public.cancel_booking(uuid, text)                                     to authenticated;
grant execute on function public.create_closure(text, uuid, timestamptz, timestamptz, text, text) to authenticated;
grant execute on function public.lift_closure(uuid)                                             to authenticated;
