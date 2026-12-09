#!/usr/bin/env bash
# Runs migrations + seed + behaviour tests + concurrency test on a throwaway PostgreSQL database.
# Needs: psql pointing at a local Postgres 15+ (PGHOST/PGPORT/PGUSER env or defaults).
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=${TEST_DB:-wd_test}
P="psql -v ON_ERROR_STOP=1 -q"
$P -d postgres -c "drop database if exists $DB" -c "create database $DB"
for f in supabase/tests/_supabase_shim.sql supabase/migrations/*.sql supabase/seed.sql supabase/tests/checkin_test.sql; do
  echo "→ $f"; $P -d $DB -f "$f" 2>&1 | grep -E "PASS|ERROR|PASSED" || true
done
PSQL="psql -d $DB" bash supabase/tests/concurrency_test.sh
