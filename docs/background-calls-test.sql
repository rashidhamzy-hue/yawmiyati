-- Rollback-only fixture test for supabase/migrations/20261210130000_background_call_failures.sql.
-- Proves: failed background calls (an error status, a timeout, no answer) inside the window are counted and the latest
-- one is described; answers that worked and old failures are not; users cannot call it.
begin;
do $$
declare r jsonb;
begin
 delete from net._http_response where true;
 insert into net._http_response(id,status_code,content,timed_out,error_msg,created) values
  (1,200,'{"ok":true}',false,null,now()-interval '1 hour'),
  (2,546,'{"code":"WORKER_RESOURCE_LIMIT"}',false,null,now()-interval '2 hours'),
  (3,null,null,true,'Timeout of 120000 ms reached',now()-interval '30 minutes'),
  (4,500,'{"error":"x"}',false,null,now()-interval '3 days');
 r := public.background_call_failures(24);
 if (r->>'calls')::int <> 3 or (r->>'failed')::int <> 2 then raise exception 'counts wrong: %', r; end if;
 if r->'by_status'->>'546' <> '1' or r->'by_status'->>'timed_out' <> '1' then raise exception 'statuses wrong: %', r; end if;
 if (r->'latest'->>'timed_out')::boolean is not true then raise exception 'latest wrong: %', r; end if;
 if (public.background_call_failures(100)->>'failed')::int <> 3 then raise exception 'window wrong'; end if;
 -- A failed call whose work was done later no longer counts (31 Dec 2026): a night with a record from after it, a sync that was worked through.
 delete from public.scheduled_calls where true; delete from net._http_response where true; delete from public.brain_health where store_code = 'sa' and trigger = 'schedule'; delete from public.taager_sync_batches where market = 'ae';
 insert into net._http_response(id,timed_out,error_msg,created) values (11,true,'Timeout',now()-interval '3 hours'), (12,true,'Timeout',now()-interval '2 hours'), (13,true,'Timeout',now()-interval '1 hour');
 perform public.scheduled_call_note(11,'sa','night'); perform public.scheduled_call_note(12,'ae','after_sync'); update public.scheduled_calls set at = now()-interval '3 hours' where true;
 insert into public.brain_health(checked_at,trigger,store_code,ok,results,cost_microusd) values (now()-interval '4 hours','schedule','sa',true,'[]',0);
 insert into public.taager_sync_batches(market,country,completed_at) values ('ae','ARE',now()-interval '4 hours');
 if (public.background_call_failures(24)->>'failed')::int <> 3 then raise exception 'work that was not done counts: %', public.background_call_failures(24); end if;
 insert into public.brain_health(checked_at,trigger,store_code,ok,results,cost_microusd) values (now()-interval '10 minutes','schedule','sa',false,'[]',0);
 if (public.background_call_failures(24)->>'failed')::int <> 2 then raise exception 'the night was done later: %', public.background_call_failures(24); end if;
 update public.taager_sync_batches set handled_at = now(), after = '{"failed":true}' where market = 'ae'; if (public.background_call_failures(24)->>'failed')::int <> 2 then raise exception 'given up is not done'; end if;
 update public.taager_sync_batches set after = '{}' where market = 'ae'; r := public.background_call_failures(24);
 if (r->>'failed')::int <> 1 or (r->>'calls')::int <> 3 or r->'by_status'->>'timed_out' <> '1' then raise exception 'the unknown one stays: %', r; end if;
 -- The night's second try is running and has no record yet: the first one no longer counts; if the second is cut off too, that one counts.
 delete from public.brain_health where store_code = 'sa' and trigger = 'schedule'; if (public.background_call_failures(24)->>'failed')::int <> 2 then raise exception 'no record, no next try'; end if;
 perform public.scheduled_call_note(14,'ae','night'); if (public.background_call_failures(24)->>'failed')::int <> 2 then raise exception 'another store answers for nothing'; end if;
 perform public.scheduled_call_note(15,'sa','night'); if (public.background_call_failures(24)->>'failed')::int <> 1 then raise exception 'the next try answers for the first: %', public.background_call_failures(24); end if;
 insert into net._http_response(id,timed_out,error_msg,created) values (15,true,'Timeout',now()); if (public.background_call_failures(24)->>'failed')::int <> 2 then raise exception 'the cut-off second try counts'; end if;
 if has_table_privilege('anon','public.scheduled_calls','select') or has_table_privilege('authenticated','public.scheduled_calls','select') or has_function_privilege('anon','public.scheduled_call_note(bigint,text,text)','execute') or has_function_privilege('authenticated','public.scheduled_call_done_later(bigint)','execute') then raise exception 'open to users'; end if;
 if has_function_privilege('authenticated','public.background_call_failures(integer)','execute') or has_function_privilege('anon','public.background_call_failures(integer)','execute') then raise exception 'open to users'; end if;
 raise notice 'background calls: all checks passed';
end $$;
rollback;
