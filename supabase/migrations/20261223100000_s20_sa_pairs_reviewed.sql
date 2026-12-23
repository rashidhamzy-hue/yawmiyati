-- Session 20 (23 Dec 2026): the pairs held as possible look-alikes during Saudi Arabia's two passes, compared picture by picture:
-- different products. Recorded now, so the nightly duplicate check does not raise them again once they are on the order site.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'sa', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 23 Dec 2026 (session 20): different products', now()
  from (values (14239,16826), (15543,21287), (14477,22938), (20000,14383), (22627,20837), (13684,19120), (14465,15313), (23261,23011),
               (23067,17838), (21833,21889), (21896,19993), (23085,19619), (9591,22269), (17625,22500), (21061,20624), (23256,17354),
               (21677,13078), (22115,22183), (13216,13430), (20877,10732), (12748,22131), (20430,21695)) as p(x, y)
  join public.brain_listings a on a.store_code = 'sa' and a.taager_product_id = p.x
  join public.brain_listings b on b.store_code = 'sa' and b.taager_product_id = p.y
on conflict do nothing;
