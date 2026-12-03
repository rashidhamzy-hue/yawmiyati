-- The first live price audit (3 Dec 2026, 139 Saudi products) found two kinds of live offers that no rule supports.
-- 1. Delivery included on 9 products whose price was NOT set as a door price. They came from a separate proposer
--    ("best-ranked products that can carry the fee") that knew nothing of the margin band or of the cheapest seller:
--    4 of them earn under 15% after the fee, and most were already cheaper than every seller with the fee on top.
--    From now on a delivery-included offer is live only while the product's own price decision says the delivery fee
--    is inside the price (brain_listings.pricing.delivery_included); the proposer offers nothing else.
-- 2. A bigger quantity deal dearer per piece than a smaller one of the same product (3 for 449 beside 2 for 289).
--    The database now refuses it, so it leaves the store and the next proposal may replace it.
do $$
declare s text := pg_get_functiondef('public.store_offer_state(text)'::regprocedure);
  a1 text := $a$                  when o.price_minor <> c.price_minor then 'price_changed'$a$;
  b1 text := $b$                  when o.price_minor <> c.price_minor then 'price_changed'
                  when not coalesce((select (coalesce(bl.pricing, an.decision)->>'delivery_included')::boolean
                                       from public.brain_listings bl
                                       left join public.brain_product_analysis an
                                         on (an.run_id, an.store_code, an.product_id, an.variation_id) = (bl.run_id, p_store, bl.taager_product_id, bl.taager_variant_id)
                                      where bl.store_code = p_store and bl.listing_id = o.listing_id), false) then 'price_not_set_with_delivery'$b$;
  a2 text := $a$                  when q0.price_minor > floor(q0.quantity * q0.unit_price * 0.95) then 'saving_too_small'$a$;
  b2 text := $b$                  when q0.price_minor > floor(q0.quantity * q0.unit_price * 0.95) then 'saving_too_small'
                  when exists (select 1 from public.store_offers sm
                                where sm.store_code = p_store and sm.kind = 'quantity' and sm.status = 'approved' and sm.listing_id = q0.listing_id
                                  and sm.quantity < q0.quantity and sm.price_minor < sm.quantity * q0.unit_price
                                  and q0.price_minor * sm.quantity > sm.price_minor * q0.quantity) then 'dearer_per_piece_than_smaller_deal'$b$;
begin
  if (length(s) - length(replace(s, a1, ''))) / length(a1) <> 1 then raise exception 'offer_state_delivery_anchor'; end if;
  if (length(s) - length(replace(s, a2, ''))) / length(a2) <> 1 then raise exception 'offer_state_per_piece_anchor'; end if;
  execute replace(replace(s, a1, b1), a2, b2);
end $$;
