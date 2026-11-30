-- Rollback-only test for 20261203090000_server_runner_ai_budget.sql.
-- Proves: the scheduler job exists; a running build is kicked once a minute with the scheduler's secret and never while
-- another request holds it; twenty kicks without a save end the build with a readable message; a build paused by
-- yesterday's cap continues today; the monthly budget counts brain spend, assistant spend and running reservations;
-- only a signed-in owner can read or change it; anon reaches nothing.
begin;
do $$
declare u uuid; a uuid; b uuid; c uuid; n int; j jsonb; base jsonb;
begin
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;

 -- scheduler jobs
 if (select count(*) from cron.job where jobname = 'yawmiyati-brain-runner' and schedule = '* * * * *') <> 1 then raise exception 'runner job missing'; end if;
 if (select count(*) from cron.job where jobname = 'yawmiyati-brain-smoke') <> 1 then raise exception 'smoke job missing'; end if;

 -- no other build may disturb the counts below
 update public.brain_runs set status = 'cancelled' where status in ('running', 'paused_budget');
 insert into public.brain_runs(store_code, stage, status) values ('sa', 'ingest', 'running') returning id into a;
 insert into public.brain_runs(store_code, stage, status, locked_until) values ('eg', 'research', 'running', now() + interval '2 minutes') returning id into b;
 insert into public.brain_runs(store_code, stage, status, updated_at) values ('iq', 'content', 'paused_budget', now() - interval '2 days') returning id into c;

 -- Without the Vault secrets nothing is sent (and nothing breaks).
 if exists (select 1 from vault.decrypted_secrets where name in ('yawmiyati_daily_url', 'yawmiyati_cron_secret')) then
   n := public.brain_runner_kick();
   -- a: free; b: held by another request; c: paused two days ago, so it runs again today
   if n <> 2 then raise exception 'expected 2 kicks (free build + resumed build), got %', n; end if;
 else
   n := public.brain_runner_kick();
   if n <> 0 then raise exception 'kick without secrets must send nothing, sent %', n; end if;
 end if;
 if (select status from public.brain_runs where id = c) <> 'running' then raise exception 'yesterday''s paused build did not continue'; end if;
 if (select kicks_since_save from public.brain_runs where id = b) <> 0 then raise exception 'a held build was kicked'; end if;

 -- twenty attempts without a save end the build with a message the owner can read
 update public.brain_runs set kicks_since_save = 20 where id = a;
 perform public.brain_runner_kick();
 if (select status from public.brain_runs where id = a) <> 'failed' then raise exception 'stalled build was not ended'; end if;
 if (select error from public.brain_runs where id = a) not like '%stopped answering at step "ingest"%' then raise exception 'stall message missing'; end if;

 -- monthly budget: default $30, counts brain + assistant + reservations of running builds
 base := public.brain_budget_state_core();
 if (base->>'limit_microusd')::bigint <> (select monthly_limit_microusd from public.brain_budget) then raise exception 'limit not reported'; end if;
 insert into public.brain_cost_ledger(run_id, store_code, step, model, cost_microusd, batch) values (b, 'eg', 'research', 'claude-haiku-5-5', 1500000, true);
 insert into public.brain_cost_ledger(run_id, store_code, step, model, cost_microusd) values (b, 'eg', 'smoke', 'claude-haiku-5-5', 2000);
 insert into public.shopping_assistant_spend(store_code, usage_day, cost_microusd) values ('om', (now() at time zone 'utc')::date, 250000)
   on conflict (store_code, usage_day) do update set cost_microusd = public.shopping_assistant_spend.cost_microusd + 250000;
 update public.brain_runs set summary = jsonb_build_object('reserved_microusd', 400000) where id = b;
 j := public.brain_budget_state_core();
 if (j->>'spent_microusd')::bigint - (base->>'spent_microusd')::bigint <> 1752000 then raise exception 'month spend wrong: %', j; end if;
 if (j->>'reserved_microusd')::bigint - (base->>'reserved_microusd')::bigint <> 400000 then raise exception 'reservation not counted: %', j; end if;

 -- owner sets it; the limit is hard
 perform set_config('request.jwt.claim.sub', u::text, true);
 j := public.brain_set_monthly_budget(1);
 if (j->>'limit_microusd')::bigint <> 1000000 or (j->>'reached')::boolean is not true then raise exception 'limit of $1 must be reached: %', j; end if;
 if (j->>'remaining_microusd')::bigint <> 0 then raise exception 'remaining must be 0'; end if;
 begin perform public.brain_set_monthly_budget(-1); raise exception 'negative budget accepted'; exception when others then if sqlerrm = 'negative budget accepted' then raise; end if; end;
 if public.brain_health_latest() is not null and (public.brain_health_latest()->>'ok') is null then raise exception 'health shape'; end if;

 -- a stranger reads and changes nothing
 perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
 begin perform public.brain_budget_state(); raise exception 'stranger read the budget'; exception when insufficient_privilege then null; end;
 begin perform public.brain_set_monthly_budget(500); raise exception 'stranger set the budget'; exception when insufficient_privilege then null; end;
 begin perform public.brain_health_latest(); raise exception 'stranger read health'; exception when insufficient_privilege then null; end;
 if has_function_privilege('anon', 'public.brain_budget_state()', 'execute') or has_function_privilege('anon', 'public.brain_runner_kick()', 'execute')
    or has_function_privilege('authenticated', 'public.brain_runner_kick()', 'execute') or has_table_privilege('anon', 'public.brain_budget', 'select')
    or has_table_privilege('authenticated', 'public.brain_health', 'select') then raise exception 'privileges too wide'; end if;
 raise notice 'server runner + budget: all checks passed';
end $$;
rollback;
