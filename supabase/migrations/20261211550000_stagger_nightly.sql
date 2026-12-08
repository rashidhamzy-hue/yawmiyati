-- The nightly loop one store at a time (8 Dec 2026). brain_daily_kick() used to start all five stores in the same
-- second; their heavy steps then overlapped and the database cancelled some of them (8 Dec 03:20 UTC: Saudi
-- scorecards, Iraq and Oman store check, Egypt supplier data, all "statement timeout"; 7 Dec 18:12 the same on UAE).
-- Quiet reruns are always clean, so the stores now take turns: the job fires every 4 minutes from 03:20 to 03:56 UTC
-- and each firing starts the next store that has not run today (one run takes about a minute). Ten slots for five
-- stores leaves room for a sixth store and for one slot lost to a scheduler hiccup.
create table if not exists public.brain_daily_kicks (
  store_code text not null,
  day date not null,
  kicked_at timestamptz not null default now(),
  primary key (store_code, day)
);
alter table public.brain_daily_kicks enable row level security;
revoke all on table public.brain_daily_kicks from public, anon, authenticated;

-- Which store runs now (and remember it), or null when every enabled store has run today (UTC).
create or replace function public.brain_daily_next_store(p_day date default (now() at time zone 'utc')::date)
returns text language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  select bs.store_code into v from public.brain_settings bs
   where bs.daily_loop_enabled
     and not exists (select 1 from public.brain_daily_kicks k where k.store_code = bs.store_code and k.day = p_day)
   order by array_position(array['sa','ae','om','eg','iq'], bs.store_code) nulls last, bs.store_code
   limit 1
   for update of bs skip locked;
  if v is not null then insert into public.brain_daily_kicks(store_code, day) values (v, p_day) on conflict do nothing; end if;
  return v;
end $$;
revoke all on function public.brain_daily_next_store(date) from public, anon, authenticated;

-- One store per call now. Returns 1 when a store was started, 0 when there was nothing to start.
create or replace function public.brain_daily_kick()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text; v_store text;
begin
  begin
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  v_store := public.brain_daily_next_store();
  if v_store is null then return 0; end if;
  begin
    perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret),
                          body := jsonb_build_object('store', v_store, 'action', 'run'), timeout_milliseconds := 150000);
  exception when undefined_function or invalid_schema_name then return 0; end;
  return 1;
end $$;
revoke all on function public.brain_daily_kick() from public, anon, authenticated;
delete from public.brain_daily_kicks where day < (now() at time zone 'utc')::date - 30;

do $$
declare j bigint;
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'cron' and p.proname = 'alter_job') then
    for j in select jobid from cron.job where jobname = 'yawmiyati-brain-daily' loop
      execute 'select cron.alter_job($1, schedule := $2)' using j, '20-56/4 3 * * *';
    end loop;
  else
    -- The test database's scheduler stand-in is a plain table.
    update cron.job set schedule = '20-56/4 3 * * *' where jobname = 'yawmiyati-brain-daily';
  end if;
end $$;
