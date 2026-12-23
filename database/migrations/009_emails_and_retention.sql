-- 4Sport · Sprint 3: emails, the 2-hour reminder (US16) and the one-year limit
-- on booking history (NFR-P3). Requires 001–008. Safe to run again.
--
-- A scheduled job (backend/src/email-job) calls the functions below. They are for
-- `service_role` only: neither visitors nor signed-in users can call them.

-- ---------------------------------------------------------------
-- 1. Every notice is also an email. `emailed_at` is empty until it was sent.
-- Notices from before this migration count as sent, so nobody gets old news.
-- ---------------------------------------------------------------

do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'notices' and column_name = 'emailed_at') then
    alter table public.notices
      add column emailed_at     timestamptz,
      add column email_tried_at timestamptz,
      add column email_tries    integer not null default 0;
    update public.notices set emailed_at = created_at;
  end if;
end $$;
create index if not exists notices_to_email on public.notices (id) where emailed_at is null;

alter table public.notices drop constraint if exists notices_kind_check;
alter table public.notices add constraint notices_kind_check check (kind in
  ('booking.confirmed', 'booking.cancelled', 'booking.reminder',
   'event.registered', 'event.waitlisted', 'event.promoted', 'event.cancelled', 'event.reminder'));
create unique index if not exists notices_one_event_reminder on public.notices (user_id, event_id) where kind = 'event.reminder';

-- Both jobs below look for bookings by their start time.
create index if not exists bookings_start on public.bookings (lower(slot));

-- ---------------------------------------------------------------
-- 2. Reminders, two hours before the start. Whoever booked (or got an event
-- place) less than two hours before was told only just now and gets none.
-- ---------------------------------------------------------------

create or replace function public.add_reminders()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notices (user_id, kind, booking_id)
  select b.user_id, 'booking.reminder', b.id
  from public.bookings b
  where b.status = 'confirmed' and b.user_id is not null
    and lower(b.slot) > now() and lower(b.slot) <= now() + interval '2 hours'
    and b.created_at < lower(b.slot) - interval '2 hours'
  on conflict on constraint notices_once do nothing;

  insert into public.notices (user_id, kind, event_id)
  select r.user_id, 'event.reminder', e.id
  from public.events e
  join public.event_registrations r on r.event_id = e.id and r.status = 'registered'
  where e.status = 'published'
    and e.starts_at > now() and e.starts_at <= now() + interval '2 hours'
    and not exists (
      select 1 from public.notices n
      where n.user_id = r.user_id and n.event_id = e.id and n.kind in ('event.registered', 'event.promoted')
        and n.created_at >= e.starts_at - interval '2 hours')
  on conflict (user_id, event_id) where kind = 'event.reminder' do nothing;
end;
$$;

-- ---------------------------------------------------------------
-- 3. The next emails to send. Two runs at the same time never get the same one.
-- An email that fails is tried again after 10 minutes, then 20, 40 and so on,
-- for one day. News that is out of date by then is not sent, such as a
-- confirmation of a booking that has been cancelled since.
-- ---------------------------------------------------------------

create or replace function public.claim_emails(p_limit integer default 20)
returns jsonb
language sql
security definer
set search_path = public
as $$
  with due as (
    select n.id
    from public.notices n
    left join public.bookings b on b.id = n.booking_id
    left join public.events e on e.id = n.event_id
    left join public.event_registrations r on r.event_id = n.event_id and r.user_id = n.user_id
    where n.emailed_at is null
      and n.created_at > now() - interval '1 day'
      and (n.email_tried_at is null or n.email_tried_at <= now() - interval '10 minutes' * power(2, n.email_tries - 1))
      and case
        when n.kind in ('booking.confirmed', 'booking.reminder') then b.status = 'confirmed' and lower(b.slot) > now()
        when n.kind = 'event.waitlisted' then r.status = 'waitlisted' and e.status = 'published' and e.starts_at > now()
        when n.kind in ('event.registered', 'event.promoted', 'event.reminder')
          then r.status = 'registered' and e.status = 'published' and e.starts_at > now()
        else true -- a cancellation always matters
      end
    order by n.id
    limit p_limit
    for update of n skip locked
  ),
  claimed as (
    update public.notices n set email_tried_at = now(), email_tries = n.email_tries + 1
    from due where n.id = due.id
    returning n.*
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'kind', c.kind, 'email', p.email, 'name', p.full_name, 'language', p.preferred_language,
    'facility_en', f.name_en, 'facility_ms', f.name_ms,
    'start', coalesce(lower(b.slot), e.starts_at), 'end', coalesce(upper(b.slot), e.ends_at),
    'reference', b.reference, 'event_id', e.id, 'title_en', e.title_en, 'title_ms', e.title_ms,
    -- Only what the sports office wrote, not the user's own note.
    'reason', case when c.kind = 'event.cancelled' then e.cancel_reason
                   when c.kind = 'booking.cancelled' and b.cancelled_by is distinct from c.user_id then b.cancel_reason end
  ) order by c.id), '[]')
  from claimed c
  join public.profiles p on p.id = c.user_id
  left join public.bookings b on b.id = c.booking_id
  left join public.events e on e.id = c.event_id
  join public.facilities f on f.id = coalesce(b.facility_id, e.facility_id);
$$;

create or replace function public.email_sent(p_notice bigint)
returns void
language sql
security definer
set search_path = public
as $$
  update public.notices set emailed_at = now() where id = p_notice;
$$;

-- ---------------------------------------------------------------
-- 4. The privacy notice promises that booking history older than one year is
-- anonymised. The booking stays, so usage figures remain correct, but nothing
-- links it to a person: no user, no note they wrote, no notice about it.
-- ---------------------------------------------------------------

create or replace function public.anonymise_old_bookings()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare v_count integer;
begin
  with old as (
    update public.bookings
       set cancel_reason = case when cancelled_by is distinct from user_id then cancel_reason end,
           user_id = null, cancelled_by = null
     where user_id is not null and lower(slot) < now() - interval '1 year' and upper(slot) < now() - interval '1 year'
     returning id
  ),
  gone as (delete from public.notices where booking_id in (select id from old))
  select count(*) into v_count from old;
  return v_count;
end;
$$;

-- Live updates are about free and taken slots, so removing a name sends none.
drop trigger if exists bookings_slot_change on public.bookings;
create trigger bookings_slot_change
  after insert or update of status, slot on public.bookings
  for each row execute function public.notify_slot_change();

revoke execute on function public.add_reminders(), public.claim_emails(integer), public.email_sent(bigint),
  public.anonymise_old_bookings() from public, anon, authenticated;
grant execute on function public.add_reminders(), public.claim_emails(integer), public.email_sent(bigint),
  public.anonymise_old_bookings() to service_role;
