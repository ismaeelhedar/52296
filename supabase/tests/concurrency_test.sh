#!/usr/bin/env bash
# 20 parallel check-ins of 1 person on an invitation with exactly 1 seat left → exactly 1 must succeed.
# Usage: PSQL="psql -h localhost -U postgres -d wd" ./supabase/tests/concurrency_test.sh
set -u
PSQL=${PSQL:-"psql -h /tmp -p 5499 -U postgres -d wd"}
GUEST=10000000-0000-0000-0000-000000000002   # رامي خوري, allowed 1
QR=$($PSQL -tAc "select id from qr_codes where token_hash='hash-rami'")
rm -f /tmp/cc_*.out
for i in $(seq 1 20); do
  $PSQL -tA -c "select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false); set role authenticated; select public.perform_checkin('$GUEST','$QR',1,'qr',gen_random_uuid());" > /tmp/cc_$i.out 2>&1 &
done
wait
OK=$(grep -l '"ok": true' /tmp/cc_*.out | wc -l)
FULL=$(grep -l 'CAPACITY_EXCEEDED' /tmp/cc_*.out | wc -l)
TOTAL=$($PSQL -tAc "select checked_in from guest_attendance_summary where guest_id='$GUEST'")
echo "success=$OK capacity_exceeded=$FULL checked_in=$TOTAL"
[ "$OK" = "1" ] && [ "$TOTAL" = "1" ] && echo "PASS concurrency" || { echo "FAIL concurrency"; exit 1; }
