-- Session K, attack 2. On a day above the cap every waiting order sent a message of its own, and nothing said that the cap was reached.
--   1. Orders that wait only for the cap come as one group an hour ("type orders to decide"); an order held for another reason keeps its own message, however many wait for the cap.
--   2. One message when the day is close to the cap, one when it is reached.
-- Undo: docs/handoff/undo/day-cap-told-once-undo.sql. Test: docs/day-cap-told-once-test.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.owner_channel_collect_orders(timestamptz)', $o$count(*) filter (where o.outbox_id is not null) as c from$o$, $n$count(*) filter (where exists (select 1 from public.owner_channel_outbox b where b.id = o.outbox_id and b.kind = 'order_' || o.kind)) as c from$n$);
select pg_temp.swap('public.owner_channel_collect_orders(timestamptz)', $o$row_number() over (partition by o.kind order by$o$, $n$row_number() over (partition by o.kind, coalesce(q.reasons = '{day_cap}', false) order by$n$);
select pg_temp.swap('public.owner_channel_collect_orders(timestamptz)', $o$q.id as queue_id
$o$, $n$q.id as queue_id, coalesce(q.reasons = '{day_cap}', false) as for_cap
$n$);
select pg_temp.swap('public.owner_channel_collect_orders(timestamptz)', $o$continue when r.place >= 20;$o$, $n$continue when r.place >= 20 or r.for_cap;$n$);
select pg_temp.swap('public.launch_tick(timestamptz)', $o$    if v_today * 100 >= v_cap * 80 then
$o$, $n$    if v_today >= v_cap then
      perform public.owner_channel_put(p_now, 'day_cap', r.code, 'cap-full:' || r.code || ':' || public.store_day_start(r.code, p_now)::text, jsonb_build_object('store', r.code, 'orders', v_today, 'cap', v_cap, 'full', true), true)
       where not exists (select 1 from public.owner_channel_outbox o where o.dedupe = 'cap-full:' || r.code || ':' || public.store_day_start(r.code, p_now)::text);
    elsif v_today * 100 >= v_cap * 80 then
$n$);
drop function pg_temp.swap(text, text, text);
