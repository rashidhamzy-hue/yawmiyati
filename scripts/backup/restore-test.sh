#!/usr/bin/env bash
# Restores the newest backup into a throw-away PostgreSQL inside this job and prints counts only. .github/workflows/backup-restore-test.yml.
# It never connects to Supabase, and the throw-away database listens on no network address. Needs install-stubs.sh to have run.
. "$(dirname "$0")/lib.sh"
SOCK="$WORK/s"; DATA="$WORK/pg"
cleanup() { [ ! -d "$DATA" ] || "$PG/pg_ctl" -D "$DATA" -m immediate stop; }

STEP="reading the secrets"; check_passphrase; r2_setup
STEP="fetching the newest backup"
KEY="$(r2_list | tail -1)"
[ -n "$KEY" ] || die "there is no backup in the bucket yet. Run \"Database backup\" first."
d="${KEY#yawmiyati-}"
AGE=$((($(date -u +%s) - $(date -u -d "${d:0:4}-${d:4:2}-${d:6:2} ${d:9:2}:${d:11:2}:${d:13:2}" +%s)) / 3600))
aws s3api get-object --bucket "$BUCKET" --key "$KEY" "$WORK/b.gpg" 2>"$WORK/r2err" || r2_fail "fetch the backup"
say "Newest backup: ${KEY:10:4}-${KEY:14:2}-${KEY:16:2} ${KEY:19:2}:${KEY:21:2} UTC, $(num "$AGE") hours old, $(num $(($(stat -c %s "$WORK/b.gpg") / 1048576))) MB."

STEP="opening the backup"
decrypt "$WORK/b.gpg" 2>"$WORK/gpgerr" | { "$PG/pg_restore" --list >"$WORK/toc"; cat >/dev/null; } || {
  grep -qi 'bad session key\|bad passphrase' "$WORK/gpgerr" && die "BACKUP_PASSPHRASE does not open this backup."
  die "the backup is damaged or cannot be opened."; }

STEP="starting the throw-away database"
mkdir "$SOCK"
"$PG/initdb" -D "$DATA" -U postgres --auth=trust -E UTF8 --locale=C.UTF-8
"$PG/pg_ctl" -D "$DATA" -l "$WORK/pg.log" -w -o "-c listen_addresses='' -c unix_socket_directories='$SOCK' -c fsync=off -c autovacuum=off -c max_wal_size=4GB" start
export PGHOST="$SOCK" PGUSER=postgres; unset PGPASSWORD PGPORT PGSERVICE
"$PG/psql" -Xqd postgres -v ON_ERROR_STOP=1 -f "$HERE/restore-roles.sql"
"$PG/createdb" -T template0 restored; export PGDATABASE=restored

STEP="restoring"
T0=$SECONDS; RC=0
decrypt "$WORK/b.gpg" | LC_ALL=C "$PG/pg_restore" -d restored 2>"$WORK/rerr" || RC=$?
# A refused GRANT or COMMENT on one of Supabase's own extensions loses no data and is only counted. Every other refusal fails the test.
awk '/^pg_restore: from TOC entry /{k=$0; sub(/^pg_restore: from TOC entry [0-9]+; [0-9]+ [0-9]+ /,"",k)}
  /^pg_restore: error: /{ if($0 ~ /could not execute query/ && k ~ /^(ACL|DEFAULT ACL|COMMENT) /) soft++; else hard++ }
  /^pg_restore: warning: errors ignored/{next}
  END{print soft+0, hard+0}' "$WORK/rerr" >"$WORK/counts"
read -r SOFT HARD <"$WORK/counts"
[ "$HARD" = 0 ] || die "$(num "$HARD") parts of the backup could not be restored."
[ "$RC" = 0 ] || [ "$SOFT" -gt 0 ] || die "the restore stopped before the end."

STEP="counting"
q() { "$PG/psql" -XAtq -v ON_ERROR_STOP=1 -c "$1"; }
HAVE="$(q "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind in ('r','p') and n.nspname not in ('pg_catalog','information_schema','pg_toast') and not exists (select 1 from pg_depend d where d.classid='pg_class'::regclass and d.objid=c.oid and d.deptype='e')")"
WANT="$(toc_tables)"
say "Restored in $(num $((SECONDS - T0))) seconds. Tables in the backup: $(num "$WANT"). Tables restored: $(num "$HAVE")."
say "Permission or comment lines of Supabase's own extensions skipped: $(num "$SOFT")."
[ "$HAVE" = "$WANT" ] && [ "$HAVE" -gt 0 ] || die "the number of tables is not the same."
EMPTY=0
while read -r t _; do
  [ -n "$t" ] || continue
  n="$(q "select count(*) from $t")"; say "  $t: $(num "$n") rows"
  [ "$n" -gt 0 ] || EMPTY=$((EMPTY + 1))
done <"$HERE/tables.txt"
[ "$EMPTY" = 0 ] || die "$(num "$EMPTY") of these tables came back empty."
for t in store_orders customer_records order_lines; do [ "$(q "select to_regclass('public.$t') is not null")" = t ] || die "an order table is missing."; done
say "Order and customer tables: present (their row counts are not printed, this log is public)."
say "RESTORE TEST PASSED."
