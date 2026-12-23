-- 4Sport database tests. Run with run_tests.sh on a scratch PostgreSQL 15+.
\set ON_ERROR_STOP 1

create or replace function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', label; end if;
  raise notice 'ok - %', label;
end $$;

-- Expect a statement to fail with a given message.
create or replace function pg_temp.fails(stmt text, expected text, label text) returns void language plpgsql as $$
declare msg text;
begin
  begin
    execute stmt;
  exception when others then
    msg := sqlerrm;
  end;
  if msg is null then raise exception 'FAIL: % (no error)', label; end if;
  if position(expected in msg) = 0 then raise exception 'FAIL: % (got "%")', label, msg; end if;
  raise notice 'ok - %', label;
end $$;

create or replace function pg_temp.as_user(p uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(p::text, ''), false);
$$;

-- ---------- F1: sign-up rules ----------
insert into auth.users values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'siti@graduate.utm.my', '{"full_name":"Siti","role":"admin","matric_no":"a24mj3026","privacy_accepted":"true"}'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'Lee.KL@UTM.MY',        '{"full_name":"Lee"}'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'admin@utm.my',         '{"full_name":"Admin"}'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'ali@graduate.utm.my',  '{"full_name":"Ali","matric_no":"24MJ3026"}');

select pg_temp.ok((select role from profiles where email = 'siti@graduate.utm.my') = 'student', 'FR1.3 student role from @graduate.utm.my, metadata role ignored');
select pg_temp.ok((select role from profiles where email = 'lee.kl@utm.my') = 'staff', 'FR1.3 staff role from @utm.my');
select pg_temp.ok((select matric_no from profiles where email = 'siti@graduate.utm.my') = 'A24MJ3026', 'FR1.5 valid matric stored (upper-cased)');
select pg_temp.ok((select matric_no from profiles where email = 'ali@graduate.utm.my') is null, 'FR1.5 invalid matric dropped');
select pg_temp.ok((select privacy_accepted_at from profiles where email = 'siti@graduate.utm.my') is not null, 'NFR-P2 privacy acceptance recorded');
select pg_temp.fails($$insert into auth.users values (gen_random_uuid(), 'x@gmail.com', '{}')$$, 'EMAIL_DOMAIN_NOT_ALLOWED', 'FR1.1 gmail refused');
select pg_temp.fails($$insert into auth.users values (gen_random_uuid(), 'x@utm.my.evil.com', '{}')$$, 'EMAIL_DOMAIN_NOT_ALLOWED', 'FR1.1 utm.my.evil.com refused');
select pg_temp.fails($$insert into auth.users values (gen_random_uuid(), 'x@graduate.utm.my.co', '{}')$$, 'EMAIL_DOMAIN_NOT_ALLOWED', 'FR1.1 graduate.utm.my.co refused');
select pg_temp.ok(public.hook_before_user_created('{"user":{"email":"x@gmail.com"}}') ? 'error', 'FR1.1 auth hook denies gmail');
select pg_temp.ok(public.hook_before_user_created('{"user":{"email":"x@graduate.utm.my"}}') = '{}'::jsonb, 'FR1.1 auth hook allows graduate.utm.my');

update profiles set role = 'admin' where email = 'admin@utm.my';  -- SQL-editor promotion (no signed-in user)

-- ---------- F2: directory and RLS ----------
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from facilities) = 8, 'F2 student sees all 8 active facilities');
select pg_temp.ok((select count(*) from facilities where sports @> array['basketball']) = 2, 'F2 shared court appears under basketball');
select pg_temp.ok((select count(*) from profiles) = 1, 'NFR-S1 student sees only own profile');
select pg_temp.fails($$update profiles set role = 'admin' where id = auth.uid()$$, 'Only an admin', 'FR1.3 student cannot self-promote');
select pg_temp.fails($$update facilities set name_en = 'hacked'$$, 'permission denied', 'NFR-S1 facilities cannot be edited directly');
reset role;

-- ---------- F3/F4: booking ----------
-- Tomorrow 10:00 Kuala Lumpur time, always inside opening hours.
create temp table t as
select ((now() at time zone 'Asia/Kuala_Lumpur')::date + 1 + time '10:00') at time zone 'Asia/Kuala_Lumpur' as t10;
grant select on t to authenticated;

set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select reference from create_booking('22222222-0000-4000-8000-000000000002', (select t10 from t), 1)) like '4S-%', 'FR4.7 booking created with a reference');
select pg_temp.ok((select count(*) from create_booking('22222222-0000-4000-8000-000000000002', (select t10 from t) + interval '1 hour', 1)) = 1, 'FR4.2 back-to-back booking accepted');
select pg_temp.fails($$select create_booking('22222222-0000-4000-8000-000000000002', (select t10 from t) + interval '2 hours', 1)$$, 'LIMIT_REACHED', 'FR4.4 cap of 2 active bookings per facility');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000002');
select pg_temp.fails($$select create_booking('22222222-0000-4000-8000-000000000002', (select t10 from t), 1)$$, 'SLOT_TAKEN', 'FR4.1 overlapping booking refused');
select pg_temp.fails($$select create_booking('22222222-0000-4000-8000-000000000002', (select t10 from t) - interval '30 minutes', 1)$$, 'NOT_ALIGNED', 'FR4.3 off-grid start refused');
select pg_temp.fails($$select create_booking('22222222-0000-4000-8000-000000000002', now() - interval '1 hour', 1)$$, 'IN_PAST', 'FR4.3 past start refused');
select pg_temp.fails($$select create_booking('22222222-0000-4000-8000-000000000002', (select t10 from t) - interval '4 hours', 1)$$, 'OUTSIDE_HOURS', 'FR4.3 06:00 outside opening hours');
select pg_temp.fails($$select create_booking('22222222-0000-4000-8000-000000000002', (select t10 from t) + interval '9 days', 1)$$, 'BEYOND_WINDOW', 'FR4.3 beyond 7-day window');
select pg_temp.fails($$select create_booking('22222222-0000-4000-8000-000000000002', (select t10 from t) + interval '3 hours', 3)$$, 'TOO_LONG', 'FR4.3 longer than 2 slots');
select pg_temp.fails($$select create_booking('22222222-0000-4000-8000-000000000003', (select t10 from t) + interval '11 hours', 2)$$, 'OUTSIDE_HOURS', 'FR4.3 booking running past closing time');
select pg_temp.fails($$insert into bookings (facility_id, user_id, slot) values ('22222222-0000-4000-8000-000000000001', auth.uid(), tstzrange(now() + interval '1 day', now() + interval '25 hours'))$$, 'permission denied', 'NFR-S1 bookings cannot be inserted directly');

-- availability: holder hidden from non-admins
select pg_temp.ok((select status from get_availability('22222222-0000-4000-8000-000000000002', (select (t10 at time zone 'Asia/Kuala_Lumpur')::date from t)) where slot_start = (select t10 from t)) = 'booked', 'FR3.1 slot shows booked for another user');
select pg_temp.ok((select holder_name from get_availability('22222222-0000-4000-8000-000000000002', (select (t10 at time zone 'Asia/Kuala_Lumpur')::date from t)) where slot_start = (select t10 from t)) is null, 'FR3.5 holder hidden from non-admin');
select pg_temp.ok((select count(*) from bookings) = 0, 'NFR-S1 other users'' bookings invisible');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select status from get_availability('22222222-0000-4000-8000-000000000002', (select (t10 at time zone 'Asia/Kuala_Lumpur')::date from t)) where slot_start = (select t10 from t)) = 'mine', 'FR3.1 own booking shows as mine');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000003');
select pg_temp.ok((select holder_name from get_availability('22222222-0000-4000-8000-000000000002', (select (t10 at time zone 'Asia/Kuala_Lumpur')::date from t)) where slot_start = (select t10 from t)) = 'Siti', 'FR3.5 admin sees holder');

-- cancellation
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000002');
select pg_temp.fails($$select cancel_booking((select id from bookings limit 1))$$, 'BOOKING_NOT_FOUND', 'FR4.5 cannot cancel someone else''s booking');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select status from cancel_booking((select id from bookings where slot @> (select t10 from t)))) = 'cancelled', 'FR4.5 owner cancels before cutoff');
select pg_temp.ok((select count(*) from bookings where status = 'cancelled') = 1, 'FR4.5 cancelled record kept');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) from create_booking('22222222-0000-4000-8000-000000000002', (select t10 from t), 1)) = 1, 'FR4.5 cancelled slot is free again');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000003');
select pg_temp.fails($$select cancel_booking((select id from bookings where status = 'confirmed' and user_id = 'aaaaaaaa-0000-4000-8000-000000000002'))$$, 'REASON_REQUIRED', 'FR4.6 admin cancel needs a reason');
select pg_temp.ok((select cancel_reason from cancel_booking((select id from bookings where status = 'confirmed' and user_id = 'aaaaaaaa-0000-4000-8000-000000000002'), 'Court repair')) = 'Court repair', 'FR4.6 admin cancels with reason');

-- closures (haze)
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000002');
select pg_temp.fails($$select * from create_closure('outdoor', null, now(), now() + interval '1 day', 'haze', 'API above 100')$$, 'NOT_ADMIN', 'F7 only admins create closures');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000003');
select pg_temp.ok((select cancelled_count from create_closure('outdoor', null, (select t10 from t) - interval '2 hours', (select t10 from t) + interval '6 hours', 'haze', 'API above 100')) = 1, 'Haze closure cancels affected outdoor bookings');
select pg_temp.ok((select status from get_availability('22222222-0000-4000-8000-000000000001', (select (t10 at time zone 'Asia/Kuala_Lumpur')::date from t)) where slot_start = (select t10 from t)) = 'closed', 'FR3.1 outdoor slot shows closed');
select pg_temp.ok((select status from get_availability('22222222-0000-4000-8000-000000000008', (select (t10 at time zone 'Asia/Kuala_Lumpur')::date from t)) where slot_start = (select t10 from t)) = 'available', 'Indoor court stays open during haze closure');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000002');
select pg_temp.fails($$select create_booking('22222222-0000-4000-8000-000000000001', (select t10 from t), 1)$$, 'FACILITY_CLOSED', 'FR4.8 booking a closed facility refused');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000003');
select pg_temp.ok((select active from lift_closure((select id from closures limit 1))) = false, 'Admin lifts closure');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) from create_booking('22222222-0000-4000-8000-000000000001', (select t10 from t), 1)) = 1, 'Booking works again after closure lifted');
select pg_temp.ok((select count(*) from slot_changes) > 0, 'FR3.2 change feed written for realtime');
reset role;
select pg_temp.ok((select count(*) from bookings where status = 'confirmed' and facility_id = '22222222-0000-4000-8000-000000000002') = 0, 'Final state: the haze closure left no confirmed futsal bookings');

-- ---------- Sprint 3: permissions (003) ----------
select pg_temp.ok((select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
  and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
  and has_function_privilege('anon', p.oid, 'execute')) = 0, 'NFR-S1 visitors cannot call any database function');
select pg_temp.ok((select count(*) from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm', 'p')
  and has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate')) = 0, 'NFR-S1 visitors cannot touch any table');
select pg_temp.ok((select string_agg(p.proname, ' ' order by p.proname) from pg_proc p where p.pronamespace = 'public'::regnamespace
  and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
  and has_function_privilege('authenticated', p.oid, 'execute'))
  = 'cancel_booking cancel_event create_booking create_closure create_event delete_my_account event_counts get_availability is_admin lift_closure my_data register_for_event unregister_from_event update_event update_facility usage_report', 'NFR-S1 signed-in users can call only the app''s own functions');
select pg_temp.ok(not has_table_privilege('authenticated', 'bookings', 'insert, update, delete, truncate')
  and not has_table_privilege('authenticated', 'closures', 'insert, update, delete, truncate')
  and not has_table_privilege('authenticated', 'facilities', 'insert, update, delete, truncate')
  and not has_table_privilege('authenticated', 'operating_hours', 'insert, update, delete, truncate')
  and not has_table_privilege('authenticated', 'audit_log', 'insert, update, delete, truncate')
  and not has_table_privilege('authenticated', 'notices', 'insert, update, delete, truncate')
  and not has_table_privilege('authenticated', 'events', 'insert, update, delete, truncate')
  and not has_table_privilege('authenticated', 'event_registrations', 'insert, update, delete, truncate')
  and not has_table_privilege('authenticated', 'profiles', 'insert, delete, truncate'), 'NFR-S1 bookings, closures, facilities, accounts and the log change only through functions');
set role supabase_auth_admin;
select pg_temp.ok(public.hook_before_user_created('{"user":{"email":"x@gmail.com"}}') ? 'error'
  and public.hook_before_user_created('{"user":{"email":"x@utm.my"}}') = '{}'::jsonb, 'FR1.1 Supabase Auth can still run the sign-up hook');
reset role;

-- ---------- Sprint 3: bookings without a user ----------
insert into bookings (id, facility_id, user_id, slot) values
  ('cccccccc-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000004', null,
   tstzrange((select t10 from t), (select t10 from t) + interval '1 hour'));
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.fails($$select cancel_booking('cccccccc-0000-4000-8000-000000000001')$$, 'BOOKING_NOT_FOUND', 'A user cannot cancel a booking that has no user');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000003');
select pg_temp.fails($$select cancel_booking('cccccccc-0000-4000-8000-000000000001')$$, 'REASON_REQUIRED', 'An admin still needs a reason to cancel it');
reset role;

-- ---------- Sprint 3: facility settings (US20) ----------
-- Siti books the KSJ basketball court tomorrow 10:00, then the admin changes its settings.
create function pg_temp.week(o text, c text) returns jsonb language sql as
  $$ select jsonb_agg(jsonb_build_object('day', d, 'open', o, 'close', c)) from generate_series(0, 6) d $$;
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select count(*) from create_booking('22222222-0000-4000-8000-000000000005', (select t10 from t), 1);
select pg_temp.fails($$select update_facility('22222222-0000-4000-8000-000000000005', '{"slot_minutes": 90}')$$, 'NOT_ADMIN', 'US20 only admins change settings');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000003');
select pg_temp.ok(update_facility('22222222-0000-4000-8000-000000000005', '{"slot_minutes": 90, "court_count": 2, "details_confirmed": true}') = 0, 'US20 an admin changes settings');
select pg_temp.ok((select slot_minutes = 90 and court_count = 2 and details_confirmed and max_slots_per_booking = 2 from facilities where id = '22222222-0000-4000-8000-000000000005'), 'US20 only the settings sent are changed');
select pg_temp.ok(update_facility('22222222-0000-4000-8000-000000000005', '{}', pg_temp.week('12:00', '21:00')) = 1, 'US20 the admin is told how many bookings fall outside the new hours');
select pg_temp.ok((select count(*) from bookings where facility_id = '22222222-0000-4000-8000-000000000005' and status = 'confirmed') = 1, 'US20 existing bookings are kept');
select pg_temp.ok((select min(slot_start) = (select t10 from t) + interval '2 hours' and count(*) = 6 from get_availability('22222222-0000-4000-8000-000000000005', (select (t10 at time zone 'Asia/Kuala_Lumpur')::date from t))), 'US20 the calendar follows the new hours and slot length');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000002');
select pg_temp.fails($$select create_booking('22222222-0000-4000-8000-000000000005', (select t10 from t) + interval '30 minutes', 1)$$, 'OUTSIDE_HOURS', 'US20 new bookings follow the new hours');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000003');
select pg_temp.fails(format('select update_facility(%L, %L, %L)', '22222222-0000-4000-8000-000000000005', s, h), 'INVALID_INPUT', 'US20 refused: ' || why)
from (values ('{"slot_minutes": 45}', null, 'slot length not offered'), ('{"slot_minutes": "x"}', null, 'text for a number'),
  ('{"name_en": " "}', null, 'blank name'), ('{"name_en": null}', null, 'missing name'), ('{"id": "x"}', null, 'a column that is not a setting'),
  ('[]', null, 'not an object'), ('{}', '[{"day": 1, "open": "22:00", "close": "08:00"}]', 'closing before opening'),
  ('{}', '[{"day": 1, "open": "08:00", "close": "10:00"}, {"day": 1, "open": "12:00", "close": "14:00"}]', 'the same day twice'),
  ('{}', '[{"day": 9, "open": "08:00", "close": "10:00"}]', 'unknown day'), ('{}', '[{"day": 1, "open": "25:00", "close": "26:00"}]', 'impossible time')) v(s, h, why);
select pg_temp.ok(facility_hours_ok, 'US20 a refused change leaves the old hours in place') from
  (select count(*) = 7 and min(open_time) = '12:00' as facility_hours_ok from operating_hours where facility_id = '22222222-0000-4000-8000-000000000005') x;
select pg_temp.ok(update_facility('22222222-0000-4000-8000-000000000005', '{"is_active": false}') = 1, 'US20 hiding a facility reports its upcoming bookings');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from facilities where id = '22222222-0000-4000-8000-000000000005') = 1, 'US20 someone who booked a hidden facility still sees its name');
select pg_temp.ok((select count(*) from audit_log) = 0, 'US21 students cannot read the log');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*) from facilities where id = '22222222-0000-4000-8000-000000000005') = 0, 'US20 a hidden facility disappears for everyone else');

-- ---------- Sprint 3: audit log (US21) ----------
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000003');
select pg_temp.ok((select string_agg(action, ' ' order by id) from audit_log)
  = 'role.changed booking.cancelled closure.created closure.lifted facility.updated facility.updated facility.updated', 'US21 every admin action is logged once, in order');
select pg_temp.ok((select details -> 'changes' from audit_log where action = 'facility.updated' order by id limit 1)
  = '{"slot_minutes": [60, 90], "court_count": [null, 2], "details_confirmed": [false, true]}', 'US21 the log shows old and new values');
select pg_temp.ok((select details -> 'hours' -> 0 -> 1 = '{"day": 1, "open": "08:00", "close": "22:00"}' and details -> 'hours' -> 1 -> 1 = '{"day": 1, "open": "12:00", "close": "21:00"}'
  and details ->> 'affected' = '1' from audit_log where details ? 'hours'), 'US21 the log shows old and new hours');
select pg_temp.ok((select details ->> 'reason' = 'Court repair' and actor_id = auth.uid() from audit_log where action = 'booking.cancelled'), 'US21 a cancelled booking is logged with the admin and reason');
select pg_temp.ok((select (details ->> 'cancelled')::int = 1 and details ->> 'scope' = 'outdoor' from audit_log where action = 'closure.created'), 'US21 a closure is logged with the bookings it cancelled');
select pg_temp.ok(update_facility('22222222-0000-4000-8000-000000000005', '{"slot_minutes": 90}', pg_temp.week('12:00', '21:00')) = 0, 'US20 saving without changes is accepted');
select pg_temp.ok((select count(*) from audit_log) = 7, 'US21 saving without changes logs nothing');
select pg_temp.fails($$delete from audit_log$$, 'permission denied', 'US21 an admin cannot delete log entries');
reset role;

-- ---------- Sprint 3: notices (US16) ----------
-- Siti makes three bookings and cancels one; the admin cancels one and closes the court of the other.
delete from notices;
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select count(*) from create_booking('22222222-0000-4000-8000-000000000006', (select t10 from t), 1);
select count(*) from create_booking('22222222-0000-4000-8000-000000000007', (select t10 from t), 1);
select count(*) from create_booking('22222222-0000-4000-8000-000000000007', (select t10 from t) + interval '3 hours', 1);
select pg_temp.ok((select string_agg(kind, ' ') = 'booking.confirmed booking.confirmed booking.confirmed' and bool_and(read_at is not null) from notices), 'US16 each booking gives a notice, already read because the user made it');
select count(*) from cancel_booking((select id from bookings where facility_id = '22222222-0000-4000-8000-000000000007' and lower(slot) = (select t10 from t) + interval '3 hours'));
select pg_temp.ok((select kind = 'booking.cancelled' and read_at is not null from notices order by id desc limit 1), 'US16 cancelling your own booking gives a notice, already read');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000002');
select pg_temp.fails($$select create_booking('22222222-0000-4000-8000-000000000007', (select t10 from t), 1)$$, 'SLOT_TAKEN', 'US16 (setup) a refused booking');
select pg_temp.ok((select count(*) from notices) = 0, 'US16 a refused booking gives no notice, and nobody sees another user''s notices');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000003');
select count(*) from cancel_booking((select id from bookings where facility_id = '22222222-0000-4000-8000-000000000006' and status = 'confirmed'), 'Net broken');
select count(*) from create_closure('facility', '22222222-0000-4000-8000-000000000007', (select t10 from t), (select t10 from t) + interval '1 hour', 'maintenance', 'Floor');
select pg_temp.ok((select count(*) from notices) = 0, 'US16 not even an admin sees another user''s notices');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select string_agg(n.kind || ' ' || b.cancel_reason, ', ' order by n.id) from notices n join bookings b on b.id = n.booking_id where n.read_at is null)
  = 'booking.cancelled Net broken, booking.cancelled Closure: maintenance: Floor', 'US16 a cancellation by an admin and a closure each give an unread notice with the reason');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000002');
update notices set read_at = now();
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from notices where read_at is null) = 2, 'US16 nobody can mark another user''s notices as read');
update notices set read_at = now() where read_at is null;
select pg_temp.ok((select count(*) from notices where read_at is null) = 0, 'US16 a user marks their own notices as read');
select pg_temp.fails($$update notices set kind = 'booking.confirmed'$$, 'permission denied', 'US16 a notice cannot be changed');
select pg_temp.fails($$delete from notices$$, 'permission denied', 'US16 a notice cannot be deleted from the app');
reset role;
delete from bookings where facility_id in ('22222222-0000-4000-8000-000000000006', '22222222-0000-4000-8000-000000000007');

-- ---------- Sprint 3: events (US17) ----------
-- At the KSJ tennis court, on the days after tomorrow, 10:00-12:00.
create function pg_temp.d(days int) returns timestamptz language sql as $$ select t10 + make_interval(days => days) from t $$;
create function pg_temp.new_event(days int, places int, extra jsonb default '{}') returns uuid language sql as $$
  select create_event('22222222-0000-4000-8000-000000000006', pg_temp.d(days), pg_temp.d(days) + interval '2 hours', jsonb_build_object(
    'title_en', 'Cup ' || days, 'title_ms', 'Piala ' || days, 'sport', 'tennis', 'capacity', places,
    'registration_deadline', pg_temp.d(days) - interval '1 day') || extra) $$;
create function pg_temp.ev(days int) returns uuid language sql as $$ select id from events where title_en = 'Cup ' || days $$;
create function pg_temp.regs(days int) returns text language sql security definer as $$
  select coalesce(string_agg(p.full_name || ' ' || r.status, ', ' order by r.id), '') from public.event_registrations r join public.profiles p on p.id = r.user_id
  where r.event_id = (select id from public.events where title_en = 'Cup ' || days) $$;
delete from notices;
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.fails($$select pg_temp.new_event(2, 1)$$, 'NOT_ADMIN', 'US17 only admins create events');
select count(*) from create_booking('22222222-0000-4000-8000-000000000006', pg_temp.d(1) + interval '1 hour', 1);
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000003');
select pg_temp.fails($$select pg_temp.new_event(1, 1)$$, 'EVENT_CLASH', 'US17 an event cannot take a slot someone has booked');
select pg_temp.ok((select count(*) from events) = 0, 'US17 a refused event leaves nothing behind');
select pg_temp.ok(pg_temp.new_event(2, 1) is not null and pg_temp.new_event(3, 1) is not null and pg_temp.new_event(20, 5) is not null, 'US17 an admin creates events, also beyond the booking window');
select pg_temp.fails($$select pg_temp.new_event(2, 1)$$, 'EVENT_CLASH', 'US17 two events cannot overlap');
select pg_temp.fails(format('select create_event(%L, pg_temp.d(4) + %L, pg_temp.d(4) + %L, %L)', f, a, b,
    jsonb_build_object('title_en', 'X', 'title_ms', 'X', 'sport', 'tennis', 'capacity', 5, 'registration_deadline', pg_temp.d(1)) || x), code, 'US17 refused: ' || why)
from (values ('22222222-0000-4000-8000-000000000006', '0h', '2h', '{"capacity": 0}'::jsonb, 'INVALID_INPUT', 'no places'), ('22222222-0000-4000-8000-000000000006', '0h', '2h', '{"capacity": "many"}', 'INVALID_INPUT', 'text for a number'),
  ('22222222-0000-4000-8000-000000000006', '0h', '2h', '{"title_ms": " "}', 'INVALID_INPUT', 'no Malay title'), ('22222222-0000-4000-8000-000000000006', '0h', '2h', '{"sport": "futsal"}', 'INVALID_INPUT', 'a sport the facility does not have'),
  ('22222222-0000-4000-8000-000000000006', '0h', '2h', '{"registration_deadline": null}', 'INVALID_INPUT', 'no deadline'), ('22222222-0000-4000-8000-000000000006', '0h', '2h', '{"registration_deadline": "2999-01-01"}', 'DEADLINE_AFTER_START', 'deadline after the start'),
  ('22222222-0000-4000-8000-000000000006', '2h', '0h', '{}', 'INVALID_RANGE', 'end before start'), ('22222222-0000-4000-8000-000000000006', '-7 days', '-166h', '{}', 'IN_PAST', 'in the past'),
  ('22222222-0000-4000-8000-000000000006', '-4h', '2h', '{}', 'OUTSIDE_HOURS', 'before opening'), ('22222222-0000-4000-8000-000000000006', '0h', '26h', '{}', 'OUTSIDE_HOURS', 'over two days'),
  ('22222222-0000-4000-8000-0000000000ff', '0h', '2h', '{}', 'FACILITY_NOT_FOUND', 'unknown facility')) v(f, a, b, x, code, why);
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.fails($$select create_booking('22222222-0000-4000-8000-000000000006', pg_temp.d(2) + interval '1 hour', 1)$$, 'SLOT_TAKEN', 'US17 nobody can book the time of an event');
select pg_temp.ok((select string_agg(status || ' ' || coalesce(reason, '-'), ', ' order by slot_start) from get_availability('22222222-0000-4000-8000-000000000006', (pg_temp.d(2) at time zone 'Asia/Kuala_Lumpur')::date)
  where slot_start between pg_temp.d(2) - interval '1 hour' and pg_temp.d(2) + interval '2 hours') = 'available -, closed event, closed event, available -', 'US17 the calendar shows the event');
select pg_temp.fails($$update events set capacity = 99$$, 'permission denied', 'US17 events cannot be edited directly');

-- ---------- Sprint 3: registration and waitlist (US18) ----------
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok(register_for_event(pg_temp.ev(2)) = 'registered', 'US18 a user registers');
select pg_temp.fails($$select register_for_event(pg_temp.ev(2))$$, 'ALREADY_REGISTERED', 'US18 only once per event');
select pg_temp.fails($$insert into event_registrations (event_id, user_id, status) values (pg_temp.ev(3), auth.uid(), 'registered')$$, 'permission denied', 'US18 nobody can skip the queue');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000002');
select pg_temp.ok(register_for_event(pg_temp.ev(2)) = 'waitlisted', 'US18 a full event puts the next user on the waitlist');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000004');
select register_for_event(pg_temp.ev(2));
select pg_temp.ok((select registered = 1 and waitlisted = 2 and my_status = 'waitlisted' and my_position = 2 from event_counts(array[pg_temp.ev(2)])), 'US18 a user sees how full it is and their place in the queue');
select pg_temp.ok((select count(*) from event_registrations) = 1, 'US18 a user does not see who else registered');
select pg_temp.ok((select registered = 0 and waitlisted = 0 and my_status is null from event_counts(array[pg_temp.ev(3)])), 'US18 an event without registrations is empty');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select unregister_from_event(pg_temp.ev(2));
select pg_temp.ok(pg_temp.regs(2) = 'Lee registered, Ali waitlisted', 'US18 a freed place goes to the first in the queue');
select pg_temp.fails($$select unregister_from_event(pg_temp.ev(2))$$, 'NOT_REGISTERED', 'US18 only registered users can leave');
select pg_temp.ok((select count(*) from notices) = 1 + 1 and (select bool_and(read_at is not null) from notices), 'US16 registering gives a notice that is already read');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000002');
select pg_temp.ok((select string_agg(kind || case when read_at is null then ' unread' else '' end, ', ' order by id) from notices) = 'event.waitlisted, event.promoted unread', 'US16 moving up from the waitlist gives an unread notice');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000003');
select pg_temp.ok((select count(*) from event_registrations where event_id = pg_temp.ev(2)) = 2, 'US17 an admin sees who registered');
select update_event(pg_temp.ev(2), '{"capacity": 3, "title_en": "Cup 2"}');
select pg_temp.ok(pg_temp.regs(2) = 'Lee registered, Ali registered', 'US18 more places let the waitlist in');
select pg_temp.fails($$select update_event(pg_temp.ev(2), '{"capacity": 1}')$$, 'CAPACITY_TOO_LOW', 'US17 not fewer places than people registered');
select pg_temp.fails($$select update_event(pg_temp.ev(2), '{"starts_at": "2030-01-01"}')$$, 'INVALID_INPUT', 'US17 a published event cannot be moved');
select pg_temp.fails($$select update_event(pg_temp.ev(2), jsonb_build_object('registration_deadline', pg_temp.d(9)))$$, 'DEADLINE_AFTER_START', 'US17 the deadline cannot be after the start');
select update_event(pg_temp.ev(2), jsonb_build_object('registration_deadline', now()));
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.fails($$select register_for_event(pg_temp.ev(2))$$, 'REGISTRATION_CLOSED', 'US18 no registration after the deadline');
select pg_temp.fails($$select update_event(pg_temp.ev(2), '{"capacity": 9}')$$, 'NOT_ADMIN', 'US17 only admins edit events');
select pg_temp.fails($$select cancel_event(pg_temp.ev(2), 'x')$$, 'NOT_ADMIN', 'US17 only admins cancel events');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000003');
select pg_temp.fails($$select cancel_event(pg_temp.ev(2), ' ')$$, 'REASON_REQUIRED', 'US17 cancelling an event needs a reason');
select pg_temp.fails($$select cancel_booking((select id from bookings where event_id = pg_temp.ev(2)), 'x')$$, 'BOOKING_NOT_FOUND', 'US17 the event''s slots cannot be cancelled on their own');
select cancel_event(pg_temp.ev(2), 'Not enough players');
select pg_temp.fails($$select cancel_event(pg_temp.ev(2), 'again')$$, 'EVENT_CANCELLED', 'US17 an event is cancelled only once');
select register_for_event(pg_temp.ev(20));
select pg_temp.ok((select cancelled_count from create_closure('facility', '22222222-0000-4000-8000-000000000006', pg_temp.d(20), pg_temp.d(20) + interval '1 hour', 'haze', 'API')) = 1
  , 'US17 a closure takes in the event');
select pg_temp.ok((select status = 'cancelled' and cancel_reason = 'Closure: haze: API' from events where id = pg_temp.ev(20)), 'US17 closing the facility cancels the event');
select pg_temp.fails($$select create_event('22222222-0000-4000-8000-000000000006', pg_temp.d(20), pg_temp.d(20) + interval '1 hour', '{}')$$, 'FACILITY_CLOSED', 'US17 no event while the facility is closed');
select pg_temp.ok((select string_agg(action, ' ' order by id) from audit_log where action like 'event%') = 'event.created event.created event.created event.updated event.updated event.cancelled event.cancelled', 'US21 event changes are logged');
select pg_temp.ok((select details ->> 'reason' = 'Not enough players' and details ->> 'notified' = '2' from audit_log where action = 'event.cancelled' order by id limit 1), 'US21 the log shows why an event was cancelled and how many were told');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000004');
select pg_temp.ok((select kind = 'event.cancelled' and read_at is null from notices order by id desc limit 1), 'US16 everyone registered is told when an event is cancelled');
select pg_temp.fails($$select register_for_event(pg_temp.ev(2))$$, 'EVENT_CANCELLED', 'US18 no registration for a cancelled event');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from create_booking('22222222-0000-4000-8000-000000000006', pg_temp.d(2), 1)) = 1, 'US17 a cancelled event frees its slots');
-- Kept for the account-deletion checks: Lee has the only place, Siti is waiting.
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000002');
select register_for_event(pg_temp.ev(3));
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select register_for_event(pg_temp.ev(3));
reset role;
delete from bookings where facility_id = '22222222-0000-4000-8000-000000000006' and event_id is null;

-- ---------- Sprint 3: usage report (US19) ----------
-- Dates long past, so nothing above is counted: Monday 6 to Sunday 12 January 2025 at the
-- shared court (3), open 08:00-10:00 every day.
create temp table saved_facilities as select id, is_active from facilities;
update facilities set is_active = true;
create temp table saved_hours as select * from operating_hours where facility_id = '22222222-0000-4000-8000-000000000003';
delete from operating_hours where facility_id = '22222222-0000-4000-8000-000000000003';
insert into operating_hours (facility_id, day_of_week, open_time, close_time)
  select '22222222-0000-4000-8000-000000000003', d, '08:00', '10:00' from generate_series(0, 6) d;
create function pg_temp.slot(day text, a text, b text) returns tstzrange language sql as $$
  select tstzrange((day || ' ' || a || '+08')::timestamptz, (day || ' ' || b || '+08')::timestamptz) $$;
create function pg_temp.usage(a date, b date) returns jsonb language sql as $$
  select x from jsonb_array_elements(usage_report(a, b)) x where x ->> 'facility_id' = '22222222-0000-4000-8000-000000000003' $$;
insert into bookings (facility_id, user_id, slot, status, cancelled_by, cancel_reason) values
  ('22222222-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001', pg_temp.slot('2025-01-06', '08:30', '10:00'), 'confirmed', null, null),
  ('22222222-0000-4000-8000-000000000003', null, pg_temp.slot('2025-01-12', '09:00', '10:00'), 'confirmed', null, null),
  ('22222222-0000-4000-8000-000000000003', null, pg_temp.slot('2025-01-13', '08:00', '09:00'), 'confirmed', null, null),
  ('22222222-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001', pg_temp.slot('2025-01-07', '08:00', '09:00'), 'cancelled', 'aaaaaaaa-0000-4000-8000-000000000001', 'Closure: my own words'),
  ('22222222-0000-4000-8000-000000000003', null, pg_temp.slot('2025-01-07', '08:00', '09:00'), 'cancelled', null, 'Account deleted'),
  ('22222222-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001', pg_temp.slot('2025-01-07', '08:00', '09:00'), 'cancelled', 'aaaaaaaa-0000-4000-8000-000000000003', 'Net broken'),
  ('22222222-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001', pg_temp.slot('2025-01-08', '08:00', '09:00'), 'cancelled', 'aaaaaaaa-0000-4000-8000-000000000003', 'Closure: haze');
-- Two overlapping closures on the 8th (09:00 on), and a lifted one on the 9th.
insert into closures (scope, facility_id, period, reason_category, active) values
  ('facility', '22222222-0000-4000-8000-000000000003', pg_temp.slot('2025-01-08', '09:00', '12:00'), 'haze', true),
  ('all', null, pg_temp.slot('2025-01-08', '09:30', '11:00'), 'haze', true),
  ('all', null, pg_temp.slot('2025-01-09', '00:00', '23:00'), 'other', false);
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.fails($$select usage_report('2025-01-06', '2025-01-12')$$, 'NOT_ADMIN', 'US19 only admins see the usage report');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000003');
select pg_temp.ok(pg_temp.usage('2025-01-06', '2025-01-12') -> 'hours'
  = '[{"hour": 8, "open_minutes": 420, "used_minutes": 30}, {"hour": 9, "open_minutes": 360, "used_minutes": 120}]', 'US19 use by hour: part hours, first and last day, closures and lifted closures');
select pg_temp.ok(pg_temp.usage('2025-01-06', '2025-01-12') @> '{"bookings": 6, "events": 0, "cancelled_by_user": 2, "cancelled_by_office": 1, "cancelled_by_closure": 1}', 'US19 cancellations by user, office and closure');
select pg_temp.ok(jsonb_array_length(usage_report('2025-01-06', '2025-01-12')) = (select count(*) from facilities where is_active), 'US19 a facility nobody booked is still listed');
select pg_temp.ok(usage_report('2025-01-06', '2025-01-12')::text !~* 'siti|utm\.my|aaaaaaaa', 'US19 the report never says who booked');
select pg_temp.fails($$select usage_report('2025-01-12', '2025-01-06')$$, 'INVALID_RANGE', 'US19 the last day cannot be before the first');
select pg_temp.fails($$select usage_report('2024-01-01', '2025-01-06')$$, 'INVALID_RANGE', 'US19 at most a year at a time');
reset role;
update operating_hours set open_time = '09:00' where facility_id = '22222222-0000-4000-8000-000000000003';
update facilities set is_active = false where id in ('22222222-0000-4000-8000-000000000003', '22222222-0000-4000-8000-000000000004');
set role authenticated;
select pg_temp.ok(pg_temp.usage('2025-01-06', '2025-01-12') -> 'hours' -> 0 = '{"hour": 8, "open_minutes": 30, "used_minutes": 30}', 'US19 use outside today''s hours is never more than 100%');
select pg_temp.ok(jsonb_array_length(usage_report('2025-01-06', '2025-01-12')) = (select count(*) + 1 from facilities where is_active), 'US19 a hidden facility appears only if it was booked');
select pg_temp.ok((select (x ->> 'events')::int = 1 and (x ->> 'bookings')::int = 0 and (select sum((h ->> 'used_minutes')::int) from jsonb_array_elements(x -> 'hours') h) = 120
  from jsonb_array_elements(usage_report((pg_temp.d(3) at time zone 'Asia/Kuala_Lumpur')::date, (pg_temp.d(3) at time zone 'Asia/Kuala_Lumpur')::date)) x
  where x ->> 'facility_id' = '22222222-0000-4000-8000-000000000006'), 'US19 an event counts as use, but not as a booking');
reset role;
update facilities f set is_active = s.is_active from saved_facilities s where s.id = f.id;
delete from bookings where facility_id = '22222222-0000-4000-8000-000000000003' and lower(slot) < '2025-02-01';
delete from closures where lower(period) < '2025-02-01';
delete from operating_hours where facility_id = '22222222-0000-4000-8000-000000000003';
insert into operating_hours select * from saved_hours;

create temp table log_before as select count(*) as n from audit_log;
delete from bookings where facility_id = '22222222-0000-4000-8000-000000000005';

-- ---------- Sprint 3: deleting an account (US22) ----------
-- Lee has one upcoming booking (field, tomorrow 10:00); add one from yesterday.
insert into bookings (id, facility_id, user_id, slot) values
  ('cccccccc-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002',
   tstzrange((select t10 from t) - interval '2 days', (select t10 from t) - interval '47 hours'));
create temp table before_delete as select count(*) as bookings, (select count(*) from closures) as closures from bookings;

delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000002';
select pg_temp.ok((select count(*) from profiles where id = 'aaaaaaaa-0000-4000-8000-000000000002') = 0, 'US22 the profile is deleted with the account');
select pg_temp.ok((select count(*) from notices where user_id = 'aaaaaaaa-0000-4000-8000-000000000002') = 0, 'US16 a deleted account leaves no notices');
select pg_temp.ok(pg_temp.regs(3) = 'Siti registered', 'US18 a deleted account''s place goes to the waitlist');
select pg_temp.ok((select status = 'cancelled' and cancel_reason = 'Account deleted' and user_id is null from bookings
  where facility_id = '22222222-0000-4000-8000-000000000001' and lower(slot) = (select t10 from t)), 'US22 upcoming bookings are cancelled');
select pg_temp.ok((select status = 'confirmed' and user_id is null from bookings where id = 'cccccccc-0000-4000-8000-000000000002'), 'US22 past bookings are kept without a name');
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select count(*) from create_booking('22222222-0000-4000-8000-000000000001', (select t10 from t), 1)) = 1, 'US22 the freed slot can be booked by someone else');
reset role;
delete from bookings where user_id = 'aaaaaaaa-0000-4000-8000-000000000001' and status = 'confirmed';

-- ---------- Sprint 3: download my data, delete my account (US22) ----------
create function pg_temp.password_entered(ago interval) returns void language sql as $$
  select set_config('request.jwt.claims', case when ago is null then '' else
    jsonb_build_object('amr', jsonb_build_array(jsonb_build_object('method', 'password', 'timestamp', extract(epoch from now() - ago)::bigint)))::text end, false) $$;
create temp table mine as select (select count(*) from bookings where user_id = 'aaaaaaaa-0000-4000-8000-000000000001') as bookings,
  (select count(*) from notices where user_id = 'aaaaaaaa-0000-4000-8000-000000000001') as notices;
grant select on mine to authenticated;
insert into auth.users values ('aaaaaaaa-0000-4000-8000-000000000005', 'mei@utm.my', '{"full_name":"Mei"}');
set role authenticated;
select pg_temp.as_user(null);
select pg_temp.fails($$select my_data()$$, 'AUTH_REQUIRED', 'US22 no data without signing in');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select pg_temp.ok((select x -> 'profile' ->> 'email' = 'siti@graduate.utm.my' and x -> 'profile' ->> 'matric_no' = 'A24MJ3026'
  and jsonb_array_length(x -> 'bookings') = m.bookings and jsonb_array_length(x -> 'notices') = m.notices and m.bookings > 0 and m.notices > 0
  and jsonb_array_length(x -> 'registrations') = 1 from my_data() x, mine m), 'US22 the download has the profile and every booking, notice and event place');
select pg_temp.ok(my_data()::text !~* 'lee|admin@|"ali|aaaaaaaa-', 'US22 the download has nobody else''s details');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000003');
select pg_temp.ok((select jsonb_array_length(x -> 'bookings') = (select count(*) from bookings where user_id = auth.uid())
  and jsonb_array_length(x -> 'admin_log') = (select count(*) from audit_log where actor_id = auth.uid() or subject_id = auth.uid()) and jsonb_array_length(x -> 'admin_log') > 5
  and x::text !~* 'siti@|lee.kl@' from my_data() x), 'US22 an admin gets their own actions, not other people''s bookings');
select pg_temp.password_entered('1 minute');
select pg_temp.fails($$select delete_my_account()$$, 'LAST_ADMIN', 'US22 the only admin cannot leave');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000005');
select pg_temp.password_entered(null);
select pg_temp.fails($$select delete_my_account()$$, 'PASSWORD_NEEDED', 'US22 deleting needs the password');
select pg_temp.password_entered('6 minutes');
select pg_temp.fails($$select delete_my_account()$$, 'PASSWORD_NEEDED', 'US22 a password entered earlier is not enough');
select set_config('request.jwt.claims', '{"amr": ["pwd"]}', false);
select pg_temp.fails($$select delete_my_account()$$, 'PASSWORD_NEEDED', 'US22 a token of another shape is refused');
select pg_temp.as_user(null);
select pg_temp.password_entered('1 minute');
select pg_temp.fails($$select delete_my_account()$$, 'AUTH_REQUIRED', 'US22 deleting needs a signed-in user');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000005');
select count(*) from create_booking('22222222-0000-4000-8000-000000000001', (select t10 from t) + interval '5 hours', 1);
select delete_my_account();
reset role;
select pg_temp.ok((select count(*) from auth.users where email = 'mei@utm.my') = 0 and (select count(*) from profiles) = 3, 'US22 a user deletes their own account and no other');
select pg_temp.ok((select status = 'cancelled' and user_id is null from bookings where facility_id = '22222222-0000-4000-8000-000000000001'
  and lower(slot) = (select t10 from t) + interval '5 hours'), 'US22 their upcoming booking is cancelled');
delete from bookings where facility_id = '22222222-0000-4000-8000-000000000001' and lower(slot) = (select t10 from t) + interval '5 hours';
select pg_temp.as_user(null);
select pg_temp.password_entered(null);

-- The admin has cancelled bookings and made closures and events: this used to block deletion.
delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000003';
select pg_temp.ok((select count(*) from profiles where role = 'admin') = 0, 'US22 an admin account with history can be deleted');
select pg_temp.ok((select count(*) from bookings) = (select bookings from before_delete)
  and (select count(*) from closures where created_by is null) = (select closures from before_delete), 'US22 no booking or closure history is lost');
select pg_temp.ok((select count(*) from bookings where user_id = 'aaaaaaaa-0000-4000-8000-000000000001'
  and cancelled_by is null and cancel_reason like 'Closure: haze%') = 1, 'US22 the user still has the reason after the admin leaves');
select pg_temp.ok((select count(*) from audit_log where actor_id is null) = (select n from log_before), 'US21 log entries stay after the admin leaves, without a name');

-- ---------- Sprint 3: emails and reminders (US16) ----------
-- Siti and Ali. Times are relative to now, so the bookings are inserted directly.
delete from notices;
insert into bookings (id, facility_id, user_id, slot, created_at) values
  ('dddddddd-0000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001', tstzrange(now() + interval '119 minutes', now() + interval '3 hours'), now() - interval '1 day'),
  ('dddddddd-0000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-000000000001', tstzrange(now() + interval '130 minutes', now() + interval '3 hours'), now() - interval '1 day'),
  ('dddddddd-0000-4000-8000-000000000003', '22222222-0000-4000-8000-000000000005', 'aaaaaaaa-0000-4000-8000-000000000001', tstzrange(now() + interval '90 minutes', now() + interval '3 hours'), now()),
  ('dddddddd-0000-4000-8000-000000000004', '22222222-0000-4000-8000-000000000006', 'aaaaaaaa-0000-4000-8000-000000000001', tstzrange(now() - interval '10 minutes', now() + interval '1 hour'), now() - interval '1 day');
insert into events (id, title_en, title_ms, sport, facility_id, starts_at, ends_at, capacity, registration_deadline) values
  ('eeeeeeee-0000-4000-8000-000000000001', 'Cup', 'Piala', 'futsal', '22222222-0000-4000-8000-000000000002', now() + interval '1 hour', now() + interval '2 hours', 1, now());
insert into event_registrations (event_id, user_id, status) values
  ('eeeeeeee-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'registered'),
  ('eeeeeeee-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000004', 'waitlisted');
update notices set created_at = now() - interval '5 hours' where event_id is not null;
select add_reminders();
select add_reminders();
select pg_temp.ok((select string_agg(kind || ' ' || coalesce(right(booking_id::text, 1), 'event') || ' ' || right(user_id::text, 1), ', ' order by id) from notices where kind like '%.reminder')
  = 'booking.reminder 1 1, event.reminder event 1', 'US16 one reminder two hours before: not earlier, not for a booking made just now, not after the start, not for the waitlist');
select pg_temp.ok((select bool_and(read_at is null) from notices where kind like '%.reminder'), 'US16 a reminder is an unread notice');

create temp table mail (n int, x jsonb);
insert into mail select 1, claim_emails(100);
select pg_temp.ok((select string_agg(i ->> 'kind', ', ' order by (i ->> 'id')::int) from mail, jsonb_array_elements(x) i where n = 1)
  = 'booking.confirmed, booking.confirmed, booking.confirmed, event.registered, event.waitlisted, booking.reminder, event.reminder', 'US16 every notice becomes an email, except about a booking that has started');
select pg_temp.ok((select i ->> 'email' = 'siti@graduate.utm.my' and i ->> 'name' = 'Siti' and i ->> 'language' = 'en' and i ->> 'facility_ms' is not null
  and i ->> 'reference' like '4S-%' and (i ->> 'start')::timestamptz > now() from mail, jsonb_array_elements(x) i where n = 1 and i ->> 'kind' = 'booking.reminder'), 'US16 an email has the name, address, language, place, time and reference');
select pg_temp.ok(claim_emails(100) = '[]', 'US16 a claimed email is not handed out again');
select email_sent((select min(id) from notices where kind = 'booking.confirmed'));
update notices set email_tried_at = now() - interval '11 minutes';
insert into mail select 2, claim_emails(100);
select pg_temp.ok((select jsonb_array_length(x) from mail where n = 2) = 6, 'US16 emails that were not sent are tried again after 10 minutes, sent ones are not');
update notices set email_tried_at = now() - interval '11 minutes';
select pg_temp.ok(claim_emails(100) = '[]', 'US16 the wait doubles after each failure');
update notices set email_tried_at = null, email_tries = 0;
select pg_temp.ok((select jsonb_array_length(claim_emails(2))) = 2, 'US16 a run takes no more than its limit');

update notices set email_tried_at = null, email_tries = 0;
update bookings set status = 'cancelled', cancelled_by = user_id, cancel_reason = 'My private note' where id = 'dddddddd-0000-4000-8000-000000000001';
update bookings set status = 'cancelled', cancel_reason = 'Closure: haze' where id = 'dddddddd-0000-4000-8000-000000000002';
delete from event_registrations where event_id = 'eeeeeeee-0000-4000-8000-000000000001' and status = 'registered';
insert into mail select 3, claim_emails(100);
select pg_temp.ok((select string_agg((i ->> 'kind') || coalesce(' ' || (i ->> 'reason'), ''), ', ' order by (i ->> 'id')::int) from mail, jsonb_array_elements(x) i where n = 3)
  = 'booking.confirmed, booking.cancelled, booking.cancelled Closure: haze, event.promoted', 'US16 out-of-date news is not sent, and only the office''s reason is');
update notices set email_tried_at = null, email_tries = 0, created_at = now() - interval '25 hours';
select pg_temp.ok(claim_emails(100) = '[]', 'US16 after a day an email is given up');

-- ---------- Sprint 3: booking history older than one year (NFR-P3) ----------
delete from notices;
insert into bookings (id, facility_id, user_id, slot, status, cancelled_by, cancel_reason)
select ('ffffffff-0000-4000-8000-00000000000' || n)::uuid, '22222222-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001',
  tstzrange(now() - age, now() - age + interval '1 hour'), status, by_user::uuid, reason
from (values
  (1, interval '1 year 1 day', 'confirmed', null, null),
  (2, interval '1 year 2 days', 'cancelled', 'aaaaaaaa-0000-4000-8000-000000000001', 'My private note'),
  (3, interval '1 year 3 days', 'cancelled', 'aaaaaaaa-0000-4000-8000-000000000004', 'Net broken'),
  (4, interval '364 days', 'confirmed', null, null)) v (n, age, status, by_user, reason);
update profiles set role = 'admin' where email = 'ali@graduate.utm.my';
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000004');
create temp table report as select usage_report((now() - interval '1 year 5 days')::date, (now() - interval '1 year')::date) as x;
create temp table feed as select count(*) as n from slot_changes;
select pg_temp.ok((select count(*) from notices) = 4, 'NFR-P3 (setup) notices about the old bookings');
select pg_temp.ok(anonymise_old_bookings() = 3, 'NFR-P3 bookings older than one year are anonymised');
select pg_temp.ok((select string_agg(right(id::text, 1) || ' ' || status || ' ' || coalesce(cancel_reason, '-'), ', ' order by id) from bookings
  where id::text like 'ffffffff%' and user_id is null and cancelled_by is null) = '1 confirmed -, 2 cancelled -, 3 cancelled Net broken', 'NFR-P3 no name, no canceller and no note of the user is left');
select pg_temp.ok((select count(*) from notices) = 1 and (select user_id is not null from bookings where id = 'ffffffff-0000-4000-8000-000000000004'), 'NFR-P3 their notices are gone, and newer bookings keep their name');
select pg_temp.ok(usage_report((now() - interval '1 year 5 days')::date, (now() - interval '1 year')::date) = (select x from report)
  and (select x::text like '%"cancelled_by_user": 1%' and x::text like '%"cancelled_by_office": 1%' from report), 'NFR-P3 the usage report stays the same');
select pg_temp.ok((select count(*) from slot_changes) = (select n from feed), 'NFR-P3 anonymising sends no live updates');
select pg_temp.ok(anonymise_old_bookings() = 0, 'NFR-P3 a second run has nothing to do');
select pg_temp.ok((select bool_and(has_function_privilege('service_role', f, 'execute') and not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
  from unnest(array['add_reminders()', 'claim_emails(integer)', 'email_sent(bigint)', 'anonymise_old_bookings()']) f), 'NFR-S1 only the scheduled job can call its functions');
delete from bookings where id::text like 'dddddddd%' or id::text like 'ffffffff%';
delete from events where id::text like 'eeeeeeee%';
update profiles set role = 'student' where email = 'ali@graduate.utm.my';
