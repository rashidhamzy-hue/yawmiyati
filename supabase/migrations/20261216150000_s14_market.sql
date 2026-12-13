-- Session 14 (13 Dec 2026), market comparison batch 1 (claude/market-comparison-2026-12-13.md). Delivered totals on
-- both sides. Two high-confidence matches (same brand, product and size) where the Saudi door total stays more than
-- 15% above the market at every price the rules allow: hidden (paused.kind = market_price). Their Nahdi prices are
-- saved as exact, credible evidence with Nahdi's delivery fee (12 SAR under 150 SAR, nahdionline.com shipping page).
insert into public.market_price_evidence(store_code, sku, url, retailer, title, price_minor, delivery_minor, match, confidence, credible, cited, source, seen_at)
values
  ('sa', 'SA04030400FINP00', 'https://nahdionline.com/en-sa/fino-premium-touch-hair-oil-70ml/pdp/103220698', 'Nahdi', 'Fino Premium Touch Hair Oil 70ml', 4495, 1200, 'exact', 0.95, true, true, 'web_search', now()),
  ('sa', 'SA04030300ANUASER00', 'https://www.nahdionline.com/ar-sa/anua-niacinamide-10txa-4-dark-spot-correcting-serum-30ml/pdp/103226846', 'Nahdi', 'Anua Niacinamide 10% + TXA 4% Serum 30ml', 8855, 1200, 'exact', 0.95, true, true, 'web_search', now())
on conflict (store_code, sku, url) do update set price_minor = excluded.price_minor, delivery_minor = excluded.delivery_minor, match = excluded.match,
  confidence = excluded.confidence, credible = true, cited = true, seen_at = excluded.seen_at;

update public.brain_listings b
   set paused = jsonb_build_object('by', 'brain', 'kind', 'market_price', 'at', now(), 'reason', t.reason), updated_at = now()
  from (values
    ('7cf2a0c8-fe54-4687-a44e-9ed8db483c5d', 'Session 14 market comparison (high confidence): Nahdi sells the identical Shiseido Fino Premium Touch hair oil 70 ml for 44.95 SAR + 12 SAR delivery (56.95 delivered, 13 Dec 2026); our door total is 157 SAR and Taager''s minimum alone (90 SAR) plus delivery is 118. No allowed price comes within 15%.'),
    ('bdb7eed4-ec96-42a3-b335-a4829acc5fd8', 'Session 14 market comparison (high confidence): Nahdi sells the identical Anua Niacinamide 10% + TXA 4% serum 30 ml for 88.55 SAR + 12 SAR delivery (100.55 delivered, 13 Dec 2026); our door total is 117 SAR (16% dearer) and the rules allow no lower price.')
  ) as t(listing, reason)
 where b.store_code = 'sa' and b.listing_id = t.listing::uuid and b.paused is null;
