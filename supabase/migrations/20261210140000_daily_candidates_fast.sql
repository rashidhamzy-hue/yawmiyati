-- Session 8 (3 Dec 2026): the daily loop's "new products" step timed out.
--
-- brain_daily_candidates ranked every orderable Taager row while carrying its whole listing and detail (large JSON)
-- through the sort, then kept 60. With 4,225 Saudi rows and 50,000 analysis rows it took 4.6 s alone and went over the
-- statement limit inside the loop ("new_products: failed … 57014"). The same ranking now runs on the narrow columns
-- and only the chosen rows are read in full (0.34 s on staging). Rows that tie (imported in the same batch, same
-- stock movement) are now ordered by SKU, so the answer no longer changes from one call to the next. An index serves
-- the "rejected by the owner" check.
create index if not exists brain_product_analysis_rejected
  on public.brain_product_analysis (store_code, product_id) where owner_decision = 'rejected';

create or replace function public.brain_daily_candidates(p_store text, p_limit integer default 60) returns jsonb
language sql stable security definer set search_path = '' as $$
  with ranked as (
    select t.sku, coalesce(v.per_day, 0) as stock_per_day,
           row_number() over (order by (public.taager_utc(t.listing->>'createdAt') > now() - interval '30 days') desc nulls last, coalesce(v.per_day, 0) desc, t.first_seen_at desc, t.sku) as rn
      from public.taager_catalog t
      join public.brain_settings bs on bs.store_code = p_store
      left join public.taager_stock_velocity(p_store) v on v.sku = t.sku
     where t.market = p_store
       and t.synced_at > now() - make_interval(hours => bs.stock_max_age_hours)
       and public.taager_row_orderable(t.listing, t.detail)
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
