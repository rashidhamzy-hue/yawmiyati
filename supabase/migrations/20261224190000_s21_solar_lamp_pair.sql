-- Session 21 (24 Dec 2026): a wall lamp with a remote control and a handheld camping light, compared by their photos.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'eg', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 24 Dec 2026 (session 21): different products', now()
  from public.brain_listings a join public.brain_listings b on b.store_code = 'eg' and b.taager_product_id = 8110
 where a.store_code = 'eg' and a.taager_product_id = 547
on conflict do nothing;
