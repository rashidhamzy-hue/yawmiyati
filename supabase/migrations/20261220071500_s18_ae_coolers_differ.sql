-- Session 18 (20 Dec 2026): UAE's nightly brief flags the two desert coolers as a possible pair. Compared side by side on
-- Taager's photos in session 18 they are different models: 14974 is a 20 L white unit with a black grille, 14732 a beige
-- 28 L unit with louvres. Recorded as different (store_duplicate_reviews), both in either order.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'ae', a::uuid, b::uuid, 'different',
       'session 18: different desert coolers (20 L white with a black grille vs 28 L beige with louvres), compared on Taager photos', now()
  from (values ('299170a4-fc46-4c6b-b11d-96957d5e2e26', '6667a12c-48ac-401a-bb93-978129d3a3b4'),
               ('6667a12c-48ac-401a-bb93-978129d3a3b4', '299170a4-fc46-4c6b-b11d-96957d5e2e26')) v(a, b)
 where exists (select 1 from public.brain_listings where listing_id = '6667a12c-48ac-401a-bb93-978129d3a3b4')
on conflict do nothing;
