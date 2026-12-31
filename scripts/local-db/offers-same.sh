#!/usr/bin/env bash
# No price moves: the two offers-read-once tests on stores of real size and of three times that size, as they are and with the rules switched
# on, Taager's figures moved, and look-alikes (offers-same/*.sql). Every price is made up. Run it after a change to how offers are read.
#   scripts/local-db/run.sh up && scripts/local-db/offers-same.sh [times ...]      (default: 1 3)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; PORT="${YAW_PGPORT:-54329}"; T="$(mktemp -d)"
p() { PGOPTIONS="-c client_min_messages=notice ${2:-}" psql -h 127.0.0.1 -p "$PORT" -U postgres -d "$1" -v ON_ERROR_STOP=1 -qAt "${@:3}"; }
names=(); trap 'for d in "${names[@]}"; do p postgres "" -c "drop database if exists $d" 2>/dev/null; done; rm -rf "$T"' EXIT
make() { p postgres "" -c "drop database if exists $1" 2>/dev/null; p postgres "" -c "create database $1 template $2"
  # As the live database: small sorting memory, no compiled queries.
  p postgres "" -c "alter database $1 set work_mem = '2184kB'" -c "alter database $1 set random_page_cost = 1.1" -c "alter database $1 set jit = off"; }
sizes=(${@:-1 3})
for k in "${sizes[@]}"; do
  names+=("same_$k"); make "same_$k" yawmiyati
  p "same_$k" "-c yaw.times=$k" -f "$HERE/load-real-size.sql" >/dev/null 2>&1; p "same_$k" "" -c analyze
  # A copy of its own for each kind of store, so that they work side by side.
  for v in rules taager lookalikes; do names+=("same_${k}_$v"); make "same_${k}_$v" "same_$k"; done
  for v in as-it-is rules taager lookalikes; do
    d="same_$k"; [ "$v" = as-it-is ] || d="same_${k}_$v"
    (for t in offers-read-once offers-read-once-day; do
      # The made-up change goes inside the test's own transaction, which is rolled back.
      { echo 'begin;'; [ "$v" = as-it-is ] || cat "$HERE/offers-same/$v.sql"; sed '0,/^begin;$/{/^begin;$/d}' "$HERE/../../docs/$t-test.sql"; } | p "$d" "" -f - 2>&1 | grep -E 'SAME|ERROR' | sed "s/^.*\(NOT THE SAME\|SAME\|ERROR\)/x$k $v: \1/" || true
    done >"$T/$k.$v.out") &
  done; wait
done
cat "$T"/*.out
if grep -q -v ': SAME:' "$T"/*.out || [ "$(cat "$T"/*.out | wc -l)" -ne $((20 * ${#sizes[@]})) ]; then echo "FAILED"; exit 1; fi
echo "PASSED: every row the same, ${#sizes[@]} size(s), 4 kinds of store"
