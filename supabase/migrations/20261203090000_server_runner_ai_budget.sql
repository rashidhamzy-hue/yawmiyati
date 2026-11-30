-- Session 6 (30 Nov 2026): builds run on the server, one hard monthly AI budget, and a health record for the live smoke test.
-- Additive only: nothing here publishes, switches a flag or spends money.

-- 1. Server-side build runner -------------------------------------------------------------------------------------
-- A scheduled job calls the build's "advance" endpoint every minute for every running build, so the owner can close
-- /admin. kicks_since_save counts calls that never came back to save (a crashed request saves nothing); the step
-- function resets it on every save. Twenty in a row end the build with a plain message instead of looping for ever.
alter table public.brain_runs add column if not exists kicks_since_save integer not null default 0;

create or replace function public.brain_runner_kick() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare v_url text; v_secret text; r record; n integer := 0;
begin
  update public.brain_runs
     set status = 'failed', finished_at = now(), locked_until = null, updated_at = now(),
         error = 'The build stopped answering at step "' || stage || '" (20 attempts without progress). Nothing was charged twice. Start it again; it reuses what is already paid for.'
   where status = 'running' and kicks_since_save >= 20;
  -- A build paused by a day's AI cap carries on by itself the next day (the budget check runs again before any paid call).
  update public.brain_runs set status = 'running', updated_at = now()
   where status = 'paused_budget' and updated_at < (date_trunc('day', now() at time zone 'utc') at time zone 'utc');
  if not exists (select 1 from public.brain_runs where status = 'running') then return 0; end if;
  begin
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  for r in select id, store_code from public.brain_runs
            where status = 'running' and (locked_until is null or locked_until < now()) order by created_at limit 10 loop
    update public.brain_runs set kicks_since_save = kicks_since_save + 1 where id = r.id;
    begin
      perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret),
                            body := jsonb_build_object('store', r.store_code, 'action', 'advance', 'run_id', r.id), timeout_milliseconds := 150000);
      n := n + 1;
    exception when undefined_function or invalid_schema_name then return n; end;
  end loop;
  return n;
end $$;
revoke all on function public.brain_runner_kick() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('yawmiyati-brain-runner', '* * * * *', 'select public.brain_runner_kick();');
  end if;
end $$;

-- 2. One hard monthly AI budget for all five stores together ------------------------------------------------------
create table if not exists public.brain_budget (
  id boolean primary key default true check (id),
  monthly_limit_microusd bigint not null default 30000000 check (monthly_limit_microusd between 0 and 1000000000),
  updated_by uuid, updated_at timestamptz not null default now()
);
insert into public.brain_budget(id) values (true) on conflict do nothing;
alter table public.brain_budget enable row level security;
revoke all on public.brain_budget from anon, authenticated;

-- Spent this calendar month (UTC) by the brain and by the shopping assistant, plus what running builds have already
-- sent to the AI and not yet been billed for (their reservation), against the limit.
create or replace function public.brain_budget_state_core() returns jsonb
language sql stable security definer set search_path = '' as $$
  with m as (select date_trunc('month', now() at time zone 'utc') as start_utc),
  brain as (select coalesce(sum(l.cost_microusd), 0)::bigint v from public.brain_cost_ledger l, m where l.created_at >= m.start_utc at time zone 'utc'),
  today as (select coalesce(sum(l.cost_microusd), 0)::bigint v from public.brain_cost_ledger l where l.created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'),
  assistant as (select coalesce(sum(s.cost_microusd), 0)::bigint v from public.shopping_assistant_spend s, m where s.usage_day >= m.start_utc::date),
  reserved as (select coalesce(sum(greatest(0, coalesce((r.summary->>'reserved_microusd')::bigint, 0))), 0)::bigint v from public.brain_runs r where r.status in ('running', 'paused_budget')),
  lim as (select monthly_limit_microusd v from public.brain_budget where id)
  select jsonb_build_object('limit_microusd', lim.v, 'brain_microusd', brain.v, 'assistant_microusd', assistant.v, 'reserved_microusd', reserved.v,
    'spent_microusd', brain.v + assistant.v, 'today_microusd', today.v,
    'remaining_microusd', greatest(0, lim.v - brain.v - assistant.v - reserved.v), 'reached', brain.v + assistant.v + reserved.v >= lim.v,
    'month', to_char((select start_utc from m), 'YYYY-MM'))
  from brain, assistant, reserved, lim, today
$$;
revoke all on function public.brain_budget_state_core() from public, anon, authenticated;
grant execute on function public.brain_budget_state_core() to service_role;

create or replace function public.brain_budget_state() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.dashboard_members where user_id = auth.uid()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return public.brain_budget_state_core();
end $$;
revoke all on function public.brain_budget_state() from public, anon;
grant execute on function public.brain_budget_state() to authenticated;

create or replace function public.brain_set_monthly_budget(p_usd numeric) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.dashboard_members where user_id = auth.uid()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_usd is null or p_usd < 0 or p_usd > 1000 then raise exception 'The monthly AI budget must be between $0 and $1,000'; end if;
  update public.brain_budget set monthly_limit_microusd = round(p_usd * 1000000)::bigint, updated_by = auth.uid(), updated_at = now() where id;
  return public.brain_budget_state_core();
end $$;
revoke all on function public.brain_set_monthly_budget(numeric) from public, anon;
grant execute on function public.brain_set_monthly_budget(numeric) to authenticated;

-- 3. Cheaper AI: batches, fewer searches ---------------------------------------------------------------------------
alter table public.brain_settings add column if not exists use_batches boolean not null default true;
alter table public.brain_settings alter column max_searches_per_product set default 2;
update public.brain_settings set max_searches_per_product = 2, updated_at = now() where max_searches_per_product = 3;
alter table public.brain_cost_ledger add column if not exists batch boolean not null default false;
-- The smoke test belongs to no build.
alter table public.brain_cost_ledger alter column run_id drop not null;
alter table public.brain_cost_ledger drop constraint if exists brain_cost_ledger_step_check;
alter table public.brain_cost_ledger add constraint brain_cost_ledger_step_check
  check (step in ('field_mapping', 'research', 'content', 'pictures', 'smoke', 'other'));
create index if not exists brain_cost_ledger_created_idx on public.brain_cost_ledger (created_at);

-- 4. Live smoke test: one cheap real call per kind of AI answer after every deploy and once a day -------------------
create table if not exists public.brain_health (
  id bigserial primary key,
  checked_at timestamptz not null default now(),
  trigger text not null check (trigger in ('deploy', 'schedule', 'owner')),
  ok boolean not null,
  results jsonb not null default '[]',
  cost_microusd bigint not null default 0 check (cost_microusd >= 0)
);
alter table public.brain_health enable row level security;
revoke all on public.brain_health from anon, authenticated;

create or replace function public.brain_health_latest() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.dashboard_members where user_id = auth.uid()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return (select jsonb_build_object('checked_at', h.checked_at, 'trigger', h.trigger, 'ok', h.ok, 'results', h.results, 'cost_microusd', h.cost_microusd)
          from public.brain_health h order by h.checked_at desc limit 1);
end $$;
revoke all on function public.brain_health_latest() from public, anon;
grant execute on function public.brain_health_latest() to authenticated;

-- The scheduler runs the smoke test once a day through the same endpoint (a few tenths of a cent).
-- The deploy workflow calls it with 'deploy' right after new function code is live.
create or replace function public.brain_smoke_kick(p_trigger text default 'schedule') returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  begin
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret),
                        body := jsonb_build_object('store', 'sa', 'action', 'smoke', 'trigger', case when p_trigger = 'deploy' then 'deploy' else 'schedule' end), timeout_milliseconds := 150000);
  return 1;
exception when undefined_function or invalid_schema_name then return 0;
end $$;
revoke all on function public.brain_smoke_kick(text) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('yawmiyati-brain-smoke', '50 2 * * *', 'select public.brain_smoke_kick();');
  end if;
end $$;
