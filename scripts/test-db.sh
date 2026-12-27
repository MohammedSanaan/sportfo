#!/usr/bin/env bash
# Runs every pgTAP file in supabase/tests against a local database that has
# the migrations and supabase/seed.sql applied. Each file rolls back.
#   npm run test:db                 all files
#   npm run test:db -- events       only files whose name contains "events"
set -uo pipefail
cd "$(dirname "$0")/.."
DB_URL="${TEST_DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
case "$DB_URL" in *@127.0.0.1:*|*@localhost:*) ;; *) echo "Refusing to run against a non-local database." >&2; exit 2 ;; esac
failed=0
for file in supabase/tests/*"${1:-}"*.test.sql; do
  output=$(psql "$DB_URL" -X -q -A -t -v ON_ERROR_STOP=1 -f "$file" 2>&1)
  status=$?
  if [ $status -ne 0 ] || grep -q '^not ok' <<<"$output"; then
    echo "FAIL $file"; grep -vE '^ok |^$' <<<"$output"; failed=1
  else
    echo "ok   $file ($(grep -c '^ok ' <<<"$output") checks)"
  fi
done
exit $failed
