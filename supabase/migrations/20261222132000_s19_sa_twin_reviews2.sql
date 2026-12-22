-- Session 19 (22 Dec 2026): look-alike pairs in the store sa, compared picture against picture: different products.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'sa', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different', 'Looked at on 22 Dec 2026 (session 19): ' || t.why, now()
  from (values
    (14549, 13659, 'vented curl brush vs narrow teasing brush'),
    (17791, 17344, 'batana hair set vs herbal comb mask'),
    (14096, 7771, 'hand racket vs UV lamp trap'),
    (21950, 12317, 'clothes shelves vs bag pockets')
  ) as t(pa, pb, why)
  join public.brain_listings a on a.store_code = 'sa' and a.taager_product_id = t.pa
  join public.brain_listings b on b.store_code = 'sa' and b.taager_product_id = t.pb
on conflict do nothing;
