#!/usr/bin/env bash
# Every undo of the "no order is ever lost" migrations (docs/handoff/undo/), tried for real on throw-away databases:
#   1. the newest database, with all undos applied newest first, is the same as a database built only up to before the first of these migrations;
#   0. an undo that would take a newer repair away, or break what was built on it, refuses when it is used alone (session K: recalled products came back on sale);
#   2. after that, the migrations go in again without an error, and the database is the same as the newest one.
# "The same": every function's text and rights, every table, column, constraint, index, trigger, table right and scheduled job.
#   scripts/local-db/run.sh up && scripts/local-db/undo-test.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$HERE/../.."; PORT="${YAW_PGPORT:-54329}"; OLD_PORT=54339; T="$(mktemp -d)"
export PGOPTIONS="-c client_min_messages=warning"
# migration time : undo file. Oldest first.
PAIRS=(20270111090000:order-safe-copy-undo 20270111100000:order-send-again-undo 20270111110000:orders-not-sent-undo 20270111120000:shared-connection-undo 20270111130000:held-no-stock-undo 20270111140000:copy-stays-gone-undo 20270112090000:held-files-undo 20270112100000:one-rate-undo 20270112110000:calendar-undo 20270112120000:quantity-and-lists-undo 20270112130000:page-figures-undo 20270112140000:state-report-undo 20270113090000:whole-sets-undo 20270113100000:watch-undo 20270113101000:watch-on-undo 20270113110000:gone-and-slow-undo 20270114090000:launch-gate-undo 20270115090000:big-stop-undo 20270116090000:recall-undo 20270117090000:order-copy-daily-undo 20270118090000:message-limits-undo 20270119090000:customer-record-undo 20270119100000:customer-consent-undo 20270119110000:customer-take-back-undo 20270120090000:customer-emptying-undo 20270120100000:customer-page-undo 20270120110000:refused-patterns-undo 20270120120000:ad-lists-undo 20270121090000:customer-reminders-undo 20270123120000:second-try-undo 20270123130000:call-done-later-undo 20270123150000:next-try-answers-undo 20270124090000:catalogue-pause-undo 20270124092000:pause-stock-undo 20270125090000:helper-one-dollar-undo 20270125100000:helper-learns-undo 20270125110000:held-second-yes-undo 20270127090000:case-mails-undo 20270128090000:offers-read-once-undo 20270128100000:night-time-warning-undo 20270128110000:tent-17607-undo 20270129090000:file-after-a-pause-undo 20270129100000:strangers-close-nothing-undo 20270129110000:day-cap-told-once-undo 20270129120000:waiting-order-known-undo 20270129130000:texts-of-session-j-undo 20270129140000:held-orders-in-copy-undo 20270130090000:test-orders-whole-undo 20270130100000:quiet-opening-undo 20270130110000:one-sender-undo 20270131090000:sync-rhythm-undo 20270131100000:fresh-before-sending-undo 20270131110000:gone-and-visits-undo 20270131120000:quiet-mode-undo 20270201090000:two-comparisons-undo 20270201100000:smart-finished-undo 20270201110000:public-row-facts-undo 20270201120000:pages-of-session-m2-undo 20270202090000:first-alignment-brake-undo 20270202100000:right-products-first-undo 20270203090000:customer-standing-undo 20270203100000:master-core-undo 20270203110000:master-learns-undo 20270203120000:master-day-undo 20270203130000:master-model-undo 20270203140000:analytics-out-undo 20270204090000:master-exam-undo 20270205090000:master-exam-rule-undo 20270206090000:ad-levels-undo 20270206100000:page-facts-six-undo 20270206110000:ad-plan-undo 20270206120000:sales-back-undo 20270206130000:social-week-undo 20270206140000:feed-words-undo)
p() { psql -h 127.0.0.1 -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
cat >"$T/shape.sql" <<'S'
select 'function ' || p.oid::regprocedure || ' ' || md5(pg_get_functiondef(p.oid)) || ' ' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x), '') from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') order by 1;
select 'column ' || c.table_name || '.' || c.column_name || ' ' || c.data_type || ' ' || c.is_nullable || ' ' || coalesce(c.column_default, '') from information_schema.columns c where c.table_schema = 'public' order by 1;
select 'constraint ' || x.conrelid::regclass || ' ' || x.conname || ' ' || pg_get_constraintdef(x.oid) from pg_constraint x where x.connamespace = 'public'::regnamespace order by 1;
select 'index ' || i.indexdef from pg_indexes i where i.schemaname = 'public' order by 1;
select 'trigger ' || t.tgrelid::regclass || ' ' || pg_get_triggerdef(t.oid) from pg_trigger t where not t.tgisinternal order by 1;
select 'table ' || c.relname || ' ' || c.relrowsecurity || ' ' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(c.relacl) x), '') from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'S') order by 1;
select 'job ' || j.jobname || ' ' || j.schedule || ' ' || j.command from cron.job j order by 1;
S
shape() { psql -h 127.0.0.1 -p "$1" -U postgres -d "$2" -v ON_ERROR_STOP=1 -At -f "$T/shape.sql"; }
# YAW_KEEP=1 keeps the "before" database for the next run on this machine (building it takes most of the time).
trap '[ -n "${YAW_KEEP:-}" ] || YAW_PGDATA=/tmp/yawmiyati-pg-before YAW_PGPORT=$OLD_PORT "$HERE/run.sh" down >/dev/null; p -d postgres -c "drop database if exists undo_test"; rm -rf "$T"' EXIT
p -d postgres -c "drop database if exists undo_test"; p -d postgres -c "create database undo_test template yawmiyati"
YAW_BEFORE="${PAIRS[0]%%:*}" YAW_PGDATA=/tmp/yawmiyati-pg-before YAW_PGPORT=$OLD_PORT "$HERE/run.sh" up >/dev/null
shape "$PORT" undo_test >"$T/new"; shape "$OLD_PORT" yawmiyati >"$T/old"
cmp -s "$T/new" "$T/old" && { echo "FAILED: the migrations change nothing?"; exit 1; }
# Alone, on the newest database: each of these must stop, and a file runs in one step, so nothing of it stays.
ALONE=(undo/held-files undo/catalogue-pause undo/shared-connection undo/quantity-and-lists undo/order-safe-copy undo/order-send-again undo/customer-consent undo/customer-take-back stock-control)
for x in "${ALONE[@]}"; do
  if p -d undo_test -1 -f "$ROOT/docs/handoff/$x-undo.sql" >/dev/null 2>"$T/e"; then echo "FAILED: $x-undo.sql runs alone and takes newer repairs away"; exit 1; fi
  grep -q "undo " "$T/e" || { echo "FAILED: $x-undo.sql stops without saying what to undo first"; cat "$T/e"; exit 1; }
done
for ((i = ${#PAIRS[@]} - 1; i >= 0; i--)); do p -d undo_test -1 -f "$ROOT/docs/handoff/undo/${PAIRS[i]##*:}.sql" >/dev/null; done
shape "$PORT" undo_test >"$T/undone"
diff "$T/old" "$T/undone" >"$T/d" || { echo "FAILED: after the undo these differ (< before, > after the undo)"; cut -c1-220 "$T/d" | head -20; exit 1; }
for x in "${PAIRS[@]}"; do sed -E 's/create extension if not exists (pg_cron|pg_net|supabase_vault)[^;]*;//I' "$ROOT"/supabase/migrations/"${x%%:*}"_*.sql | p -d undo_test -1 -f - >/dev/null; done
shape "$PORT" undo_test >"$T/again"
diff "$T/new" "$T/again" >"$T/d" || { echo "FAILED: applied again, these differ"; cut -c1-220 "$T/d" | head -20; exit 1; }
echo "PASSED: ${#PAIRS[@]} undo file(s), back and forth, $(wc -l <"$T/new") things compared"
