#!/usr/bin/env bash
# One lost order is read back (docs/handoff/DATABASE-BACKUP.md): on a copy of the practice database with all its migrations, with a stand-in for the bucket.
#   scripts/local-db/run.sh up, then scripts/backup/order-back-test.sh      made-up orders only; the practice database itself is not touched
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; PORT="${YAW_PGPORT:-54329}"; S3="$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')"; DB=order_back_test
if [ "$(id -u)" = 0 ]; then exec su postgres -s /bin/bash -c "PATH='$PATH' YAW_PGPORT='$PORT' bash '$HERE/order-back-test.sh'"; fi
for x in aws gpg python3; do command -v "$x" >/dev/null || { echo "missing: $x"; exit 2; }; done
V="$(psql -XAtqh 127.0.0.1 -p "$PORT" -U postgres -c 'show server_version_num')"; export PG_BIN="/usr/lib/postgresql/$((V / 10000))/bin"; T="$(mktemp -d /tmp/yaw-obt.XXXXXX)"; R2=""
root() { psql -Xq -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$PORT" -U postgres "$@"; }
stop() { [ -z "$R2" ] || kill "$R2" 2>/dev/null || true; root -d postgres -c "drop database if exists $DB" -c 'drop role if exists "postgres.obtest"' 2>/dev/null || true; rm -rf "$T"; }; trap stop EXIT
ok() { echo "  ok: $*"; }; bad() { echo "  NOT OK: $*"; exit 1; }
root -d postgres -c "drop database if exists $DB" -c 'drop role if exists "postgres.obtest"' -c "create role \"postgres.obtest\" superuser login password 'CANARYpw12'" -c "create database $DB template yawmiyati"
mkdir -p "$T/r2/yawmiyati-backups" "$T/run"; python3 "$HERE/fake-r2.py" "$S3" "$T/r2" & R2=$!; for _ in $(seq 40); do (exec 3<>"/dev/tcp/127.0.0.1/$S3") 2>/dev/null && break; sleep 0.25; done
export BACKUP_SELFTEST=1 BACKUP_PROJECT=obtest BACKUP_SSLMODE=disable BACKUP_PASSPHRASE=CANARYpassphrase0123456789 R2_BACKUP_ENDPOINT="http://127.0.0.1:$S3" R2_BACKUP_ACCESS_KEY_ID=CANARYk R2_BACKUP_SECRET_ACCESS_KEY=CANARYs
export SUPABASE_DB_URL="postgresql://postgres.obtest:CANARYpw12@127.0.0.1:$PORT/$DB" RUNNER_TEMP="$T/run"
q() { root -d "$DB" -At -c "$1"; }
run() { local want="$1"; shift; "$@" >"$T/out" 2>&1 || { sed 's/^/    /' "$T/out"; bad "$*"; }; cat "$T/out" >>"$T/all"; grep -qF "$want" "$T/out" || { sed 's/^/    /' "$T/out"; bad "not said: $want"; }; [ -z "$(ls -A "$T/run")" ] || bad "files left on the disk"; ok "$want"; }
B="$T/r2/yawmiyati-backups"
q "truncate public.store_orders, public.order_tracking, public.order_status_events, public.order_outcome_events, public.stock_holds, public.stock_unfilled, public.taager_order_charges, public.support_cases, public.order_ratings cascade; truncate public.order_copies"
run "There is no order yet. Nothing to copy." "$HERE/orders.sh"; [ -z "$(ls "$B")" ] || bad "a copy of nothing"
q "insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, connector_order_id, created_at)
  select 'sa', 'SA-OB-' || i, gen_random_uuid(), 'sent', 'allow', 100, 10, 110, '[{\"sku\":\"X\",\"slug\":\"x\",\"quantity\":2,\"total_minor\":100}]', md5(i::text) || md5(i::text), repeat('b', 64), 7000 + i, now() - interval '2 days' from generate_series(1, 3) i;
 insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at) select 'sa', 7000 + i, (7000 + i)::text, 'shipped', now(), now() from generate_series(1, 3) i;
 insert into public.stock_holds(store_code, order_number, sku, pieces) select 'sa', 'SA-OB-' || i, 'X', 2 from generate_series(1, 3) i on conflict do nothing;
 insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, summary) values ('sa', 'SA-OB-2', repeat('c', 64), array['odd_name'], '{}');
 insert into public.order_copies(store_code, order_number, box, delete_after) values ('sa', 'SA-OB-1', 'v1.00000000.' || repeat('a', 16) || '.' || repeat('b', 40), now() + interval '7 days') on conflict do nothing" >/dev/null
[ "$(q "select public.orders_copy_watch(now()); select count(*) from public.owner_channel_problems where kind = 'orders_copy' and closed_at is null and opened_at is not null")" = 1 ] || [ "$(q "select count(*) from public.owner_channel_problems where kind = 'orders_copy' and closed_at is null and opened_at is not null")" = 1 ] || bad "no alarm for an order two days old in no copy"
ok "an order two days old that is in no copy is an alarm"
run "ORDER COPY DONE." "$HERE/orders.sh"; sed 's/^/    | /' "$T/out"
q "select public.orders_copy_watch(now())" >/dev/null; [ "$(q "select count(*) from public.owner_channel_problems where kind = 'orders_copy' and closed_at is null and opened_at is not null")" = 0 ] || bad "the alarm stays"; ok "the alarm closes by itself"
run "Nothing new in the order tables since the last copy. No copy today." "$HERE/orders.sh"; [ "$(ls "$B" | wc -l)" = 1 ] || bad "a second copy of the same"
F="$B/$(ls "$B")"; grep -qaE 'SA-OB|PGDMP' "$F" && bad "readable data in the stored file"
gpg --batch --quiet --pinentry-mode loopback --passphrase "$BACKUP_PASSPHRASE" -d "$F" 2>/dev/null | "$PG_BIN/pg_restore" --list >"$T/toc"; grep -q order_copies "$T/toc" && bad "the sealed names and phones are in the copy"; ok "encrypted; the sealed names and phones are not in it"
run "Missing in the database: 0." "$HERE/order-back.sh" look
WAS="$(q "select md5(string_agg(o::text, '|' order by o.order_number)) from public.store_orders o")"; HOLD="$(q "select count(*) from public.stock_holds where order_number like 'SA-OB-%'")"; SENT="$(q 'select count(*) from public.owner_order_alerts')"
# One order is lost with everything that belongs to it, a second one goes on in the meantime.
q "delete from public.stock_holds where order_number = 'SA-OB-2'; delete from public.order_tracking where woo_order_id = 7002; delete from public.order_quality_queue where order_ref = 'SA-OB-2'; delete from public.store_orders where order_number = 'SA-OB-2'" >/dev/null
run "Orders in the copy: 3. Missing in the database: 1." "$HERE/order-back.sh" look; [ "$(q "select count(*) from public.store_orders where order_number = 'SA-OB-2'")" = 0 ] || bad "looking changed something"
run "Missing in the database: 0." "$HERE/order-back.sh" put-back SA-OB-1
run "Put back: 1 orders" "$HERE/order-back.sh" put-back SA-OB-2; sed 's/^/    | /' "$T/out"
[ "$(q "select md5(string_agg(o::text, '|' order by o.order_number)) from public.store_orders o")" = "$WAS" ] || bad "the order is not the same as before"
[ "$(q "select count(*) from public.stock_holds where order_number like 'SA-OB-%'")" = "$HOLD" ] && [ "$(q "select status from public.order_tracking where woo_order_id = 7002")" = shipped ] || bad "its stock or its state is missing"
[ "$(q "select count(*) from public.order_quality_queue where order_ref = 'SA-OB-2' and status = 'waiting'")" = 1 ] || bad "a held order came back without its line in the list of held orders"
[ "$(q 'select count(*) from public.owner_order_alerts')" = "$SENT" ] || bad "a message went out for an old order"
[ "$(q "select count(*) from pg_trigger where not tgisinternal and tgenabled = 'D' and tgrelid = 'public.store_orders'::regclass")" = 0 ] || bad "the table's own steps stayed off"
ok "the lost order is back, letter for letter, with its stock and its state; no message went out"
q "insert into public.stock_holds(store_code, order_number, sku, pieces) values ('sa', 'SA-OB-3', 'Y', 1)" >/dev/null; sleep 1; run "ORDER COPY DONE." "$HERE/orders.sh"; [ "$(ls "$B" | wc -l)" = 2 ] || bad "something new was not copied"; ok "one new row, one new copy"
"$HERE/order-back.sh" put-back "x'; drop" >"$T/out" 2>&1 && bad "a strange order number"; grep -q "not an order number" "$T/out" || bad "strange order number"; ok "a strange order number is refused"
grep -qE 'CANARY|SA-OB|PGDMP|COPY public' "$T/all" && bad "something private in the log"; ok "nothing private in $(wc -l <"$T/all") printed lines"
echo "ALL PASSED"
