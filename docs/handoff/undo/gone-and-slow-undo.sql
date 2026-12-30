-- Takes 20270113110000_gone_and_slow.sql back.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

select pg_temp.swap('public.public_read_health(text)', $n$ and not (i.failed_3h >= 5 and i.failed_3h * 50 >= i.reads_3h)))$n$, $o$ and i.failed = 0))$o$);
select pg_temp.swap('public.public_read_health(text)', $n$           -- and in the last three hours fewer than 5 failed reads, or fewer than 2 in 100.$n$, $o$           -- and no visitor left without an answer in the last 24 hours.$o$);
select pg_temp.swap('public.public_read_health(text)', $n$'last_incident_hour', i.last_hour, 'failed_3h', i.failed_3h, 'reads_3h', i.reads_3h, 'reads_bad', i.failed_3h >= 5 and i.failed_3h * 50 >= i.reads_3h,$n$, $o$'last_incident_hour', i.last_hour,$o$);
select pg_temp.swap('public.public_read_health(text)', $n$max(x.hour) filter (where x.failed + x.last_good_served > 0) as last_hour,
                 coalesce(sum(x.failed) filter (where x.hour > now() - interval '3 hours'), 0) as failed_3h, coalesce(sum(x.failed + x.last_good_served + x.good) filter (where x.hour > now() - interval '3 hours'), 0) as reads_3h$n$, $o$max(x.hour) as last_hour$o$);
select pg_temp.swap('public.watch_due(timestamptz)', $n$ + interval '30 seconds'
  union all
  select r.kind, c.store_code from public.watch_rules r cross join public.woo_site_checks c left join public.watch_state w on (w.kind, w.store_code) = (r.kind, c.store_code)
   where r.enabled and r.kind = 'site_products' and not c.ok and (p_now at time zone 'UTC')::time not between time '03:10' and time '04:20'
     and greatest(c.checked_at, coalesce(w.taken_at, '-infinity')) < p_now - make_interval(mins => r.every_closed) + interval '30 seconds'$n$, $o$ + interval '30 seconds'$o$);
select pg_temp.swap('public.owner_missing_products(text)', $n$           and (t.sku is null or b.sku = any(public.taager_not_found_now(p_store)) or$n$, $o$           and (t.sku is null or$o$);
select pg_temp.swap('public.woo_site_apply(text, text[], jsonb)', $n$  drop table _need;
  if cardinality(v_missing) = 0 and v_hooks_ok then
    update public.brain_health h set results = x.r, ok = not exists (select 1 from jsonb_array_elements(x.r) e where e->>'ok' = 'false')
      from (select b.id, (select jsonb_agg(case when e->>'name' = 'nightly order_site' then e || jsonb_build_object('ok', true, 'detail', 'looked at again ' || to_char(now() at time zone 'UTC', 'DD Mon HH24:MI') || ' UTC: ' || v_detail) else e end order by n) from jsonb_array_elements(b.results) with ordinality q(e, n)) as r
              from public.brain_health b where b.store_code = p_store and b.trigger = 'schedule' and b.checked_at > now() - interval '30 hours' order by b.checked_at desc limit 1) x
     where h.id = x.id and exists (select 1 from jsonb_array_elements(h.results) e where e->>'name' = 'nightly order_site' and e->>'ok' = 'false');
  end if;
  return$n$, $o$  drop table _need;
  return$o$);
select pg_temp.swap('public.woo_site_apply(text, text[], jsonb)', $n$    else format('all %s products are on the order site', v_required - cardinality(v_wait)) end;$n$, $o$    else format('all %s products are on the order site', v_required) end;$o$);
select pg_temp.swap('public.woo_site_apply(text, text[], jsonb)', $n$  if not v_refused then
    select coalesce(array_agg(x.sku order by x.sku), '{}') into v_wait from unnest(v_missing) x(sku) join public.taager_catalog t on (t.market, t.sku) = (p_store, x.sku) where not t.orderable;
    select coalesce(array_agg(x.sku order by x.sku), '{}') into v_missing from unnest(v_missing) x(sku) where not (x.sku = any(v_wait));
  end if;
  with back as ($n$, $o$  with back as ($o$);
select pg_temp.swap('public.woo_site_apply(text, text[], jsonb)', $n$ v_detail text; v_wait text[] := '{}';$n$, $o$ v_detail text;$o$);
select pg_temp.swap('public.woo_site_apply(text, text[], jsonb)', $n$b.paused->>'by' = 'brain' and b.paused->>'kind' = 'order_site' and (b.sku = any(coalesce(p_skus, '{}')) or not public.taager_gone(p_store, b.sku));
  select count(distinct sku)$n$, $o$b.paused->>'by' = 'brain' and b.paused->>'kind' = 'order_site';
  select count(distinct sku)$o$);
select pg_temp.swap('public.taager_import_end(text, uuid)', $n$  insert into public.taager_not_found(store_code, sku, at, source)
  select p_store, t.sku, clock_timestamp(), 'sync' from (select (e->>'productId')::bigint as pid, count(*) over () as n from public.taager_sync_batches b cross join lateral jsonb_array_elements(case when jsonb_typeof(b.errors) = 'array' then b.errors else '[]'::jsonb end) e
     where b.id = p_batch and e->>'status' in ('404', '410') and e->>'productId' ~ '^[0-9]{1,15}$') x join public.taager_catalog t on t.market = p_store and t.product_id = x.pid
   where x.n <= greatest(10, coalesce(v_rows, 0) / 50) on conflict (store_code, sku) do update set at = excluded.at, source = excluded.source;
  -- A sale that ran out by its own date since the last sync.$n$, $o$  -- A sale that ran out by its own date since the last sync.$o$);
select pg_temp.swap('public.brain_listing_state_base(text)', $n$      when t.item_type = 'bundle' and (t.pieces_unknown or exists (select 1 from jsonb_array_elements(public.taager_contents(t.detail)) c where c->>'sku' = any((select lost.skus from lost)::text[]))) then 'set_part_unknown'$n$, $o$      when t.item_type = 'bundle' and t.pieces_unknown then 'set_part_unknown'$o$);
select pg_temp.swap('public.brain_listing_state_base(text)', $n$      when b.sku = any((select lost.skus from lost)::text[]) then 'missing_from_catalogue'
      when exists (select 1 from public.taager_price_holds ph$n$, $o$      when exists (select 1 from public.taager_price_holds ph$o$);
select pg_temp.swap('public.brain_listing_state_base(text)', $n$ from (select public.store_last_sync(p_store) as at offset 0) x),
  lost as materialized (select public.taager_not_found_now(p_store) as skus)$n$, $o$ from (select public.store_last_sync(p_store) as at offset 0) x)$o$);
drop function public.taager_gone(text, text); drop function public.taager_not_found_now(text); drop function public.public_read_note(text, integer, integer); drop table public.taager_not_found;
alter table public.public_read_incidents drop column good;
delete from public.watch_state where kind = 'site_products'; delete from public.watch_rules where kind = 'site_products';
alter table public.watch_rules drop constraint watch_rules_kind_check, add constraint watch_rules_kind_check check (kind in ('dry_order', 'order_site', 'site_daily', 'errors', 'usage'));
