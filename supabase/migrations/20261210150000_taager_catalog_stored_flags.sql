-- Session 8 (4 Dec 2026): the daily loop's "new products" step still timed out at 03:20 UTC.
--
-- 20261210140000 made brain_daily_candidates rank on narrow columns, but deciding which rows are orderable still read
-- every Saudi row's whole listing and detail JSON (4,225 rows, about 37,000 pages). 0.3 s on an idle database,
-- 5.8 s an hour after the loop, and over the 8 s limit at 03:20 when the five stores' loops run together.
-- Both answers depend only on the row, so they are stored on the row when Taager data is written, and read from there.
alter table public.taager_catalog
  add column if not exists orderable boolean generated always as (public.taager_row_orderable(listing, detail)) stored,
  add column if not exists taager_created_at timestamptz generated always as (public.taager_utc(listing->>'createdAt')) stored;
create index if not exists taager_catalog_market_orderable on public.taager_catalog (market) where orderable;

create or replace function public.brain_daily_candidates(p_store text, p_limit integer default 60) returns jsonb
language sql stable security definer set search_path = '' as $$
  with ranked as (
    select t.sku, coalesce(v.per_day, 0) as stock_per_day,
           row_number() over (order by (t.taager_created_at > now() - interval '30 days') desc nulls last, coalesce(v.per_day, 0) desc, t.first_seen_at desc, t.sku) as rn
      from public.taager_catalog t
      join public.brain_settings bs on bs.store_code = p_store
      left join public.taager_stock_velocity(p_store) v on v.sku = t.sku
     where t.market = p_store
       and t.orderable
       and t.synced_at > now() - make_interval(hours => bs.stock_max_age_hours)
       and not exists (select 1 from public.brain_listings b where (b.store_code, b.sku) = (p_store, t.sku))
       and not exists (select 1 from public.brain_product_analysis a where a.store_code = p_store and a.product_id = t.product_id and a.owner_decision = 'rejected')
       and not exists (select 1 from public.brain_daily_proposals p where p.store_code = p_store and p.kind = 'add_product' and p.ref = t.sku and p.status = 'rejected')
  )
  select coalesce(jsonb_agg((to_jsonb(x) - 'rn') order by x.rn), '[]'::jsonb) from (
    select t.market, t.sku, t.product_id, t.variant_id, t.item_type, t.name, t.listing, t.detail, t.alternatives, t.financials, t.synced_at, t.price_changed_at,
           r.stock_per_day, r.rn
      from ranked r join public.taager_catalog t on t.market = p_store and t.sku = r.sku
     where r.rn <= least(greatest(p_limit, 1), 200)
  ) x
$$;
