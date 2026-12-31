-- Takes 20270123130000_call_done_later.sql back.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

select pg_temp.swap('public.background_call_failures(integer)', $n$(y.timed_out or y.error_msg is not null or y.status_code is null or y.status_code >= 400) and not public.scheduled_call_done_later(y.id)$n$, $o$(y.timed_out or y.error_msg is not null or y.status_code is null or y.status_code >= 400)$o$);
select pg_temp.swap('public.background_call_failures(integer)', $n$(x.timed_out or x.error_msg is not null or x.status_code is null or x.status_code >= 400) and not public.scheduled_call_done_later(x.id)$n$, $o$(x.timed_out or x.error_msg is not null or x.status_code is null or x.status_code >= 400)$o$);
select pg_temp.swap('public.background_call_failures(integer)', $n$(where (r.timed_out or r.error_msg is not null or r.status_code is null or r.status_code >= 400) and not public.scheduled_call_done_later(r.id))$n$, $o$(where r.timed_out or r.error_msg is not null or r.status_code is null or r.status_code >= 400)$o$);
create function pg_temp.unnoted(p_fn text, p_store text, p_kind text) returns void language plpgsql as $$
begin execute replace(replace(pg_get_functiondef(p_fn::regprocedure), 'perform public.scheduled_call_note(net.http_post(url := v_url', 'perform net.http_post(url := v_url'), format('timeout_milliseconds := 150000), %s, %L);', p_store, p_kind), 'timeout_milliseconds := 150000);'); end $$;
select pg_temp.unnoted('public.brain_daily_kick()', 'v_store', 'night');
select pg_temp.unnoted('public.brain_daily_rerun(text)', 'p_store', 'night');
select pg_temp.unnoted('public.taager_after_sync_tick(timestamptz)', $q$j->>'store'$q$, 'after_sync');
drop function public.scheduled_call_done_later(bigint); drop function public.scheduled_call_note(bigint, text, text); drop table public.scheduled_calls;
