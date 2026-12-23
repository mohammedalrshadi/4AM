#!/usr/bin/env bash
# FR4.1: 20 users request the same slot at the same moment. Exactly one may win.
set -euo pipefail
PSQL="${PSQL:-psql}"
N=20
SLOT="(((now() at time zone 'Asia/Kuala_Lumpur')::date + 2 + time '15:00') at time zone 'Asia/Kuala_Lumpur')"
$PSQL -q -v ON_ERROR_STOP=1 <<SQL >/dev/null
insert into auth.users
select ('bbbbbbbb-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'racer' || g || '@graduate.utm.my', '{}'
from generate_series(1, $N) g on conflict do nothing;
SQL
tmp=$(mktemp -d)
for i in $(seq 1 $N); do
  uid="bbbbbbbb-0000-4000-8000-$(printf '%012d' "$i")"
  ( $PSQL -q -t -A -c "set role authenticated; select set_config('request.jwt.claim.sub', '$uid', false); select reference from create_booking('22222222-0000-4000-8000-000000000007', $SLOT, 1);" >"$tmp/$i.out" 2>"$tmp/$i.err" || true ) &
done
wait
ok=$(grep -l '^4S-' "$tmp"/*.out | wc -l)
taken=$(grep -l 'SLOT_TAKEN' "$tmp"/*.err | wc -l)
rows=$($PSQL -t -A -c "select count(*) from bookings where facility_id = '22222222-0000-4000-8000-000000000007' and status = 'confirmed' and lower(slot) = $SLOT")
echo "concurrency: $ok succeeded, $taken got SLOT_TAKEN, $rows row(s) stored"
rm -rf "$tmp"
[ "$ok" -eq 1 ] && [ "$taken" -eq $((N - 1)) ] && [ "$rows" -eq 1 ] && echo "ok - FR4.1 exactly one of $N concurrent requests wins"

# US18: the same 20 users register at once for an event with 5 places; then those 5 all leave at once.
EVENT=$($PSQL -q -t -A -c "insert into events (title_en, title_ms, sport, facility_id, starts_at, ends_at, capacity, registration_deadline)
  values ('Race', 'Race', 'tennis', '22222222-0000-4000-8000-000000000006', now() + interval '3 days', now() + interval '3 days 1 hour', 5, now() + interval '2 days') returning id")
places() { $PSQL -t -A -c "select count(*) filter (where status = 'registered') || ' registered, ' || count(*) filter (where status = 'waitlisted') || ' waiting' from event_registrations where event_id = '$EVENT'"; }
as_each() { while read -r uid; do $PSQL -q -v ON_ERROR_STOP=1 -c "set role authenticated; select set_config('request.jwt.claim.sub', '$uid', false); select $1('$EVENT')" >/dev/null & done; wait; }
as_each register_for_event < <(for i in $(seq 1 $N); do printf 'bbbbbbbb-0000-4000-8000-%012d\n' "$i"; done)
full=$(places)
as_each unregister_from_event < <($PSQL -t -A -c "select user_id from event_registrations where event_id = '$EVENT' and status = 'registered'")
after=$(places)
[ "$full" = "5 registered, 15 waiting" ] && [ "$after" = "5 registered, 10 waiting" ] && echo "ok - US18 $N users race for 5 places, then 5 leave at once: never too many, no place lost" || { echo "FAIL - US18 race: $full; then $after"; exit 1; }

# US22: an account is deleted while its owner's booking is still being saved.
# The deletion must wait for that booking and then cancel it.
uid="bbbbbbbb-0000-4000-8000-$(printf '%012d' "$N")"
FACILITY="22222222-0000-4000-8000-000000000006"
( $PSQL -q -v ON_ERROR_STOP=1 -c "begin; set local role authenticated; select set_config('request.jwt.claim.sub', '$uid', true); select reference from create_booking('$FACILITY', $SLOT, 1); select pg_sleep(1.5); commit;" >/dev/null ) &
sleep 0.5
$PSQL -q -v ON_ERROR_STOP=1 -c "delete from auth.users where id = '$uid'"
wait
left=$($PSQL -t -A -c "select string_agg(status || ' ' || coalesce(user_id::text, 'no user'), ', ') from bookings where facility_id = '$FACILITY' and event_id is null")
[ "$left" = "cancelled no user" ] && echo "ok - US22 a booking made during account deletion is cancelled too" || { echo "FAIL - US22 deletion race left: $left"; exit 1; }

# US22: the last two admins delete their accounts at the same moment. One must stay.
$PSQL -q -v ON_ERROR_STOP=1 -c "update profiles set role = 'admin' where email in ('racer1@graduate.utm.my', 'racer2@graduate.utm.my')"
admins=$($PSQL -t -A -c "select id from profiles where role = 'admin'")
[ "$(echo "$admins" | wc -l)" -eq 2 ] || { echo "FAIL - US22 the race needs exactly two admins"; exit 1; }
while read -r uid; do
  $PSQL -q -c "begin; set local role authenticated; select set_config('request.jwt.claim.sub', '$uid', true), set_config('request.jwt.claims', json_build_object('amr', json_build_array(json_build_object('method', 'password', 'timestamp', extract(epoch from now()))))::text, true); select delete_my_account(); select pg_sleep(0.7); commit;" >/dev/null 2>&1 &
done <<< "$admins"
wait
left=$($PSQL -t -A -c "select count(*) from profiles where role = 'admin'")
[ "$left" = "1" ] && echo "ok - US22 two admins who leave at once: one stays" || { echo "FAIL - US22 admins left: $left"; exit 1; }

# US16: ten runs of the email job at the same moment. No email may be handed out twice.
$PSQL -q -c "update notices set email_tried_at = null, email_tries = 0"
due=$($PSQL -q -t -A -c "begin; select jsonb_array_length(claim_emails(1000)); rollback" | grep -E '^[0-9]+$')
claimed=$(for _ in $(seq 1 10); do $PSQL -t -A -c "select i ->> 'id' from jsonb_array_elements(claim_emails(3)) i" & done; wait)
total=$(echo "$claimed" | wc -l); distinct=$(echo "$claimed" | sort -u | wc -l)
[ "$total" -ge 3 ] && [ "$total" -eq "$distinct" ] && [ "$total" -le "$due" ] && echo "ok - US16 ten email runs at once: $total emails, none twice" || { echo "FAIL - US16 email race: $total claimed, $distinct distinct, $due due"; exit 1; }
