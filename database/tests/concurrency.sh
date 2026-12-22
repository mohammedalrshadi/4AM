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

# US22: an account is deleted while its owner's booking is still being saved.
# The deletion must wait for that booking and then cancel it.
uid="bbbbbbbb-0000-4000-8000-$(printf '%012d' "$N")"
FACILITY="22222222-0000-4000-8000-000000000006"
( $PSQL -q -v ON_ERROR_STOP=1 -c "begin; set local role authenticated; select set_config('request.jwt.claim.sub', '$uid', true); select reference from create_booking('$FACILITY', $SLOT, 1); select pg_sleep(1.5); commit;" >/dev/null ) &
sleep 0.5
$PSQL -q -v ON_ERROR_STOP=1 -c "delete from auth.users where id = '$uid'"
wait
left=$($PSQL -t -A -c "select string_agg(status || ' ' || coalesce(user_id::text, 'no user'), ', ') from bookings where facility_id = '$FACILITY'")
[ "$left" = "cancelled no user" ] && echo "ok - US22 a booking made during account deletion is cancelled too" || { echo "FAIL - US22 deletion race left: $left"; exit 1; }
