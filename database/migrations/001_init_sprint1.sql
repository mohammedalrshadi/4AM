-- 4Sport · Sprint 1 schema (FB-21, FB-23)
-- F1 Login & Roles, F2 Facility Directory.
-- Requirements: docs/UTM_Requirements_Research.md (FR1.x, FR2.x, NFR-S/P).
-- Run in the Supabase SQL editor (or `supabase db push`). Safe to run again.

-- ---------------------------------------------------------------
-- UTM email rules (FR1.1, FR1.3)
-- ---------------------------------------------------------------

-- Role for a UTM email address, or NULL when the domain is not allowed.
-- Exact domain match: x@utm.my.evil.com and x@graduate.utm.my.co are rejected.
create or replace function public.utm_role_for_email(p_email text)
returns text
language sql
immutable
as $$
  select case
    when lower(p_email) ~ '^[a-z0-9._%+-]+@graduate\.utm\.my$' then 'student'
    when lower(p_email) ~ '^[a-z0-9._%+-]+@utm\.my$'          then 'staff'
    else null
  end;
$$;

-- ---------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------

create table if not exists public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  full_name           text not null default '',
  email               text not null,
  matric_no           text
                        check (matric_no is null or matric_no ~ '^[A-Z][0-9]{2}[A-Z]{2}[0-9]{4}$'),
  role                text not null default 'student'
                        check (role in ('student', 'staff', 'admin')),
  preferred_language  text not null default 'en' check (preferred_language in ('en', 'ms')),
  privacy_accepted_at timestamptz,
  created_at          timestamptz not null default now()
);

create table if not exists public.facilities (
  id                    uuid primary key default gen_random_uuid(),
  name_en               text not null,
  name_ms               text not null,
  sports                text[] not null
                          check (cardinality(sports) >= 1
                                 and sports <@ array['football', 'badminton', 'tennis', 'futsal', 'basketball', 'volleyball']),
  site                  text not null check (site in ('utmkl_campus', 'kolej_siswa_jaya')),
  location              text not null default '',
  description_en        text not null default '',
  description_ms        text not null default '',
  indoor                boolean not null default false,
  court_count           smallint check (court_count is null or court_count > 0),
  managing_unit         text not null default 'Seksyen Kecemerlangan Sukan UTM Kuala Lumpur',
  contact_email         text,
  contact_phone         text,
  -- Evidence: whether the facility's existence is confirmed by an official
  -- UTM source, and whether hours/rules are confirmed by the sports office.
  source                text not null default '',
  existence_confirmed   boolean not null default false,
  details_confirmed     boolean not null default false,
  -- Booking rules (FR2.4, FR4.3–FR4.5). Defaults are research assumptions,
  -- editable per facility until the sports office confirms the real rules.
  slot_minutes          smallint not null default 60 check (slot_minutes in (30, 60, 90, 120)),
  max_slots_per_booking smallint not null default 2 check (max_slots_per_booking between 1 and 4),
  advance_days          smallint not null default 7 check (advance_days between 0 and 60),
  max_active_bookings   smallint not null default 2 check (max_active_bookings between 1 and 10),
  cancel_cutoff_minutes integer  not null default 120 check (cancel_cutoff_minutes >= 0),
  image_url             text,
  is_active             boolean not null default true,
  created_at            timestamptz not null default now()
);

create index if not exists facilities_sports_idx on public.facilities using gin (sports);

create table if not exists public.operating_hours (
  id          uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities (id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6), -- 0 = Sunday, local time (Asia/Kuala_Lumpur)
  open_time   time not null,
  close_time  time not null,
  constraint operating_hours_valid_range check (close_time > open_time),
  constraint operating_hours_one_per_day unique (facility_id, day_of_week)
);

-- ---------------------------------------------------------------
-- Helpers and triggers
-- ---------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- New Supabase Auth user → profile. Role comes from the email domain, never
-- from sign-up data (FR1.3). Non-UTM domains are refused here as a second
-- layer behind the Before User Created hook below.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role   text := public.utm_role_for_email(new.email);
  v_matric text := nullif(upper(trim(coalesce(new.raw_user_meta_data ->> 'matric_no', ''))), '');
begin
  if v_role is null then
    raise exception 'EMAIL_DOMAIN_NOT_ALLOWED' using errcode = '42501';
  end if;
  if v_matric is not null and v_matric !~ '^[A-Z][0-9]{2}[A-Z]{2}[0-9]{4}$' then
    v_matric := null;
  end if;
  insert into public.profiles (id, email, full_name, matric_no, role, preferred_language, privacy_accepted_at)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when v_role = 'student' then v_matric end,
    v_role,
    case when new.raw_user_meta_data ->> 'preferred_language' = 'ms' then 'ms' else 'en' end,
    case when (new.raw_user_meta_data ->> 'privacy_accepted') = 'true' then now() end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Supabase "Before User Created" auth hook (FR1.1). Deny by default.
-- Enable in Dashboard → Authentication → Hooks → Before User Created →
-- Postgres function public.hook_before_user_created.
create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
as $$
begin
  if public.utm_role_for_email(event -> 'user' ->> 'email') is null then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'Only UTM email addresses (@graduate.utm.my or @utm.my) can register.'));
  end if;
  return '{}'::jsonb;
end;
$$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
  end if;
  revoke execute on function public.hook_before_user_created(jsonb) from public;
end $$;

-- Only an admin may change a role (FR1.3, FR1.4). Statements with no signed-in
-- user (SQL editor, service role) are allowed so the first admin can be set.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role then
      raise exception 'Only an admin can change a role' using errcode = '42501';
    end if;
    if new.email is distinct from old.email then
      raise exception 'Email cannot be changed here' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_role on public.profiles;
drop trigger if exists profiles_guard_update on public.profiles;
create trigger profiles_guard_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------
-- Row-Level Security (NFR-S1)
-- ---------------------------------------------------------------

alter table public.profiles        enable row level security;
alter table public.facilities      enable row level security;
alter table public.operating_hours enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists facilities_select on public.facilities;
create policy facilities_select on public.facilities
  for select to authenticated
  using (is_active or public.is_admin());

drop policy if exists facilities_admin_write on public.facilities;
create policy facilities_admin_write on public.facilities
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists operating_hours_select on public.operating_hours;
create policy operating_hours_select on public.operating_hours
  for select to authenticated
  using (exists (select 1 from public.facilities f
                 where f.id = facility_id and (f.is_active or public.is_admin())));

drop policy if exists operating_hours_admin_write on public.operating_hours;
create policy operating_hours_admin_write on public.operating_hours
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
