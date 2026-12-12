#!/bin/sh
# Runs the gateway and billing function tests against a throwaway local database.
#   PGHOST=localhost PGPORT=54329 PGUSER=postgres DENO=deno sh sonvora/tests/verisound/run-functions.sh
set -e
here=$(cd "$(dirname "$0")" && pwd)
db=verisound_fn_$$
createdb "$db"
trap 'dropdb "$db"' EXIT
psql -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/supabase-stubs.sql" >/dev/null
psql -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../../supabase/migrations/20261212100000_verisound_platform.sql" >/dev/null
VS_TEST_DB="postgres://${PGUSER:-postgres}@${PGHOST:-localhost}:${PGPORT:-5432}/$db" \
  "${DENO:-deno}" test --no-config --node-modules-dir=none --allow-env --allow-net --allow-read --allow-sys "$here/functions.test.ts"
