-- Session 18 (21 Dec 2026), Saudi: two look-alike candidates that appeared once 16826 and 19559 had their sections
-- back (20261221190000). Looked at side by side: 16826 is a DENX street light, 21778 a panel flood light with a
-- separate solar panel; 18967 is a 1.5 l BTF pot with a steaming bowl, 19559 a DENX pot with a glass lid and steam
-- basket. Different products.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'sa', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 21 Dec 2026 (session 18, step 2): different products (design, brand or contents).', now()
  from (values (16826, 21778), (18967, 19559)) as p(pa, pb)
  join public.brain_listings a on a.store_code = 'sa' and a.taager_product_id = p.pa
  join public.brain_listings b on b.store_code = 'sa' and b.taager_product_id = p.pb
on conflict do nothing;
