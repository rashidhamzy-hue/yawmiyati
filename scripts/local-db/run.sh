#!/usr/bin/env bash
# A throw-away local PostgreSQL 16 with every repository migration applied, for rollback-only SQL tests before staging.
#   scripts/local-db/run.sh up            start (or reuse) the database and apply all migrations
#   scripts/local-db/run.sh test <name>   run docs/<name>-test.sql (must begin; … rollback;)
#   scripts/local-db/run.sh scale         load 500 listings per store (25,000 analysed products) and time the visitors' reads;
#                                         fails when the catalogue or a product page takes over 150 ms. Changes the data:
#                                         use its own database (YAW_PGDATA=/tmp/yawmiyati-pg-scale YAW_PGPORT=54330), not the test one
#   scripts/local-db/run.sh psql          open a prompt
#   scripts/local-db/run.sh down          stop and delete it
# Needs the PostgreSQL 16 server binaries (Debian/Ubuntu: /usr/lib/postgresql/16/bin). Holds no real data.
set -euo pipefail
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"; DATA="${YAW_PGDATA:-/tmp/yawmiyati-pg}"; PORT="${YAW_PGPORT:-54329}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
as_pg() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/bash -c "$*"; else bash -c "$*"; fi; }
export PGOPTIONS="${PGOPTIONS:--c client_min_messages=warning}"
q() { psql -h 127.0.0.1 -p "$PORT" -U postgres -d yawmiyati -v ON_ERROR_STOP=1 -q "$@"; }
# The protection Supabase puts on every API connection (safeupdate.c), built once per database and found by its name.
safeupdate() {
  local inc="/usr/include/postgresql/16/server" tmp; tmp="$(mktemp -d)"
  if [ ! -f "$inc/postgres.h" ]; then
    # Only the header files are needed, so the package is unpacked, not installed.
    (cd "$tmp" && { apt-get download postgresql-server-dev-16 || { $([ "$(id -u)" = 0 ] || echo sudo -n) apt-get update -qq && apt-get download postgresql-server-dev-16; }; } >/dev/null 2>&1 && dpkg -x ./*.deb x) || { echo "FAILED: no PostgreSQL 16 header files"; exit 1; }
    inc="$tmp/x$inc"
  fi
  gcc -shared -fPIC -O1 -I"$inc" -o "$tmp/safeupdate.so" "$ROOT/scripts/local-db/safeupdate.c"
  chmod 755 "$tmp" "$tmp/safeupdate.so"; as_pg "mkdir -p $DATA/yaw && cp $tmp/safeupdate.so $DATA/yaw/"; rm -rf "$tmp"
  q -c "alter system set dynamic_library_path = '\$libdir:$DATA/yaw'" -c "select pg_reload_conf()" >/dev/null
}
case "${1:-}" in
  up)
    if ! as_pg "$BIN/pg_ctl -D $DATA status" >/dev/null 2>&1; then
      rm -rf "$DATA"; mkdir -p "$DATA"; [ "$(id -u)" = 0 ] && chown postgres "$DATA"
      as_pg "$BIN/initdb -D $DATA -U postgres --auth=trust -E UTF8 --locale=C.UTF-8" >/dev/null
      as_pg "$BIN/pg_ctl -D $DATA -o '-p $PORT -c max_connections=250 -c listen_addresses=127.0.0.1 -c unix_socket_directories=/tmp' -l $DATA/log -w start" >/dev/null
      psql -h 127.0.0.1 -p "$PORT" -U postgres -d postgres -qc "create database yawmiyati"
    fi
    q -f "$ROOT/scripts/local-db/stubs.sql"
    for f in "$ROOT"/supabase/migrations/*.sql; do
      v="$(basename "$f" | cut -d_ -f1)"
      # For undo-test.sh: a database as it was before the migration of this time.
      [ -z "${YAW_BEFORE:-}" ] || [[ "$v" < "$YAW_BEFORE" ]] || break
      if [ "$(q -Atc "select count(*) from supabase_migrations.schema_migrations where version='$v'")" = 0 ]; then
        # Extensions Supabase provides (scheduler, HTTP client, vault) are stand-ins here: see stubs.sql.
        sed -E 's/create extension if not exists (pg_cron|pg_net|supabase_vault)[^;]*;//I' "$f" | q -1 -f - >/dev/null || { echo "FAILED: $(basename "$f")"; exit 1; }
        q -c "insert into supabase_migrations.schema_migrations(version,name) values ('$v','$(basename "$f" .sql | cut -d_ -f2-)')"
      fi
    done
    q -f "$ROOT/scripts/local-db/seed.sql"
    [ -f "$DATA/yaw/safeupdate.so" ] 2>/dev/null || safeupdate
    echo "local database ready on port $PORT ($(q -Atc 'select count(*) from supabase_migrations.schema_migrations') migrations)";;
  test) # On a connection like the API's: an UPDATE or DELETE without WHERE is refused, in the test and in every function it calls.
    PGOPTIONS="$PGOPTIONS -c session_preload_libraries=safeupdate" q -f "$ROOT/docs/$2-test.sql" && echo "PASSED: $2";;
  scale) q -f "$ROOT/scripts/local-db/load-scale.sql" >/dev/null && q -c "select public.public_snapshot_refresh_due()" >/dev/null
    as_pg "$BIN/pg_ctl -D $DATA -m fast -w restart -o '-p $PORT -c max_connections=250 -c listen_addresses=127.0.0.1 -c unix_socket_directories=/tmp' -l $DATA/log" >/dev/null
    q -f "$ROOT/scripts/local-db/time-public.sql";;
  psql) shift; q "$@";;
  down) as_pg "$BIN/pg_ctl -D $DATA -m immediate stop" >/dev/null 2>&1 || true; rm -rf "$DATA"; echo "stopped";;
  *) echo "usage: $0 up|test <name>|scale|psql|down"; exit 2;;
esac
