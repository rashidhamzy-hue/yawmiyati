-- A copy of the order tables every day, only when something in them is new (owner, 30 December 2026; docs/handoff/DATABASE-BACKUP.md). The copy itself is made by scripts/backup/orders.sh.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

alter table public.backup_runs add column mark text;
drop function public.backup_note(text, numeric);
create function public.backup_note(p_kind text, p_mb numeric, p_mark text default null) returns void language sql security definer set search_path to '' as $$
  insert into public.backup_runs(kind, mb, mark) values (p_kind, p_mb, p_mark); delete from public.backup_runs b where b.at < now() - interval '200 days' $$;

/** One short mark of everything in the order tables: the same mark means nothing is new. Null = there is no order at all, so there is nothing to copy. */
create function public.orders_copy_mark() returns text language plpgsql stable security definer set search_path to '' as $$
declare t text; v text := ''; x text; n bigint := 0; c bigint;
begin
  foreach t in array array['store_orders', 'order_tracking', 'order_status_events', 'order_outcome_events', 'stock_holds', 'stock_unfilled', 'order_ratings', 'ad_order_checks', 'taager_order_charges', 'support_cases', 'support_case_events'] loop
    execute format('select count(*), coalesce(sum(hashtextextended(r::text, 7)::numeric), 0)::text from public.%I r', t) into c, x; n := n + c; v := v || t || ':' || c || ':' || x || ';';
  end loop;
  return case when n > 0 then md5(v) end;
end $$;
/** An order older than 30 hours that is in no copy, small or whole: the daily copy does not work. */
create function public.orders_copy_watch(p_now timestamptz) returns void language plpgsql security definer set search_path to '' as $$
declare v_last timestamptz := (select max(b.at) from public.backup_runs b); v_bad boolean;
begin
  v_bad := exists (select 1 from public.store_orders o where o.created_at < p_now - interval '30 hours' and o.created_at > coalesce(v_last, '-infinity'));
  if public.owner_channel_problem(p_now, 'orders_copy', 'orders_copy', null, v_bad, '{}', 1) then perform public.watch_tell(p_now, 'orders_copy', '[{"store":null}]'); end if;
end $$;
select pg_temp.swap('public.watch_tick(timestamptz)', $o$then perform public.watch_errors(p_now); end if;$o$, $n$then perform public.watch_errors(p_now); perform public.orders_copy_watch(p_now); end if;$n$);

do $$ declare f text; begin
  foreach f in array array['backup_note(text, numeric, text)', 'orders_copy_mark()', 'orders_copy_watch(timestamptz)'] loop execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; end loop;
end $$;
