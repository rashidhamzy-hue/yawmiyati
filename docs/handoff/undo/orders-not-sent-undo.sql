-- UNDO of supabase/migrations/20270111110000_orders_not_sent.sql (docs/handoff/ORDER-NEVER-LOST.md). Not a migration: to use it, copy it to supabase/migrations/
-- under a new time and apply it with Staging SQL. Deploy the code from before the change first. Tested by scripts/local-db/undo-test.sh.
create function pg_temp.swap(p_fn text, p_now text, p_back text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_now, ''))) / length(p_now);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_now, 90); end if;
  execute replace(d, p_now, p_back);
end $$;
select pg_temp.swap('public.support_watch(timestamptz)', $n$        when o.status <> 'sent' and exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (o.store_code, o.order_number)) then null
        when (o.status = 'failed' and$n$, $o$        when (o.status = 'failed' and$o$);
select pg_temp.swap('public.owner_channel_collect_orders(timestamptz)', $n$and o.created_at < p_now - interval '15 minutes')) and not exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (o.store_code, o.order_number))$n$, $o$and o.created_at < p_now - interval '15 minutes'))$o$);
select pg_temp.swap('public.owner_channel_collect_orders(timestamptz)', $n$  perform public.order_copies_tell(p_now);
  -- Decided before its message went out$n$, $o$  -- Decided before its message went out$o$);
drop function public.owner_order_send_now(text, text, boolean);
drop function public.owner_order_boxes();
drop function public.owner_orders_waiting();
drop function public.order_copies_tell(timestamptz);
alter table public.order_copies drop column told_at, drop column warned_at;
notify pgrst, 'reload schema';
