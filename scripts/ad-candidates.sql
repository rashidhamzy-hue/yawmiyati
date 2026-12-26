-- The private export for scripts/ad-candidates.ts (read-only; one JSON value). Run it with read-only SQL from 29 December
-- 2026 on, save the answer as session-work/ad-candidates.json (git-ignored) and never commit it: it holds supplier figures.
-- `rate_bps` is not in it: the script uses the store's planning rate. A competitor counts when it is an identical item, credible, and not another Taager seller.
select coalesce(jsonb_agg(jsonb_build_object(
  'store', b.store_code, 'sku', b.sku, 'title', left(b.page->>'title', 80), 'price_minor', b.price_minor,
  'on_sale', b.paused is null, 'not_featured', coalesce(b.not_featured, false), 'flexible', coalesce(b.pricing->'profit_level'->>'level', '') = 'flexible',
  'free_from', (select o.price_minor from public.store_offer_state(b.store_code) o where o.kind = 'free_delivery' and o.status = 'approved' and o.problem is null limit 1),
  'cost', t.financials->>'originalPrice', 'minimum', t.financials->>'price',
  'competitors', (select coalesce(jsonb_agg(jsonb_build_object('price_minor', e.price_minor, 'delivery_minor', e.delivery_minor, 'url', e.url, 'source', e.source)), '[]'::jsonb)
     from public.market_price_evidence e where e.store_code = b.store_code and e.sku = b.sku and e.match = 'exact' and e.credible)
) order by b.store_code, b.sku), '[]'::jsonb)
from public.brain_listings b
left join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
where b.paused is null;
