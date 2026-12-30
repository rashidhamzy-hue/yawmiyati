#!/usr/bin/env bash
# One encrypted backup of the whole database into the private R2 bucket. Started by .github/workflows/database-backup.yml.
# The dump goes from pg_dump straight into the encryption: no readable copy is ever written, not even on the job's own disk.
# Old backups are removed only after a new one is stored and checked, so a broken backup never empties the bucket.
. "$(dirname "$0")/lib.sh"

STEP="reading the secrets"
need SUPABASE_DB_URL; check_passphrase; r2_setup
db_connect

STEP="copying and encrypting the database"
NAME="yawmiyati-$(date -u +%Y%m%dT%H%M%SZ).dump.gpg"; FILE="$WORK/$NAME"; T0=$SECONDS
# The encrypted safe copies of orders under way are deleted after 7 days at the latest; a backup is kept 14, so they stay out of it.
if ! "$PG/pg_dump" --exclude-table-data=public.order_copies --format=custom --compress=6 --no-password --lock-wait-timeout=60000 2>"$WORK/pgerr" | encrypt "$FILE"; then
  grep -qi 'permission denied' "$WORK/pgerr" && die "the database user may not read every table, so no backup was stored."
  die "the copy stopped before the end, so no backup was stored."
fi

STEP="checking the encrypted file before it is stored"
# Opens the file with the same passphrase, reads it to its last byte (a damaged or cut file fails) and its list of contents.
decrypt "$FILE" | { "$PG/pg_restore" --list >"$WORK/toc"; cat >/dev/null; }
while read -r t _; do [ -z "$t" ] || grep -qE " TABLE DATA ${t/./ } " "$WORK/toc" || die "a table that must be in the backup is not in it."; done <"$HERE/tables.txt"
TABLES="$(toc_tables)"
say "Copied and encrypted: $(num "$TABLES") tables, $(num $(($(stat -c %s "$FILE") / 1048576))) MB, $(num $((SECONDS - T0))) seconds."

STEP="storing the backup"
r2_store "$NAME" "$FILE"

STEP="noting the backup"
# The launch gate asks how old the last good copy is. A note that cannot be written never spoils a good backup.
"$PG/psql" -XAtqw -c "select public.backup_note('full', $(($(stat -c %s "$FILE") / 1048576)))" >/dev/null 2>&1 && say "Noted in the database." || say "The note in the database could not be written; the backup itself is good."

r2_trim
say "BACKUP DONE."
