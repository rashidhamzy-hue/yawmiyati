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
 if has_function_privilege('authenticated','public.background_call_failures(integer)','execute') or has_function_privilege('anon','public.background_call_failures(integer)','execute') then raise exception 'open to users'; end if;
 raise notice 'background calls: all checks passed';
end $$;
rollback;
