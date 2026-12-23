-- 4Sport · Sprint 3: in-app notices (US16)
-- Requires 001–004. Safe to run again.

-- ---------------------------------------------------------------
-- One row per thing a user should know about one of their bookings. The text is
-- not stored: the app builds it from the booking, in the reader's language.
-- ---------------------------------------------------------------

create table if not exists public.notices (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('booking.confirmed', 'booking.cancelled')),
  booking_id  uuid not null references public.bookings (id) on delete cascade,
  read_at     timestamptz,
  constraint notices_once unique (booking_id, kind)
);
create index if not exists notices_user on public.notices (user_id, id desc);

alter table public.notices enable row level security;

drop policy if exists notices_select on public.notices;
create policy notices_select on public.notices
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists notices_mark_read on public.notices;
create policy notices_mark_read on public.notices
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on public.notices from anon, authenticated;
grant select on public.notices to authenticated;
grant update (read_at) on public.notices to authenticated; -- users can only mark their own as read

-- ---------------------------------------------------------------
-- Written by a trigger, in the same transaction as the change, so no booking,
-- cancellation or closure can miss its notice, whichever function made it.
-- What the user did themself is stored as already read: the unread count then
-- shows only what they don't know yet.
-- ---------------------------------------------------------------

create or replace function public.write_booking_notice()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notices (user_id, kind, booking_id, read_at)
  values (new.user_id, 'booking.' || new.status, new.id,
          case when new.user_id = auth.uid() then now() end)
  on conflict on constraint notices_once do nothing;
  return new;
end;
$$;
revoke execute on function public.write_booking_notice() from public, anon, authenticated;

drop trigger if exists bookings_notice_new on public.bookings;
create trigger bookings_notice_new
  after insert on public.bookings
  for each row when (new.user_id is not null)
  execute function public.write_booking_notice();

drop trigger if exists bookings_notice_status on public.bookings;
create trigger bookings_notice_status
  after update on public.bookings
  for each row when (new.user_id is not null and old.status is distinct from new.status)
  execute function public.write_booking_notice();
