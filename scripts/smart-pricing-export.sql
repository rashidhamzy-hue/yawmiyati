-- The private export for scripts/smart-pricing-sim.ts and scripts/basket-sim.ts (read-only; one JSON value). It holds supplier figures:
-- save the answer in session-work/ (git-ignored) or outside the repository, never commit it, and never run it through a GitHub
-- workflow, whose log is public. It needs the migration 20270201090000 (the two
-- kinds of comparison). Dollars are not in it: the script counts them at the reporting rates of brain/markets.ts.
set time zone 'UTC';
with src as materialized (select s.code, s.minor_digits, bs.delivery_rate_bps from public.stores s left join public.brain_settings bs on bs.store_code = s.code),
  shops as (select e.store_code, e.sku, jsonb_agg(jsonb_build_object('retailer', e.retailer, 'url', e.url, 'price', e.price_minor, 'delivery', e.delivery_minor, 'match', e.match,
        'confidence', e.confidence, 'credible', e.credible, 'source', e.source, 'seen_at', e.seen_at)) as list
    from public.market_price_evidence e group by 1, 2),
  -- A second-product price and a sale count when they hold for the next 24 hours, the same rule the store uses.
  c as (select src.code, src.minor_digits, src.delivery_rate_bps, x.*,
      case when (x.addon->>'price_minor')::bigint > 0 and (x.addon->>'cost_minor')::bigint between 1 and (x.addon->>'price_minor')::bigint and coalesce((x.addon->>'starts_at')::timestamptz <= now(), true)
        and coalesce((x.addon->>'expires_at')::timestamptz >= now() + interval '1 day', true) then jsonb_build_object('price', x.addon->'price_minor', 'cost', x.addon->'cost_minor') end as second,
      case when (x.sale->>'price_minor')::bigint > 0 and (x.sale->>'cost_minor')::bigint > 0 and coalesce((x.sale->>'starts_at')::timestamptz <= now(), true)
        and coalesce((x.sale->>'expires_at')::timestamptz >= now() + interval '1 day', true) then jsonb_build_object('price', x.sale->'price_minor', 'cost', x.sale->'cost_minor') end as sale_now
    from src cross join lateral public.store_listing_costs(src.code) x where x.visible)
select jsonb_object_agg(q.code, q.rows) as export from (
  select c.code, jsonb_agg(jsonb_build_object('title', c.title, 'category', c.category, 'price', c.price_minor, 'cost', c.cost_minor, 'floor', c.floor_minor,
      'max', public.taager_minor(coalesce(t.financials->'pricingRange'->'max', t.financials->'maxPrice'), c.minor_digits),
      'tiers', (select coalesce(jsonb_agg(jsonb_build_object('quantity', v.value->'quantity', 'price', v.value->'price_minor', 'cost', v.value->'cost_minor')), '[]'::jsonb)
                  from jsonb_array_elements(case when jsonb_typeof(c.tiers) = 'array' then c.tiers else '[]'::jsonb end) v),
      'second', c.second, 'sale', c.sale_now, 'not_featured', b.not_featured, 'owner_price', coalesce((b.pricing->>'owner_price')::boolean, false), 'is_bundle', coalesce(c.is_bundle, false),
      'role', b.pricing->'smart'->'role', 'delivery_rate_bps', c.delivery_rate_bps, 'shops', coalesce(shops.list, '[]'::jsonb), 'similar', d.door_minor,
      'rules', (select jsonb_build_object('real_above_bps', r.real_shop_above_bps, 'similar_above_bps', r.similar_store_above_bps, 'days', r.compare_days, 'rise_above_similar_bps', r.rise_above_similar_bps, 'first_rise_bps', r.first_rise_bps) from public.price_rules r where r.store_code = c.code)) order by c.sku) as rows
    from c join public.brain_listings b on (b.store_code, b.listing_id) = (c.code, c.listing_id)
    left join public.taager_catalog t on (t.market, t.sku) = (c.code, c.sku)
    left join shops on (shops.store_code, shops.sku) = (c.code, c.sku)
    left join lateral (select x.door_minor from public.similar_store_doors(c.code) x where x.sku = c.sku) d on true
   group by c.code) q;
