-- Takes 20270117090000_order_copy_daily.sql back.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

select pg_temp.swap('public.watch_tick(timestamptz)', $n$then perform public.watch_errors(p_now); perform public.orders_copy_watch(p_now); end if;$n$, $o$then perform public.watch_errors(p_now); end if;$o$);
delete from public.owner_channel_problems where kind = 'orders_copy';
drop function public.orders_copy_watch(timestamptz); drop function public.orders_copy_mark(); drop function public.backup_note(text, numeric, text);
alter table public.backup_runs drop column mark;
create function public.backup_note(p_kind text, p_mb numeric) returns void language sql security definer set search_path to '' as $$
  insert into public.backup_runs(kind, mb) values (p_kind, p_mb); delete from public.backup_runs b where b.at < now() - interval '200 days' $$;
revoke all on function public.backup_note(text, numeric) from public, anon, authenticated;
