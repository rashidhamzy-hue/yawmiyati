-- Two false alarms on the owner's page (owner, 30 December 2026; docs/handoff/WATCH.md).
--   1. A product Taager answers with "not found" (404) although its last file still lists it is not sold, in no store page, set or order, until its product
--      page is read well again. On the order site only products that Taager still has, and has in stock, are missing: only those can be added there.
--   2. "Store speed" goes red when a real share of the shoppers' product reads fails, not at a single one.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

-- ---- 1. gone at Taager ----
create table public.taager_not_found (store_code text not null references public.stores(code), sku text not null, at timestamptz not null default now(), source text not null check (source in ('sync', 'owner')), primary key (store_code, sku));
alter table public.taager_not_found enable row level security; revoke all on public.taager_not_found from public, anon, authenticated;
/** The codes that count as gone now: "not found" was the last answer about them. A later good read of the product page ends it by itself. */
create function public.taager_not_found_now(p_store text) returns text[] language sql stable security definer set search_path to '' as $$
  select coalesce(array_agg(g.sku), '{}') from public.taager_not_found g left join public.taager_catalog t on (t.market, t.sku) = (g.store_code, g.sku) where g.store_code = p_store and g.at > coalesce(t.detail_synced_at, '-infinity') $$;
/** Not in the catalogue, not in Taager's last whole file, or answered "not found". */
create function public.taager_gone(p_store text, p_sku text) returns boolean language sql stable security definer set search_path to '' as $$
  select not exists (select 1 from public.taager_catalog t where t.market = p_store and t.sku = p_sku)
      or p_sku = any(public.taager_not_found_now(p_store))
      or exists (select 1 from public.taager_catalog t, lateral (select b.id, b.completed_at from public.taager_sync_batches b where b.market = p_store and b.is_full and b.completed_at is not null order by b.completed_at desc limit 1) f
                  where t.market = p_store and t.sku = p_sku and t.seen_in_full_batch is distinct from f.id and t.synced_at < f.completed_at) $$;

-- Every page, list, set and order asks this one rule.
select pg_temp.swap('public.brain_listing_state_base(text)', $o$ from (select public.store_last_sync(p_store) as at offset 0) x)$o$, $n$ from (select public.store_last_sync(p_store) as at offset 0) x),
  lost as materialized (select public.taager_not_found_now(p_store) as skus)$n$);
select pg_temp.swap('public.brain_listing_state_base(text)', $o$      when exists (select 1 from public.taager_price_holds ph$o$, $n$      when b.sku = any((select lost.skus from lost)::text[]) then 'missing_from_catalogue'
      when exists (select 1 from public.taager_price_holds ph$n$);
select pg_temp.swap('public.brain_listing_state_base(text)', $o$      when t.item_type = 'bundle' and t.pieces_unknown then 'set_part_unknown'$o$, $n$      when t.item_type = 'bundle' and (t.pieces_unknown or exists (select 1 from jsonb_array_elements(public.taager_contents(t.detail)) c where c->>'sku' = any((select lost.skus from lost)::text[]))) then 'set_part_unknown'$n$);

-- The sync has always sent Taager's "not found" answers along; now they count. Very many at once is trouble at Taager, not products that left.
select pg_temp.swap('public.taager_import_end(text, uuid)', $o$  -- A sale that ran out by its own date since the last sync.$o$, $n$  insert into public.taager_not_found(store_code, sku, at, source)
  select p_store, t.sku, clock_timestamp(), 'sync' from (select (e->>'productId')::bigint as pid, count(*) over () as n from public.taager_sync_batches b cross join lateral jsonb_array_elements(case when jsonb_typeof(b.errors) = 'array' then b.errors else '[]'::jsonb end) e
     where b.id = p_batch and e->>'status' in ('404', '410') and e->>'productId' ~ '^[0-9]{1,15}$') x join public.taager_catalog t on t.market = p_store and t.product_id = x.pid
   where x.n <= greatest(10, coalesce(v_rows, 0) / 50) on conflict (store_code, sku) do update set at = excluded.at, source = excluded.source;
  -- A sale that ran out by its own date since the last sync.$n$);

-- The order site: a product that is gone is not needed there; one that is out of stock at Taager cannot be added now, so it waits without an alarm.
-- It stays hidden (as before) until the site holds it, and it is missing again the day it is back in stock.
select pg_temp.swap('public.woo_site_apply(text, text[], jsonb)', $o$b.paused->>'by' = 'brain' and b.paused->>'kind' = 'order_site';
  select count(distinct sku)$o$, $n$b.paused->>'by' = 'brain' and b.paused->>'kind' = 'order_site' and (b.sku = any(coalesce(p_skus, '{}')) or not public.taager_gone(p_store, b.sku));
  select count(distinct sku)$n$);
select pg_temp.swap('public.woo_site_apply(text, text[], jsonb)', $o$ v_detail text;$o$, $n$ v_detail text; v_wait text[] := '{}';$n$);
select pg_temp.swap('public.woo_site_apply(text, text[], jsonb)', $o$  with back as ($o$, $n$  if not v_refused then
    select coalesce(array_agg(x.sku order by x.sku), '{}') into v_wait from unnest(v_missing) x(sku) join public.taager_catalog t on (t.market, t.sku) = (p_store, x.sku) where not t.orderable;
    select coalesce(array_agg(x.sku order by x.sku), '{}') into v_missing from unnest(v_missing) x(sku) where not (x.sku = any(v_wait));
  end if;
  with back as ($n$);
select pg_temp.swap('public.woo_site_apply(text, text[], jsonb)', $o$    else format('all %s products are on the order site', v_required) end;$o$, $n$    else format('all %s products are on the order site', v_required - cardinality(v_wait)) end;$n$);
-- A later look corrects last night's red step, for everyone who reads it: the problem closes by itself, the same day.
select pg_temp.swap('public.woo_site_apply(text, text[], jsonb)', $o$  drop table _need;
  return$o$, $n$  drop table _need;
  if cardinality(v_missing) = 0 and v_hooks_ok then
    update public.brain_health h set results = x.r, ok = not exists (select 1 from jsonb_array_elements(x.r) e where e->>'ok' = 'false')
      from (select b.id, (select jsonb_agg(case when e->>'name' = 'nightly order_site' then e || jsonb_build_object('ok', true, 'detail', 'looked at again ' || to_char(now() at time zone 'UTC', 'DD Mon HH24:MI') || ' UTC: ' || v_detail) else e end order by n) from jsonb_array_elements(b.results) with ordinality q(e, n)) as r
              from public.brain_health b where b.store_code = p_store and b.trigger = 'schedule' and b.checked_at > now() - interval '30 hours' order by b.checked_at desc limit 1) x
     where h.id = x.id and exists (select 1 from jsonb_array_elements(h.results) e where e->>'name' = 'nightly order_site' and e->>'ok' = 'false');
  end if;
  return$n$);
select pg_temp.swap('public.owner_missing_products(text)', $o$           and (t.sku is null or$o$, $n$           and (t.sku is null or b.sku = any(public.taager_not_found_now(p_store)) or$n$);

-- While something is missing on an order site, the watcher reads that site again every hour: after "Taager add all" nobody waits for the night.
alter table public.watch_rules drop constraint watch_rules_kind_check, add constraint watch_rules_kind_check check (kind in ('dry_order', 'order_site', 'site_daily', 'errors', 'usage', 'pages', 'site_products'));
insert into public.watch_rules values ('site_products', true, 60, 60, 1);
select pg_temp.swap('public.watch_due(timestamptz)', $o$ + interval '30 seconds'$o$, $n$ + interval '30 seconds'
  union all
  select r.kind, c.store_code from public.watch_rules r cross join public.woo_site_checks c left join public.watch_state w on (w.kind, w.store_code) = (r.kind, c.store_code)
   where r.enabled and r.kind = 'site_products' and not c.ok and (p_now at time zone 'UTC')::time not between time '03:10' and time '04:20'
     and greatest(c.checked_at, coalesce(w.taken_at, '-infinity')) < p_now - make_interval(mins => r.every_closed) + interval '30 seconds'$n$);

-- Egypt, 30 December 2026: the owner's "Taager add all" got "Taager no longer has it (404)" for product 2547, which that morning's file still listed.
insert into public.taager_not_found(store_code, sku, source) select 'eg', b.sku, 'owner' from public.brain_listings b where b.store_code = 'eg' and b.sku = '03BACO99' and b.taager_product_id = 2547;

-- ---- 2. store speed ----
-- How many reads went well: about one in fifty is counted, for fifty. Without it nobody could say what one failure means.
alter table public.public_read_incidents add column good integer not null default 0;
create function public.public_read_note(p_store text, p_good integer, p_failed integer) returns void language plpgsql security definer set search_path to '' as $$
declare g integer := least(greatest(coalesce(p_good, 0), 0), 50); f integer := least(greatest(coalesce(p_failed, 0), 0), 50);
begin
  if g + f = 0 or not exists (select 1 from public.stores where code = p_store) then return; end if;
  insert into public.public_read_incidents as i (store_code, hour, good, failed) values (p_store, date_trunc('hour', now()), g, f)
    on conflict (store_code, hour) do update set good = least(i.good + excluded.good, 100000000), failed = least(i.failed + excluded.failed, 100000);
end $$;
select pg_temp.swap('public.public_read_health(text)', $o$max(x.hour) as last_hour$o$, $n$max(x.hour) filter (where x.failed + x.last_good_served > 0) as last_hour,
                 coalesce(sum(x.failed) filter (where x.hour > now() - interval '3 hours'), 0) as failed_3h, coalesce(sum(x.failed + x.last_good_served + x.good) filter (where x.hour > now() - interval '3 hours'), 0) as reads_3h$n$);
select pg_temp.swap('public.public_read_health(text)', $o$'last_incident_hour', i.last_hour,$o$, $n$'last_incident_hour', i.last_hour, 'failed_3h', i.failed_3h, 'reads_3h', i.reads_3h, 'reads_bad', i.failed_3h >= 5 and i.failed_3h * 50 >= i.reads_3h,$n$);
select pg_temp.swap('public.public_read_health(text)', $o$           -- and no visitor left without an answer in the last 24 hours.$o$, $n$           -- and in the last three hours fewer than 5 failed reads, or fewer than 2 in 100.$n$);
select pg_temp.swap('public.public_read_health(text)', $o$ and i.failed = 0))$o$, $n$ and not (i.failed_3h >= 5 and i.failed_3h * 50 >= i.reads_3h)))$n$);

revoke all on function public.taager_not_found_now(text) from public, anon, authenticated; revoke all on function public.taager_gone(text, text) from public, anon, authenticated;
revoke all on function public.public_read_note(text, integer, integer) from public; grant execute on function public.public_read_note(text, integer, integer) to anon, authenticated, service_role;
