#!/usr/bin/env bash
# Reads lost orders back from the newest daily copy (scripts/backup/orders.sh). .github/workflows/order-back.yml.
#   order-back.sh look [order number]      says how many orders of the copy are missing in the database; changes nothing
#   order-back.sh put-back [order number]  puts them back with everything that belongs to them, in one step; an order that is there is never touched
# No message is sent and no order goes to the order site: the database's own steps for a new order do not run.
PREFIX=orders-; . "$(dirname "$0")/lib.sh"
MODE="${1:-look}"; ONE="${2:-}"; SOCK="$WORK/s"; DATA="$WORK/pg"
cleanup() { [ ! -d "$DATA" ] || "$PG/pg_ctl" -D "$DATA" -m immediate stop; }
[[ "$MODE" =~ ^(look|put-back)$ ]] || die "say look or put-back."
[[ "$ONE" =~ ^[A-Za-z0-9-]{0,40}$ ]] || die "that is not an order number."
STEP="reading the secrets"; need SUPABASE_DB_URL; check_passphrase; r2_setup

STEP="fetching the newest copy"
KEY="$(r2_list | tail -1)"; [ -n "$KEY" ] || die "there is no copy of the orders in the bucket yet."
aws s3api get-object --bucket "$BUCKET" --key "$KEY" "$WORK/b.gpg" 2>"$WORK/r2err" || r2_fail "fetch the copy"
d="${KEY#orders-}"; say "Newest copy: ${d:0:4}-${d:4:2}-${d:6:2} ${d:9:2}:${d:11:2} UTC."

STEP="opening it in a throw-away database"
mkdir "$SOCK"; "$PG/initdb" -D "$DATA" -U postgres --auth=trust -E UTF8 --locale=C.UTF-8
"$PG/pg_ctl" -D "$DATA" -l "$WORK/pg.log" -w -o "-c listen_addresses='' -c unix_socket_directories='$SOCK' -c fsync=off" start
own() { env -u PGPASSWORD -u PGPORT -u PGSSLMODE PGHOST="$SOCK" PGUSER=postgres PGDATABASE=postgres "$@"; }
decrypt "$WORK/b.gpg" | own "$PG/pg_restore" -d postgres --no-owner --no-acl --section=pre-data --section=data --exit-on-error || die "the copy is damaged, cannot be opened with this passphrase, or cannot be restored."

STEP="comparing with the database"; db_connect
# Everything goes through one connection and one step: all of it, or nothing.
{
  echo "\\set ON_ERROR_STOP 1"; echo "begin; set local lock_timeout = '10s'; set local statement_timeout = '60s';"
  while read -r t; do
    [ -n "$t" ] || continue
    COLS="$(own "$PG/psql" -XAtq -c "select string_agg(quote_ident(a.attname), ',' order by a.attnum) from pg_attribute a where a.attrelid = 'public.$t'::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''")"
    [ -n "$COLS" ] || die "a table is missing in the copy."
    own "$PG/psql" -XAtq -v ON_ERROR_STOP=1 -c "copy (select $COLS from public.$t) to stdout" >"$WORK/$t.rows"
    echo "create temp table b_$t on commit drop as select $COLS from public.$t limit 0;"; echo "\\copy b_$t ($COLS) from '$WORK/$t.rows'"; echo "$COLS" >"$WORK/$t.cols"
  done <"$HERE/order-tables.txt"
  echo "create temp table lost on commit drop as select b.store_code, b.order_number, b.connector_order_id from b_store_orders b where ('$ONE' = '' or b.order_number = '$ONE') and not exists (select 1 from public.store_orders o where (o.store_code, o.order_number) = (b.store_code, b.order_number));"
  echo "select 'copy=' || count(*) from b_store_orders where '$ONE' in ('', order_number); select 'lost=' || count(*) from lost;"
  if [ "$MODE" = put-back ]; then
    while read -r t; do
      [ -n "$t" ] || continue
      C="$(cat "$WORK/$t.cols")"; S="b.${C//,/,b.}"
      # An order belongs together by its number, at the order site by the site's own number, and a step of a case by its case.
      case "$t" in order_tracking | order_status_events | order_outcome_events) W="exists (select 1 from lost l where (l.store_code, l.connector_order_id) = (b.store_code, b.woo_order_id))" ;;
        support_case_events) W="exists (select 1 from b_support_cases c join lost l on (l.store_code, l.order_number) = (c.store_code, c.order_number) where c.id = b.case_id)" ;;
        order_quality_queue) W="exists (select 1 from lost l where (l.store_code, l.order_number) = (b.store_code, b.order_ref))" ;;
        *) W="exists (select 1 from lost l where (l.store_code, l.order_number) = (b.store_code, b.order_number))" ;; esac
      echo "alter table public.$t disable trigger user;"
      echo "with w as (insert into public.$t ($C) overriding system value select $S from b_$t b where $W on conflict do nothing returning 1) select '$([ "$t" = store_orders ] && echo back || echo more)=' || count(*) from w;"
      echo "alter table public.$t enable trigger user;"
    done <"$HERE/order-tables.txt"
    echo "commit;"
  else echo "rollback;"; fi
} >"$WORK/run.sql"
"$PG/psql" -XAtqw -f "$WORK/run.sql" >"$WORK/answer" 2>"$WORK/pgerr" || die "the database did not take it. Nothing was changed."
n() { awk -F= -v k="$1" '$1==k{s+=$2} END{print s+0}' "$WORK/answer"; }
say "Orders in the copy: $(num "$(n copy)"). Missing in the database: $(num "$(n lost)")."
[ "$MODE" = look ] || say "Put back: $(num "$(n back)") orders and $(num "$(n more)") rows that belong to them."
say "ORDER BACK DONE."
