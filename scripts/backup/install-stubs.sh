#!/usr/bin/env bash
# Run as root, in the restore job only. Supabase's scheduler, HTTP client and vault do not exist for a plain PostgreSQL. These empty
# stand-ins have the same tables and function names, so the backup restores without them; nothing in them runs, sends or decrypts.
set -euo pipefail
D="$("${PG_BIN:-/usr/lib/postgresql/17/bin}/pg_config" --sharedir)/extension"
ctl() { [ -e "$D/$1.control" ] && ! grep -q 'yawmiyati stand-in' "$D/$1.control" && { echo "a real $1 is installed: refusing"; exit 1; }
  printf "comment = 'yawmiyati stand-in'\ndefault_version = '1'\nrelocatable = false\nsuperuser = true\n%s\n" "$2" >"$D/$1.control"; cat >"$D/$1--1.sql"; chmod 644 "$D/$1.control" "$D/$1--1.sql"; }
fn() { while read -r f; do [ -z "$f" ] || echo "create function $f returns void language sql as 'select';"; done; }
{ cat <<'S'
create schema cron;
create sequence cron.jobid_seq; create sequence cron.runid_seq;
create table cron.job (jobid bigint primary key default nextval('cron.jobid_seq'), schedule text not null, command text not null, nodename text not null default 'localhost',
  nodeport integer not null default 5432, database text not null default current_database(), username text not null default current_user, active boolean not null default true, jobname text);
create table cron.job_run_details (jobid bigint, runid bigint primary key default nextval('cron.runid_seq'), job_pid integer, database text, username text, command text,
  status text, return_message text, start_time timestamptz, end_time timestamptz);
select pg_extension_config_dump('cron.job',''); select pg_extension_config_dump('cron.jobid_seq','');
select pg_extension_config_dump('cron.job_run_details',''); select pg_extension_config_dump('cron.runid_seq','');
create function cron.job_cache_invalidate() returns trigger language plpgsql as 'begin return null; end';
S
fn <<'S'
cron.schedule(text,text)
cron.schedule(text,text,text)
cron.unschedule(bigint)
cron.unschedule(text)
cron.alter_job(bigint,text,text,text,text,boolean)
cron.schedule_in_database(text,text,text,text,text,boolean)
S
} | ctl pg_cron "schema = pg_catalog"
{ cat <<'S'
create schema net;
create domain net.http_method text; create type net.request_status as enum ('PENDING','SUCCESS','ERROR');
create table net.http_request_queue (id bigserial, method net.http_method, url text, headers jsonb, body bytea, timeout_milliseconds integer);
create table net._http_response (id bigint, status_code integer, content_type text, headers jsonb, content text, timed_out boolean, error_msg text, created timestamptz not null default now());
S
fn <<'S'
net.check_worker_is_up()
net._await_response(bigint)
net._urlencode_string(varchar)
net._encode_url_with_params_array(text,text[])
net.worker_restart()
net.wait_until_running()
net.wake()
net.http_get(text,jsonb,jsonb,integer)
net.http_post(text,jsonb,jsonb,jsonb,integer)
net.http_delete(text,jsonb,jsonb,integer,jsonb)
net._http_collect_response(bigint,boolean)
net.http_collect_response(bigint,boolean)
S
} | ctl pg_net ""
{ cat <<'S'
create function vault._crypto_aead_det_noncegen() returns bytea language sql as 'select null::bytea';
create table vault.secrets (id uuid primary key default gen_random_uuid(), name text, description text not null default '', secret text not null, key_id uuid,
  nonce bytea default vault._crypto_aead_det_noncegen(), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create view vault.decrypted_secrets as select id, name, description, secret, null::text as decrypted_secret, key_id, nonce, created_at, updated_at from vault.secrets;
select pg_extension_config_dump('vault.secrets','');
S
fn <<'S'
vault._crypto_aead_det_encrypt(bytea,bytea,bigint,bytea,bytea)
vault._crypto_aead_det_decrypt(bytea,bytea,bigint,bytea,bytea)
vault.create_secret(text,text,text,uuid)
vault.update_secret(uuid,text,text,text,uuid)
S
} | ctl supabase_vault "schema = vault"
echo "Stand-ins installed."
