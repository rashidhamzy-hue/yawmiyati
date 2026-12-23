-- Session 20 (23 Dec 2026): the two returned Saudi products (17163, 17316) against the four look-alikes the nightly check found,
-- photos and supplier data side by side: a stool against two chairs with backs, an ice bath against a floor seat, and a 25 cm
-- black stool against a wider beige one with a mesh pocket, a shoulder strap and another foot (23064). All different.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'sa', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 23 Dec 2026 (session 20): different products', now()
  from (values (17316, 17871), (17316, 23154), (17316, 23064), (17163, 22373)) as v(x, y)
  join public.brain_listings a on a.store_code = 'sa' and a.taager_product_id = v.x
  join public.brain_listings b on b.store_code = 'sa' and b.taager_product_id = v.y
on conflict do nothing;
