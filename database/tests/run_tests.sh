#!/usr/bin/env bash
# Runs the migrations, seed and tests on a scratch database.
# Usage: PSQL="psql -h localhost -U postgres" ./database/tests/run_tests.sh
set -euo pipefail
cd "$(dirname "$0")/.."
BASE="${PSQL:-psql}"
DB="foursport_test_$$"
$BASE -q -c "create database $DB" >/dev/null
trap '$BASE -q -c "drop database if exists $DB" >/dev/null' EXIT
P="$BASE -d $DB"
export PGOPTIONS="-c client_min_messages=warning"
$P -q -v ON_ERROR_STOP=1 -f tests/auth_stub.sql >/dev/null
for f in migrations/*.sql seed/*.sql; do $P -q -v ON_ERROR_STOP=1 -f "$f" >/dev/null; done
# Second run proves the scripts are safe to re-run.
for f in migrations/*.sql seed/*.sql; do $P -q -v ON_ERROR_STOP=1 -f "$f" >/dev/null 2>&1; done
PGOPTIONS="-c client_min_messages=notice" $P -q -v ON_ERROR_STOP=1 -f tests/run_tests.sql 2>&1 | sed -nE 's/^psql:[^ ]+ NOTICE:  (.*)/\1/p; s/^psql:[^ ]+ ERROR:  (.*)/ERROR \1/p'
PSQL="$P" bash tests/concurrency.sh
