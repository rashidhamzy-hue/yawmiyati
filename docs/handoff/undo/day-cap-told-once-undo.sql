-- Takes back 20270129110000_day_cap_told_once.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.launch_tick(timestamptz)', $o$    if v_today >= v_cap then
      perform public.owner_channel_put(p_now, 'day_cap', r.code, 'cap-full:' || r.code || ':' || public.store_day_start(r.code, p_now)::text, jsonb_build_object('store', r.code, 'orders', v_today, 'cap', v_cap, 'full', true), true)
       where not exists (select 1 from public.owner_channel_outbox o where o.dedupe = 'cap-full:' || r.code || ':' || public.store_day_start(r.code, p_now)::text);
    elsif v_today * 100 >= v_cap * 80 then
$o$, $n$    if v_today * 100 >= v_cap * 80 then
$n$);
select pg_temp.swap('public.owner_channel_collect_orders(timestamptz)', $o$continue when r.place >= 20 or r.for_cap;$o$, $n$continue when r.place >= 20;$n$);
select pg_temp.swap('public.owner_channel_collect_orders(timestamptz)', $o$q.id as queue_id, coalesce(q.reasons = '{day_cap}', false) as for_cap
$o$, $n$q.id as queue_id
$n$);
select pg_temp.swap('public.owner_channel_collect_orders(timestamptz)', $o$row_number() over (partition by o.kind, coalesce(q.reasons = '{day_cap}', false) order by$o$, $n$row_number() over (partition by o.kind order by$n$);
select pg_temp.swap('public.owner_channel_collect_orders(timestamptz)', $o$count(*) filter (where exists (select 1 from public.owner_channel_outbox b where b.id = o.outbox_id and b.kind = 'order_' || o.kind)) as c from$o$, $n$count(*) filter (where o.outbox_id is not null) as c from$n$);
drop function pg_temp.swap(text, text, text);
