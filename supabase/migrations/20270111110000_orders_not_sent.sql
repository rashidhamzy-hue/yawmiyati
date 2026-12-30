-- An order that is still not at the order site after two hours (30 Dec 2026, docs/handoff/ORDER-NEVER-LOST.md, piece 3).
--   * One Telegram message, without anything about a person. More orders within the same hour are told together. Orders are tried again by themselves
--     from the first minute (20270111100000), so nothing is said before.
--   * /admin lists them. Name and phone are opened only when the signed-in owner asks (the function yawmiyati-order-send holds the key, the database
--     does not), and each look is written into the log. The owner can try one now or stop it.
--   * A day before the seven days end the owner is told, so that nothing is deleted without a word. They still end after seven days.
-- An order without a safe copy (the switch is off) is told at once, as before. Undo: docs/handoff/undo/orders-not-sent-undo.sql. Test: docs/orders-not-sent-test.sql.

create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_old, 90); end if;
  execute replace(d, p_old, p_new);
end $$;

alter table public.order_copies add column told_at timestamptz, add column warned_at timestamptz;

create function public.order_copies_tell(p_now timestamptz) returns integer language plpgsql security definer set search_path = '' as $function$
declare k text; v jsonb; n integer := 0;
begin
  foreach k in array array['orders_waiting', 'orders_ending'] loop
    -- One message an hour at most; what comes up meanwhile is in the next one, once.
    continue when exists (select 1 from public.owner_channel_outbox b where b.kind = k and b.created_at > p_now - interval '1 hour');
    with t as (update public.order_copies c set told_at = case when k = 'orders_waiting' then p_now else c.told_at end, warned_at = case when k = 'orders_ending' then p_now else c.warned_at end
       from public.store_orders o where (o.store_code, o.order_number) = (c.store_code, c.order_number) and o.status in ('received', 'failed') and not c.stop_wanted
        and case k when 'orders_waiting' then c.told_at is null and c.created_at <= p_now - interval '2 hours' else c.warned_at is null and c.delete_after <= p_now + interval '1 day' end
      returning c.store_code, c.order_number, c.created_at, c.delete_after),
    r as (select t.*, row_number() over (order by t.created_at, t.order_number) as place from t)
    select jsonb_build_object('orders', count(*), 'rows', jsonb_agg(jsonb_build_object('store', r.store_code, 'order', r.order_number, 'at', r.created_at, 'ends_at', r.delete_after) order by r.place) filter (where r.place <= 10)) into v from r;
    continue when (v->>'orders')::integer = 0;
    perform public.owner_channel_put(p_now, k, null, k || ':' || extract(epoch from p_now)::bigint, v, k = 'orders_waiting'); n := n + (v->>'orders')::integer;
  end loop;
  return n;
end $function$;

select pg_temp.swap('public.owner_channel_collect_orders(timestamptz)', $o$  -- Decided before its message went out$o$, $n$  perform public.order_copies_tell(p_now);
  -- Decided before its message went out$n$);
-- While an order still has its copy it is sent again by itself: no "did not reach Taager", and no case beside the one message.
select pg_temp.swap('public.owner_channel_collect_orders(timestamptz)', $o$and o.created_at < p_now - interval '15 minutes'))$o$,
  $n$and o.created_at < p_now - interval '15 minutes')) and not exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (o.store_code, o.order_number))$n$);
select pg_temp.swap('public.support_watch(timestamptz)', $o$        when (o.status = 'failed' and$o$, $n$        when o.status <> 'sent' and exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (o.store_code, o.order_number)) then null
        when (o.status = 'failed' and$n$);

-- What /admin shows: nothing about a person. An order of the last five minutes is still on its ordinary way.
create function public.owner_orders_waiting() returns jsonb language plpgsql stable security definer set search_path = '' as $function$
begin
  if auth.uid() is null or not exists (select 1 from public.stores s where public.brain_is_member(s.code)) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('store', x.store_code, 'order', x.order_number, 'at', x.created_at, 'ends_at', x.delete_after, 'next_at', x.next_at, 'tries', x.send_tries, 'why', x.failure, 'usd', x.usd, 'items', x.items, 'stopping', x.stop_wanted) order by x.created_at), '[]')
    from (select k.*, o.send_tries, o.failure, public.owner_channel_order_money(o.store_code, o.total_minor) as usd, public.owner_channel_order_card(o.store_code, o.order_number)->'items' as items from public.order_copies k join public.store_orders o using (store_code, order_number)
           where public.brain_is_member(k.store_code) and o.status in ('received', 'failed') and k.created_at < now() - interval '5 minutes' order by k.created_at limit 100) x);
end $function$;
-- The closed boxes for the function that holds the key. The look itself is written down, without a name.
create function public.owner_order_boxes() returns jsonb language plpgsql security definer set search_path = '' as $function$
declare v jsonb;
begin
  if auth.uid() is null or not exists (select 1 from public.stores s where public.brain_is_member(s.code)) then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('store', x.store_code, 'order', x.order_number, 'event_id', x.event_id, 'box', x.box)), '[]') into v from (select k.store_code, k.order_number, k.box, o.event_id from public.order_copies k join public.store_orders o using (store_code, order_number)
    where public.brain_is_member(k.store_code) and o.status in ('received', 'failed') and k.created_at < now() - interval '5 minutes' order by k.created_at limit 100) x;
  if jsonb_array_length(v) > 0 then insert into public.owner_channel_log(who, via, what, subject) values (auth.uid(), 'admin', 'Orders not sent yet: name and phone shown', jsonb_array_length(v) || case jsonb_array_length(v) when 1 then ' order' else ' orders' end); end if;
  return v;
end $function$;
-- "Try now" and "Stop". Only marks it; the function sends (or looks) right after with the ordinary lease, so it can never be made twice.
create function public.owner_order_send_now(p_store text, p_order_number text, p_stop boolean) returns boolean language plpgsql security definer set search_path = '' as $function$
begin
  if auth.uid() is null or not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.order_copies k set next_at = least(k.next_at, now()), stop_wanted = k.stop_wanted or p_stop from public.store_orders o
   where (k.store_code, k.order_number) = (p_store, p_order_number) and (o.store_code, o.order_number) = (p_store, p_order_number) and o.status in ('received', 'failed');
  if not found then return false; end if;
  insert into public.owner_channel_log(who, via, store_code, what, subject) values (auth.uid(), 'admin', p_store, case when p_stop then 'Order not sent yet: stop it' else 'Order not sent yet: try now' end, p_order_number);
  return true;
end $function$;

revoke all on function public.order_copies_tell(timestamptz), public.owner_orders_waiting(), public.owner_order_boxes(), public.owner_order_send_now(text, text, boolean) from public, anon, authenticated, service_role;
grant execute on function public.owner_orders_waiting(), public.owner_order_boxes(), public.owner_order_send_now(text, text, boolean) to authenticated;
notify pgrst, 'reload schema';
