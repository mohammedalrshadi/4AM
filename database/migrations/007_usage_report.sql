-- 4Sport · Sprint 3: usage report for the admin dashboard (US19)
-- Requires 001–006. Safe to run again.

-- ---------------------------------------------------------------
-- How much of each facility's opening time was used, hour by hour, and what
-- happened to its bookings, for the days p_from to p_to (Kuala Lumpur dates).
-- Totals only: the report never says who booked.
--
-- * Used time is confirmed bookings and events.
-- * Open time is today's opening hours on each day, minus closures. Time that
--   was used counts as open even if the hours have been changed since, so a
--   facility can't be more than 100% in use. A closure that was lifted counts
--   as open time, because its row no longer says how long it lasted.
-- * Bookings are counted on the day they are for, not the day they were made.
-- * Hidden facilities appear only if something was booked there in the period.
-- ---------------------------------------------------------------

create or replace function public.usage_report(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_period tstzrange;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 365 then
    raise exception 'INVALID_RANGE';
  end if;
  v_period := tstzrange(p_from::timestamp at time zone 'Asia/Kuala_Lumpur',
                        (p_to + 1)::timestamp at time zone 'Asia/Kuala_Lumpur');

  return (
    with period_bookings as materialized (
      select b.*, (lower(b.slot) at time zone 'Asia/Kuala_Lumpur')::date as day
      from public.bookings b
      where lower(b.slot) <@ v_period
    ),
    used_days as (
      select facility_id, day, range_agg(slot) as used
      from period_bookings where status = 'confirmed'
      group by facility_id, day
    ),
    open_days as (
      select f.id as facility_id, d.day,
        coalesce(u.used, '{}') as used,
        coalesce(tstzmultirange(tstzrange((d.day + h.open_time) at time zone 'Asia/Kuala_Lumpur',
                                          (d.day + h.close_time) at time zone 'Asia/Kuala_Lumpur')), '{}')
          - coalesce(c.closed, '{}') + coalesce(u.used, '{}') as open
      from public.facilities f
      cross join (select g::date as day from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') g) d
      left join public.operating_hours h on h.facility_id = f.id and h.day_of_week = extract(dow from d.day)
      left join used_days u on u.facility_id = f.id and u.day = d.day
      left join lateral (
        select range_agg(cl.period) as closed from public.closures cl
        where public.closure_applies(cl, f)
          and cl.period && tstzrange(d.day::timestamp at time zone 'Asia/Kuala_Lumpur',
                                     (d.day + 1)::timestamp at time zone 'Asia/Kuala_Lumpur')
      ) c on true
    ),
    by_hour as (
      select o.facility_id, x.hour,
        sum((select coalesce(sum(extract(epoch from upper(r) - lower(r))), 0) from unnest(o.open * x.bucket) r)) / 60 as open_minutes,
        sum((select coalesce(sum(extract(epoch from upper(r) - lower(r))), 0) from unnest(o.used * x.bucket) r)) / 60 as used_minutes
      from open_days o
      cross join lateral (
        select hour, tstzmultirange(tstzrange((o.day + make_interval(hours => hour)) at time zone 'Asia/Kuala_Lumpur',
                                              (o.day + make_interval(hours => hour + 1)) at time zone 'Asia/Kuala_Lumpur')) as bucket
        from generate_series(0, 23) hour
      ) x
      where o.open && x.bucket
      group by o.facility_id, x.hour
    ),
    counts as (
      select facility_id,
        count(*) filter (where event_id is not null and status = 'confirmed') as events,
        count(*) filter (where event_id is null) as bookings,
        count(*) filter (where cancelled_for = 'user') as cancelled_by_user,
        count(*) filter (where cancelled_for = 'office') as cancelled_by_office,
        count(*) filter (where cancelled_for = 'closure') as cancelled_by_closure
      from (
        -- The office always gives a reason, and closures write their own (002).
        select b.*, case
          when b.event_id is not null or b.status <> 'cancelled' then null
          when b.cancelled_by = b.user_id or b.cancel_reason is null or b.cancel_reason = 'Account deleted' then 'user'
          when b.cancel_reason like 'Closure: %' then 'closure'
          else 'office'
        end as cancelled_for
        from period_bookings b
      ) k
      group by facility_id
    )
    select coalesce(jsonb_agg(jsonb_build_object(
        'facility_id', f.id, 'name_en', f.name_en, 'name_ms', f.name_ms,
        'hours', coalesce((select jsonb_agg(jsonb_build_object(
                    'hour', hour, 'open_minutes', round(open_minutes), 'used_minutes', round(used_minutes)) order by hour)
                  from by_hour where facility_id = f.id), '[]'),
        'events', coalesce(n.events, 0),
        'bookings', coalesce(n.bookings, 0),
        'cancelled_by_user', coalesce(n.cancelled_by_user, 0),
        'cancelled_by_office', coalesce(n.cancelled_by_office, 0),
        'cancelled_by_closure', coalesce(n.cancelled_by_closure, 0)
      ) order by f.id), '[]')
    from public.facilities f
    left join counts n on n.facility_id = f.id
    where f.is_active or n.facility_id is not null
  );
end;
$$;

revoke execute on function public.usage_report(date, date) from public, anon, authenticated;
grant execute on function public.usage_report(date, date) to authenticated; -- admins only, checked inside
