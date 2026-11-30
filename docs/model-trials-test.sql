-- Rollback-only test for 20261203100000_model_trials.sql: owners read their store's trials, nobody else does,
-- the kick refuses a made-up model name or more than five pages, and sends nothing without the scheduler's secrets.
begin;
do $$
declare u uuid; j jsonb; n int;
begin
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_model_trials(store_code, kind, model, pages, cost_microusd) values ('sa', 'content', 'claude-haiku-5-5', '[{"product_id":1}]', 1200);
 perform set_config('request.jwt.claim.sub', u::text, true);
 j := public.brain_model_trials_list('sa');
 if jsonb_array_length(j) < 1 or (j->0->>'model') <> 'claude-haiku-5-5' then raise exception 'owner cannot read the trial: %', j; end if;
 perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
 begin perform public.brain_model_trials_list('sa'); raise exception 'stranger read trials'; exception when insufficient_privilege then null; end;
 begin perform public.brain_model_trial_kick('sa', 'gpt; drop table', 5); raise exception 'bad model accepted'; exception when others then if sqlerrm = 'bad model accepted' then raise; end if; end;
 begin perform public.brain_model_trial_kick('sa', 'claude-haiku-5-5', 50); raise exception 'fifty pages accepted'; exception when others then if sqlerrm = 'fifty pages accepted' then raise; end if; end;
 if not exists (select 1 from vault.decrypted_secrets where name = 'yawmiyati_cron_secret') then
   n := public.brain_model_trial_kick('sa', 'claude-haiku-5-5', 5);
   if n <> 0 then raise exception 'kick without secrets must send nothing'; end if;
 end if;
 if has_table_privilege('authenticated', 'public.brain_model_trials', 'select') or has_function_privilege('authenticated', 'public.brain_model_trial_kick(text,text,integer)', 'execute')
    or has_function_privilege('anon', 'public.brain_model_trials_list(text)', 'execute') then raise exception 'privileges too wide'; end if;
end $$;
rollback;
