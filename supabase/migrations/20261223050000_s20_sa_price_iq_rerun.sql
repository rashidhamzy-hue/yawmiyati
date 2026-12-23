-- Session 20 (23 Dec 2026).
-- 1. Saudi 14184 (MOOGMAX headphones with speaker) stood at 159 SAR; Taager now allows 155 to 157. It moves to 157. Only if the price and
--    Taager's range are as read today.
do $$
declare n integer;
begin
  with u as (
    update public.brain_listings b set price_minor = 15700, updated_at = now()
     where b.store_code = 'sa' and b.taager_product_id = 14184 and b.price_minor = 15900
       and exists (select 1 from public.taager_catalog t where (t.market, t.sku) = (b.store_code, b.sku)
                     and t.financials->>'maxPrice' = '157' and t.financials->>'price' = '155')
    returning b.store_code, b.listing_id, b.variant_id),
  v as (update public.listing_variants x set price_minor = 15700 from u where (x.store_code, x.id) = (u.store_code, u.variant_id) returning 1),
  p as (update public.brain_reprice_proposals q set status = 'superseded' from u
         where (q.store_code, q.listing_id) = (u.store_code, u.listing_id) and q.status = 'proposed' returning 1),
  d as (update public.store_daily_offers o set status = 'rejected', decided_at = now(), decided_via = 'claude',
               meta = o.meta || jsonb_build_object('rejected_reason', 'the product was re-priced') from u
         where (o.store_code, o.listing_id) = (u.store_code, u.listing_id) and o.offer_day >= public.store_day('sa')
           and o.status in ('approved', 'proposed') returning 1)
  select count(*) into n from v;
  raise notice 's20 sa 14184: % price changed', n;
end $$;

-- 2. The owner ran "Taager add all" for Iraq: the order-site check brings its six waiting products back on sale.
select public.brain_daily_rerun('iq');
