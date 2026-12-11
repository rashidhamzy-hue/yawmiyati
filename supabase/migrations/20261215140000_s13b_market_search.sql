-- Session 13b (11 Dec 2026): today's web search for identical branded items at Saudi retailers. The prices found are
-- saved as shop evidence (the re-price rule then moves our price by itself), and one product that cannot compete even
-- at Taager's minimum price is hidden until the market or Taager's minimum changes.
insert into public.market_price_evidence (store_code, sku, url, retailer, title, price_minor, delivery_minor, match, confidence, credible, cited, source, seen_at)
select 'sa', v.sku, v.url, v.retailer, v.title, v.price_minor, null, 'exact', 0.9, true, true, 'web_search', now()
  from (values
    ('SA04030300ANUASER00', 'https://www.nahdionline.com/ar-sa/anua-niacinamide-10txa-4-dark-spot-correcting-serum-30ml/pdp/103226846', 'Nahdi', 'Anua Niacinamide 10% + TXA 4% Serum 30 ml', 8855),
    ('SA04030300ANUASER00', 'https://www.sephora.me/sa-en/p/niacinamide-10-txa-4-serum/P1000212545', 'Sephora', 'Anua Niacinamide 10 + TXA 4 Serum 30 ml', 9500),
    ('SA04030300ANUASER00', 'https://www.caretobeauty.com/sa/anua-niacinamide-10-txa-4-serum-30ml/', 'Care to Beauty', 'Anua Niacinamide 10% + TXA 4% Serum 30ml', 9711),
    ('SA04010800SEU50', 'https://www.nahdionline.com/en-sa/k-secret-seoul-1988-snail-93-rice-cream-100-ml/pdp/104260616', 'Nahdi', 'K-Secret Seoul 1988 Snail 93 Rice Cream 100 ml', 12650),
    ('SA040304TL0099', 'https://store.nana.sa/en/product/500-10298930', 'Nana', 'Karseell Collagen Hair Treatment Mask 500ml', 4675)
  ) as v(sku, url, retailer, title, price_minor)
 where exists (select 1 from public.brain_listings b where b.store_code = 'sa' and b.sku = v.sku)
   and not exists (select 1 from public.market_price_evidence e where e.store_code = 'sa' and e.sku = v.sku and e.url = v.url);

update public.brain_listings b
   set paused = jsonb_build_object('by', 'brain', 'kind', 'market_price', 'at', now(),
         'reason', 'Session 13b market comparison: Nana sells the identical Karseell collagen mask 500 ml for 46.75 SAR; Taager''s minimum selling price is 85 SAR before delivery, so no allowed price comes within 15% of the market. Returns when Taager''s minimum or the market price changes.'),
       updated_at = now()
 where b.store_code = 'sa' and b.sku = 'SA040304TL0099' and b.paused is null;

select public.brain_daily_rerun('sa');
