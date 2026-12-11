-- Session 13b (11 Dec 2026): the Saudi salad spinner was priced with delivery inside (119 SAR) and then got a
-- Taager-sale offer of 109 SAR; with both, the database refused its delivery-included offer (loss_after_delivery), so
-- the shopper paid the price AND the fee and the price audit flagged it every night. The rule is fixed in
-- brain/offers.ts (no sale on a door price that cannot carry it). Here the sale is withdrawn and the delivery-included
-- offer restored, only while it is the database's own verdict that nothing else is wrong with it.
update public.store_offers o set status = 'rejected', decided_at = now(), decided_via = 'claude'
 where o.store_code = 'sa' and o.kind = 'sale' and o.status = 'approved' and o.listing_id = '65d6b1b1-5c53-4c6e-b806-8f0668115f94'
   and exists (select 1 from public.brain_listings b where b.store_code = 'sa' and b.listing_id = o.listing_id and coalesce((b.pricing->>'delivery_included')::boolean, false));
update public.store_offers o set status = 'approved', decided_at = now(), decided_via = 'claude'
 where o.store_code = 'sa' and o.kind = 'delivery_included' and o.status = 'rejected' and o.listing_id = '65d6b1b1-5c53-4c6e-b806-8f0668115f94'
   and not exists (select 1 from public.store_offers s where s.store_code = 'sa' and s.listing_id = o.listing_id and s.kind = 'sale' and s.status = 'approved')
   and (select st.problem from public.store_offer_state('sa') st where st.id = o.id) is null;
