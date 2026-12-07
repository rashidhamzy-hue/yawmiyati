-- Session 9, part 2 (7 Dec 2026): free delivery in the four newer stores, checked as Saudi's was (session 8).
-- The thinnest basket that reaches the threshold must keep the store's floor after we pay the delivery: US$3 (it was
-- US$1). With the same rule as before (a product counts when its margin covers fee + keep at the threshold, and the
-- threshold is where a product at the band's 15% minimum counts) the thresholds move:
--   UAE  150 -> 200 AED     (all 31 single products count; 15 reach it with two pieces; typical order keeps about US$7.90)
--   Egypt 1,300 -> 1,700 EGP (all count)
--   Iraq 70,000 -> 75,000 IQD (all 36 count; 21 reach it with two pieces)
--   Oman 23 -> 28 OMR        (all count; delivery there costs us 3 OMR, about US$7.80)
-- Saudi (300 SAR, keeps US$5) is unchanged.
update public.store_commerce_facts set free_delivery_keep_minor = margin_floor_minor
 where store_code in ('ae', 'om', 'eg', 'iq') and free_delivery_keep_minor < margin_floor_minor;

update public.store_offers o
   set price_minor = v.threshold,
       meta = coalesce(o.meta, '{}'::jsonb) || jsonb_build_object('min_margin_bps', ceil((f.delivery_fee_minor + f.free_delivery_keep_minor) * 10000.0 / v.threshold)::int,
                                                                   'note', 'session 9: the thinnest basket keeps the US$3 floor'),
       decided_via = 'claude', decided_at = now()
  from (values ('ae', 20000::bigint), ('eg', 170000), ('iq', 75000000), ('om', 28000)) as v(store, threshold)
  join public.store_commerce_facts f on f.store_code = v.store
 where o.store_code = v.store and o.kind = 'free_delivery' and o.status = 'approved' and o.price_minor < v.threshold;
