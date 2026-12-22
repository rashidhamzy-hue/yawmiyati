-- Session 19 (22 Dec 2026): look-alike pairs in the store sa, compared picture against picture: different products.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'sa', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different', 'Looked at on 22 Dec 2026 (session 19): ' || t.why, now()
  from (values
    (16447, 15043, 'stadium seat vs reclining lounger'),
    (16828, 15043, 'camping chair with foot rest vs steel recliner'),
    (23155, 15043, 'floor chair vs steel recliner'),
    (12162, 15043, 'chair with sun shade vs steel recliner'),
    (15305, 23158, 'moulded tub on legs vs fabric tub'),
    (21974, 22177, 'back loofah alone vs peach scrub set')
  ) as t(pa, pb, why)
  join public.brain_listings a on a.store_code = 'sa' and a.taager_product_id = t.pa
  join public.brain_listings b on b.store_code = 'sa' and b.taager_product_id = t.pb
on conflict do nothing;
