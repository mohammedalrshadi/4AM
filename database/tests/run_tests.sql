-- 4Sport database tests. Run with run_tests.sh on a scratch PostgreSQL 15+.
\set ON_ERROR_STOP 1
-- Supabase grants table privileges to `authenticated`; RLS then decides.
grant select, insert, update, delete on all tables in schema public to authenticated;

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
update facilities set name_en = 'hacked';
select pg_temp.ok((select count(*) from facilities where name_en = 'hacked') = 0, 'NFR-S1 student cannot edit facilities');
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
select pg_temp.fails($$insert into bookings (facility_id, user_id, slot) values ('22222222-0000-4000-8000-000000000001', auth.uid(), tstzrange(now() + interval '1 day', now() + interval '25 hours'))$$, 'row-level security', 'NFR-S1 direct insert blocked by RLS');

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
