#!/usr/bin/env bash
# Proves the backup and the restore test on made-up data, and that nothing private can reach a log. No real secret, no real database.
#   scripts/backup/test.sh      needs PostgreSQL 17, gpg, aws and python3; install-stubs.sh first
# Known words are planted in the data and in every secret; then every line the scripts print, in success and in eleven kinds of
# failure, is searched for them (plain, base64, hex, percent-encoded). The stored file and what is left on the disk are searched too.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"
if [ "$(id -u)" = 0 ]; then exec su postgres -s /bin/bash -c "PATH='$PATH' bash '$HERE/test.sh'"; fi
for x in aws gpg node python3; do command -v "$x" >/dev/null || { echo "missing: $x"; exit 2; }; done
PG="${PG_BIN:-/usr/lib/postgresql/17/bin}"; T="$(mktemp -d /tmp/yaw-btest.XXXXXX)"; PORT=54417; S3=54418; BAD=54419
PIDS=(); stop() { for p in "${PIDS[@]}"; do kill "$p" 2>/dev/null || true; done; "$PG/pg_ctl" -D "$T/src" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$T"; }; trap stop EXIT
ok() { echo "  ok: $*"; }; bad() { echo "  NOT OK: $*"; exit 1; }

echo "1. The workflow files"
W="$ROOT/.github/workflows"
for f in database-backup.yml backup-restore-test.yml orders-copy.yml order-back.yml; do
  grep -qE 'upload-artifact|actions/cache|STEP_SUMMARY|set -x|pull_request|ACTIONS_STEP_DEBUG|\btee\b|continue-on-error' "$W/$f" && bad "$f has a way out for data"
  [ "$(grep -oE 'uses: .*' "$W/$f" | sort -u)" = "uses: actions/checkout@v4" ] || bad "$f uses an outside action"
  grep -E 'secrets\.' "$W/$f" | grep -vqE '^ +[A-Z0-9_]+: \$\{\{ secrets\.[A-Z0-9_]+ \}\}$' && bad "$f uses a secret outside env"
  grep -q "github.ref == 'refs/heads/main'" "$W/$f" || bad "$f may run from another branch"
done
grep -q 'SUPABASE' "$W/backup-restore-test.yml" && bad "the restore test knows the real database"
ok "no artifact, cache or summary; secrets only as env; main only; the restore test has no way to Supabase"

echo "2. Which days"
node --input-type=module -e "
import {decide as d} from '$HERE/plan-gate.mjs';
// Every day of 2027 and 2028 (a leap year), at the time the schedule runs and at both ends of the day.
let n=0;
for(let t=Date.UTC(2027,0,1);t<Date.UTC(2029,0,1);t+=864e5)for(const at of [0,19020e3,864e5-1]){
 const x=new Date(t+at),iso=x.toISOString(),monthly=['01','15'].includes(iso.slice(8,10)),weekly=['Mon','Thu'].includes(x.toUTCString().slice(0,3));
 for(const p of ['free',null])if(d('schedule',p,x)!==monthly)throw Error('free '+iso);
 for(const p of ['pro','team','enterprise'])if(d('schedule',p,x)!==weekly)throw Error('paid '+iso);
 for(const p of ['free','pro',null])if(d('workflow_dispatch',p,x)!==true)throw Error('by hand '+iso);
 if(d('schedule','free',x))n++;
}
if(n!==24*2*3)throw Error('not twice a month')" || bad "plan rule"
ok "Free or unknown plan: the 1st and the 15th; paid plan: Monday and Thursday; by hand: always"

DBPW='CANARYdbpw%zz@x:9/Q'; export BACKUP_PASSPHRASE='CANARYpassphrase0123456789abcdef' R2_BACKUP_ACCESS_KEY_ID='CANARYkeyid' R2_BACKUP_SECRET_ACCESS_KEY='CANARYkeysecret'
export BACKUP_SELFTEST=1 BACKUP_PROJECT=selftest BACKUP_SSLMODE=disable R2_BACKUP_ENDPOINT="http://127.0.0.1:$S3" SUPABASE_DB_URL="postgresql://postgres.selftest:$DBPW@127.0.0.1:$PORT/shop"
export RUNNER_TEMP="$T/run"; mkdir "$RUNNER_TEMP"
CANARIES=(CANARYdbpw CANARYpassphrase CANARYkeyid CANARYkeysecret CANARYname CANARYphone CANARYcost CANARYcron)

echo "3. A made-up shop shaped like Supabase"
"$PG/initdb" -D "$T/src" -U postgres --auth-local=trust --auth-host=scram-sha-256 -E UTF8 --locale=C.UTF-8 >/dev/null
"$PG/pg_ctl" -D "$T/src" -l "$T/src.log" -w -o "-c listen_addresses=127.0.0.1 -p $PORT -c unix_socket_directories=$T -c fsync=off" start >/dev/null
sq() { "$PG/psql" -Xq -v ON_ERROR_STOP=1 -h "$T" -p "$PORT" -U postgres "$@"; }
sq -f "$HERE/restore-roles.sql"; sq -c "create role \"postgres.selftest\" superuser login password '$DBPW'" -c "create role \"postgres.weak\" login password 'weak'" -c 'create database shop'
make_shop() {
  sq -d shop <<'S'
create schema extensions; create schema auth authorization supabase_admin; create schema storage authorization supabase_admin; create schema supabase_migrations;
create extension pgcrypto schema extensions; create extension pg_cron; create extension pg_net; create extension supabase_vault; create extension pg_stat_statements schema extensions;
create table auth.users(id uuid primary key default gen_random_uuid(), email text); alter table auth.users owner to supabase_auth_admin;
create table storage.objects(id uuid primary key default gen_random_uuid(), name text); alter table storage.objects owner to supabase_storage_admin;
insert into cron.job(schedule,command,jobname) values('* * * * *','select ''CANARYcron''','j'); insert into vault.secrets(name,secret) values('k','CANARYkeysecret-in-vault');
alter table cron.job enable row level security; create policy cron_job_policy on cron.job using (username = current_user);
grant usage on schema net, cron to postgres with grant option; grant execute on function net.http_get(text,jsonb,jsonb,integer) to anon;
create table public.store_orders(id bigserial primary key, name text, phone text); create table public.customer_records(id int, name text); create table public.order_lines(id int);
insert into public.store_orders(name,phone) select 'CANARYname '||i,'CANARYphone '||i from generate_series(1,500) i;
create function public.touch() returns event_trigger language plpgsql as 'begin end'; create event trigger ddl_watch on ddl_command_end execute function public.touch(); alter event trigger ddl_watch owner to supabase_admin;
create publication supabase_realtime; alter default privileges for role supabase_admin in schema public grant all on tables to anon;
create table public.part(id int, d date) partition by range(d); create table public.part_1 partition of public.part for values from ('2026-01-01') to ('2027-01-01');
S
  sq -d shop -c "create table public.order_copies(box text); insert into public.order_copies values ('CANARYbox')"
  i=0; while read -r t _; do i=$((i + 1)); sq -d shop -c "create table $t(id int primary key, x text); insert into $t select g,'CANARYcost '||g from generate_series(1,$((i * 7))) g; alter table $t enable row level security; create policy p on $t for select to anon using (id>0)"; done <"$HERE/tables.txt"
}
make_shop
B="$T/r2/yawmiyati-backups"; mkdir -p "$B"
python3 "$HERE/fake-r2.py" "$BAD" & PIDS+=($!)
python3 "$HERE/fake-r2.py" "$S3" "$T/r2" & PIDS+=($!)
for p in "$S3" "$BAD"; do for _ in $(seq 60); do (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null && break; sleep 0.25; done; done
D() { date -u -d "$1 days ago" +%Y%m%dT%H%M%SZ; }
for n in "yawmiyati-$(D 40)" "yawmiyati-$(D 15)" "yawmiyati-$(D 13)" "yawmiyati-$(D 1)"; do echo old >"$B/$n.dump.gpg"; done
echo old >"$B/yawmiyati-notes.txt"
ok "ready"

run() { # name, expected (0|1), expected words, command...
  local name="$1" want="$2" words="$3" code=0; shift 3
  "$@" >"$T/out" 2>&1 || code=$?; cat "$T/out" >>"$T/all"
  { [ "$code" = 0 ] && [ "$want" = 0 ]; } || { [ "$code" != 0 ] && [ "$want" = 1 ]; } || { sed 's/^/    /' "$T/out"; bad "$name: ended with $code"; }
  grep -qF "$words" "$T/out" || { sed 's/^/    /' "$T/out"; bad "$name: not the expected sentence"; }
  [ -z "$(ls -A "$RUNNER_TEMP")" ] || bad "$name: left files on the disk"
  ok "$name"
}
echo "4. A backup, then a restore"
run "backup" 0 "BACKUP DONE." "$HERE/dump.sh"; sed 's/^/    | /' "$T/out"
KEYS="$(ls "$B")"
[ "$(wc -l <<<"$KEYS")" = 4 ] && ! grep -q "$(D 40 | cut -c1-8)\|$(D 15 | cut -c1-8)" <<<"$KEYS" && grep -q notes.txt <<<"$KEYS" || bad "keeping 14 days"
ok "backups of 40 and 15 days ago removed, of 13 days and 1 day kept, another file not touched"
run "restore" 0 "RESTORE TEST PASSED." "$HERE/restore-test.sh"; sed 's/^/    | /' "$T/out"
grep -q "public.supplier_offers: 49 rows" "$T/out" || bad "row counts"
NEW="$(grep dump.gpg <<<"$KEYS" | sort | tail -1)"; cp "$B/$NEW" "$T/stored"
gpg --batch --quiet --pinentry-mode loopback --passphrase "$BACKUP_PASSPHRASE" -d "$T/stored" 2>/dev/null | "$PG/pg_restore" --list | grep -E 'order_copies' >"$T/copies" || true
grep -q "TABLE public order_copies" "$T/copies" && ! grep -q "TABLE DATA public order_copies" "$T/copies" || bad "the safe copies of orders must stay out of a backup"; ok "the safe copies of orders stay out of a backup"
grep -qaE 'CANARY|PGDMP' "$T/stored" && bad "readable data in the stored file"; ok "nothing readable in the stored file"
# Twice a month every older copy is past 14 days: only the rule of the 3 newest protects them.
mkdir "$T/aside"; mv "$B"/* "$T/aside/"; for n in 60 45 30 16; do echo old >"$B/yawmiyati-$(D "$n").dump.gpg"; done
run "a backup when every older copy is past 14 days" 0 "BACKUP DONE." "$HERE/dump.sh"
LEFT="$(ls "$B")"; [ "$(wc -l <<<"$LEFT")" = 3 ] && grep -q "$(D 30 | cut -c1-8)" <<<"$LEFT" && grep -q "$(D 16 | cut -c1-8)" <<<"$LEFT" || bad "the 3 newest must stay"
ok "copies of 60 and 45 days ago removed, the 3 newest kept (new, 16 and 30 days)"; rm "$B"/*; mv "$T/aside"/* "$B/"

echo "5. Every failure stays silent about the reason's private part"
u() { echo "postgresql://$1@127.0.0.1:$PORT/${2:-shop}"; }
run "wrong database password" 1 "refused the password" env SUPABASE_DB_URL="$(u postgres.selftest:CANARYdbpwWRONG)" "$HERE/dump.sh"
run "database not reachable" 1 "cannot be reached" env SUPABASE_DB_URL="postgresql://postgres.selftest:$DBPW@127.0.0.1:9/shop" "$HERE/dump.sh"
run "direct address" 1 "Copy the Session pooler address" env SUPABASE_DB_URL="postgresql://postgres:$DBPW@db.selftest.supabase.co:5432/postgres" "$HERE/dump.sh"
run "another project" 1 "not the Session pooler address of the Yawmiyati" env SUPABASE_DB_URL="$(u "postgres.other:$DBPW")" "$HERE/dump.sh"
run "not an address" 1 "not a full Postgres address" env SUPABASE_DB_URL="CANARYdbpw" "$HERE/dump.sh"
run "a table the user may not read" 1 "may not read every table" env BACKUP_PROJECT=weak SUPABASE_DB_URL="$(u postgres.weak:weak)" "$HERE/dump.sh"
run "R2 key refused" 1 "Cloudflare refused the key" env R2_BACKUP_ENDPOINT="http://127.0.0.1:$BAD" "$HERE/dump.sh"
run "secret missing" 1 "BACKUP_PASSPHRASE is missing" env BACKUP_PASSPHRASE= "$HERE/dump.sh"
run "restore with another passphrase" 1 "does not open this backup" env BACKUP_PASSPHRASE=CANARYpassphraseOTHER0123456789 "$HERE/restore-test.sh"
head -c "$(($(stat -c %s "$T/stored") - 900))" "$T/stored" >"$T/cut"; F="yawmiyati-$(date -u -d '+1 minute' +%Y%m%dT%H%M%SZ).dump.gpg"
cp "$T/cut" "$B/$F"
run "restore of a cut file" 1 "damaged or cannot be opened" "$HERE/restore-test.sh"; rm "$B/$F"
sq -d shop -c 'drop table public.taager_catalog'
run "a table is gone from the database" 1 "a table that must be in the backup is not in it" "$HERE/dump.sh"
[ "$(ls "$B" | wc -l)" = 4 ] || bad "a failed backup changed the bucket"; ok "no failed run changed the bucket"

echo "6. Everything that was printed, searched"
[ -s "$T/all" ] || bad "nothing was captured"
for c in "${CANARIES[@]}" "$DBPW"; do
  for v in "$c" "$(printf %s "$c" | base64 -w0 | cut -c1-10)" "$(printf %s "$c" | od -An -tx1 | tr -d ' \n')" "$(python3 -c 'import sys,urllib.parse as u;print(u.quote(sys.argv[1],safe=""))' "$c")"; do
    grep -qF -- "$v" "$T/all" && bad "a planted word reached the log"; done
done
grep -qaE 'PGDMP|INSERT|COPY |postgres(ql)?://' "$T/all" && bad "a piece of a dump or an address reached the log"
# The net itself works: the same search finds the words in the made-up database.
"$PG/pg_dump" -h "$T" -p "$PORT" -U postgres shop | grep -c CANARYname >/dev/null || bad "the search finds nothing at all"
ok "$(wc -l <"$T/all") printed lines: no planted word, no piece of the dump, no address"
echo "ALL PASSED"
