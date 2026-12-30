#!/usr/bin/env bash
# One encrypted backup of the whole database into the private R2 bucket. Started by .github/workflows/database-backup.yml.
# The dump goes from pg_dump straight into the encryption: no readable copy is ever written, not even on the job's own disk.
# Old backups are removed only after a new one is stored and checked, so a broken backup never empties the bucket.
. "$(dirname "$0")/lib.sh"
PROJECT="${BACKUP_PROJECT:-skhtunkknshvolturqlm}"; KEEP_DAYS=14; KEEP_LEAST=3

STEP="reading the secrets"
need SUPABASE_DB_URL; check_passphrase; r2_setup
URL="${SUPABASE_DB_URL//[$'\r\n\t ']/}"
[[ "$URL" == *"[YOUR-PASSWORD]"* ]] && die "SUPABASE_DB_URL still says [YOUR-PASSWORD]. Put the database password there."
[[ "$URL" =~ ^postgres(ql)?://([^:/@]+):(.+)@([A-Za-z0-9.-]+):([0-9]+)/([A-Za-z0-9_-]+)(\?.*)?$ ]] || die "SUPABASE_DB_URL is not a full Postgres address."
PGUSER="${BASH_REMATCH[2]}"; PASS="${BASH_REMATCH[3]}"; PGHOST="${BASH_REMATCH[4]}"; PGPORT="${BASH_REMATCH[5]}"; PGDATABASE="${BASH_REMATCH[6]}"
[[ "$PGHOST" == db.*.supabase.co ]] && die "SUPABASE_DB_URL is the direct address, which GitHub's machines cannot reach. Copy the Session pooler address."
[ "$PGPORT" = 6543 ] && die "SUPABASE_DB_URL is the Transaction pooler (port 6543). Copy the Session pooler address (port 5432)."
[ "$PGUSER" = "postgres.$PROJECT" ] || die "SUPABASE_DB_URL is not the Session pooler address of the Yawmiyati project."
[[ "$PASS" == "["*"]" ]] && die "the password in SUPABASE_DB_URL still has square brackets around it. Remove them."
if [[ "$PASS" == *%* && ! "$PASS" =~ %([^0-9A-Fa-f]|.[^0-9A-Fa-f]|.?$) ]]; then t="${PASS//\\/\\\\}"; printf -v PASS '%b' "${t//%/\\x}"; fi
export PGUSER PGHOST PGPORT PGDATABASE PGPASSWORD="$PASS" PGSSLMODE="${BACKUP_SSLMODE:-require}" PGCONNECT_TIMEOUT=20 PGAPPNAME=yawmiyati-backup

STEP="connecting to the database"
if ! V="$("$PG/psql" -XAtw -c 'show server_version_num' 2>"$WORK/pgerr")"; then
  if grep -qiE 'password|SASL|authentication' "$WORK/pgerr"; then die "the database refused the password in SUPABASE_DB_URL."
  elif grep -qiE 'tenant|not found' "$WORK/pgerr"; then die "the pooler does not know this project. Copy the Session pooler address again."
  elif grep -qiE 'timeout|refused|unreachable|resolve|translate|route' "$WORK/pgerr"; then die "the database cannot be reached."
  elif grep -qiE 'restricted|egress|quota|paused' "$WORK/pgerr"; then die "Supabase has restricted the project (allowance used up or paused)."
  else die "the database did not accept the connection."; fi
fi
C="$("$PG/pg_dump" --version | grep -oE '[0-9]+' | head -1)"
[ "$((V / 10000))" -le "$C" ] || die "the database is newer than the backup tool: raise the PostgreSQL version in the two backup workflows."
say "Connected. Database version $(num $((V / 10000)))."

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
aws s3api put-object --bucket "$BUCKET" --key "$NAME" --body "$FILE" --content-type application/octet-stream 2>"$WORK/r2err" || r2_fail "store the backup"
E="$(aws s3api head-object --bucket "$BUCKET" --key "$NAME" --query '[ContentLength,ETag]' --output text 2>"$WORK/r2err")" || r2_fail "check the stored backup"
[ "$(tr -d '"\t ' <<<"$E")" = "$(stat -c %s "$FILE")$(md5sum "$FILE" | cut -d' ' -f1)" ] || die "the stored backup is not the same as the file that was sent."
say "Stored in the private bucket and compared with the original: the same."

STEP="noting the backup"
# The launch gate asks how old the last good copy is. A note that cannot be written never spoils a good backup.
"$PG/psql" -XAtqw -c "select public.backup_note('full', $(($(stat -c %s "$FILE") / 1048576)))" >/dev/null 2>&1 && say "Noted in the database." || say "The note in the database could not be written; the backup itself is good."

STEP="removing backups older than $KEEP_DAYS days"
LIMIT="$(date -u -d "$KEEP_DAYS days ago" +%Y%m%dT%H%M%SZ)"; r2_list >"$WORK/all"; GONE=0
while read -r k; do
  d="${k#yawmiyati-}"; d="${d%.dump.gpg}"
  [[ "$d" < "$LIMIT" ]] || continue
  aws s3api delete-object --bucket "$BUCKET" --key "$k" 2>"$WORK/r2err" || r2_fail "remove an old backup"
  GONE=$((GONE + 1))
done < <(head -n -"$KEEP_LEAST" "$WORK/all")
say "Backups kept: $(num $(($(wc -l <"$WORK/all") - GONE))). Older than $KEEP_DAYS days and removed: $(num "$GONE")."
say "BACKUP DONE."
