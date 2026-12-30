#!/usr/bin/env bash
# The daily copy of the order tables alone, encrypted, in the same private bucket, 14 days. Only when something in them is new since the last one.
# Started by .github/workflows/orders-copy.yml. Names, phones and addresses are not in these tables; the sealed safe copies (order_copies) stay out, because they
# are deleted after 7 days at the latest.
PREFIX=orders-; . "$(dirname "$0")/lib.sh"
STEP="reading the secrets"; need SUPABASE_DB_URL; check_passphrase; r2_setup
db_connect
ask() { "$PG/psql" -XAtqw -v ON_ERROR_STOP=1 -c "$1" 2>"$WORK/pgerr"; }

STEP="looking whether an order is new"
MARK="$(ask 'select coalesce(public.orders_copy_mark(), $$none$$)')" || die "the database could not say whether an order is new."
[ "$MARK" != none ] || { say "There is no order yet. Nothing to copy."; exit 0; }
LAST="$(ask "select coalesce((select b.mark from public.backup_runs b where b.kind = 'orders' order by b.id desc limit 1), '')")" || die "the database could not say when the last copy was made."
if [ "$MARK" = "$LAST" ] && [ -n "$(r2_list)" ]; then say "Nothing new in the order tables since the last copy. No copy today."; exit 0; fi

STEP="copying and encrypting the order tables"
NAME="orders-$(date -u +%Y%m%dT%H%M%SZ).dump.gpg"; FILE="$WORK/$NAME"; ARGS=()
while read -r t; do [ -z "$t" ] || ARGS+=(--table="public.$t"); done <"$HERE/order-tables.txt"
"$PG/pg_dump" "${ARGS[@]}" --strict-names --format=custom --compress=6 --no-password --lock-wait-timeout=60000 2>"$WORK/pgerr" | encrypt "$FILE" || die "the copy stopped before the end, so nothing was stored."
decrypt "$FILE" | { "$PG/pg_restore" --list >"$WORK/toc"; cat >/dev/null; }
while read -r t; do [ -z "$t" ] || grep -qE " TABLE DATA public $t " "$WORK/toc" || die "a table that must be in the copy is not in it."; done <"$HERE/order-tables.txt"
say "Copied and encrypted: $(num "$(toc_tables)") order tables, $(num $(($(stat -c %s "$FILE") / 1024 + 1))) KB."

STEP="storing the copy"; r2_store "$NAME" "$FILE"
STEP="noting the copy"
ask "select public.backup_note('orders', round($(stat -c %s "$FILE") / 1048576.0, 2), '$MARK')" && say "Noted in the database." || die "the copy is stored, but the note in the database could not be written."
r2_trim
say "ORDER COPY DONE."
