#!/bin/sh
# Runs the VERISOUND migration and its ledger test on a throwaway local Postgres database.
#   PGHOST=/tmp PGPORT=54329 PGUSER=postgres sh sonvora/tests/verisound/run-local.sh
set -e
here=$(cd "$(dirname "$0")" && pwd)
db=verisound_test_$$
createdb "$db"
trap 'dropdb "$db"' EXIT
psql -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/supabase-stubs.sql"
psql -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/../../supabase/migrations/20261212100000_verisound_platform.sql" >/dev/null
psql -q -v ON_ERROR_STOP=1 -d "$db" -f "$here/ledger.sql"
