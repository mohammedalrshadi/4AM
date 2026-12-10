-- 4Sport · Sprint 1 schema (FB-21, FB-23)
-- Tables: profiles, facilities, operating_hours
-- Run once in the Supabase SQL editor (or with `supabase db push`).

-- ---------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------

create table if not exists public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  full_name          text not null default '',
  email              text not null,
  matric_or_staff_no text,
  role               text not null default 'student'
                       check (role in ('student', 'staff', 'admin')),
  created_at         timestamptz not null default now()
);

create table if not exists public.facilities (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  sport       text not null
                check (sport in ('football', 'badminton', 'tennis', 'futsal', 'basketball', 'volleyball')),
  location    text not null default '',
  description text not null default '',
  image_url   text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create index if not exists facilities_active_sport_idx
  on public.facilities (sport) where is_active;

create table if not exists public.operating_hours (
  id          uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities (id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6), -- 0 = Sunday
  open_time   time not null,
  close_time  time not null,
  constraint operating_hours_valid_range check (close_time > open_time),
  constraint operating_hours_one_per_day unique (facility_id, day_of_week)
);

-- ---------------------------------------------------------------
-- Helpers and triggers
-- ---------------------------------------------------------------

-- True when the signed-in user is an admin.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- Every new Supabase Auth user gets a profile with role 'student' (AC04).
-- The role is never taken from sign-up metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, matric_or_staff_no)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'matric_or_staff_no'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only an admin may change a role. Statements run without a signed-in
-- user (SQL editor, service role) are allowed, so the first admin can be
-- promoted from the dashboard.
create or replace function public.guard_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null
     and not public.is_admin() then
    raise exception 'Only an admin can change a role' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_role on public.profiles;
create trigger profiles_guard_role
  before update on public.profiles
  for each row execute function public.guard_role_change();

-- ---------------------------------------------------------------
-- Row-Level Security
-- ---------------------------------------------------------------

alter table public.profiles        enable row level security;
alter table public.facilities      enable row level security;
alter table public.operating_hours enable row level security;

-- profiles: read your own row; admins read all.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- profiles: update your own row (role changes are blocked by the trigger).
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- profiles: admins update any row.
drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- facilities: signed-in users read active facilities; admins read all.
drop policy if exists facilities_select on public.facilities;
create policy facilities_select on public.facilities
  for select to authenticated
  using (is_active or public.is_admin());

-- facilities: only admins insert, update, delete.
drop policy if exists facilities_admin_write on public.facilities;
create policy facilities_admin_write on public.facilities
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- operating_hours: readable when the facility is readable.
drop policy if exists operating_hours_select on public.operating_hours;
create policy operating_hours_select on public.operating_hours
  for select to authenticated
  using (
    exists (
      select 1 from public.facilities f
      where f.id = facility_id and (f.is_active or public.is_admin())
    )
  );

-- operating_hours: only admins write.
drop policy if exists operating_hours_admin_write on public.operating_hours;
create policy operating_hours_admin_write on public.operating_hours
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
