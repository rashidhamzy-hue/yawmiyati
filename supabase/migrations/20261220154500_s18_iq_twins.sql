-- Session 18, Iraq step 5 (20 Dec 2026). The look-alike check (store_twin_candidates) matched 3 pairs on shared title
-- words. Each pair was looked at side by side (the publish twin holds of build cefc0325 and d2849039): different products.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'iq', v.a::uuid, v.b::uuid, 'different', v.reason, now()
  from (values
    ('249527af-dc3b-45eb-9bb9-0bc711f58675', '747b267f-cb9a-41ae-9eaf-126f22dc15a6', 'session 18: 15499 small portable ice maker (8 cubes) vs 12069 countertop ice maker with front fan'),
    ('4afea024-83cf-43ea-9f27-0de7e501e4bc', 'f98d4eb1-e608-47e9-b5e9-cc3d38831ed2', 'session 18: GETSUN headlight spray 235 ml vs 20860 Flamingo headlight foam spray 220 ml'),
    ('252bb5dc-1bdf-4ba5-8264-839c1f09bd44', '63edf6df-28b3-4192-b530-feeb0515f40e', 'session 18: telescopic folding desk fan vs 10842 two-head neck fan')
  ) v(a, b, reason)
 where exists (select 1 from public.brain_listings l where l.listing_id = v.a::uuid)
   and exists (select 1 from public.brain_listings l where l.listing_id = v.b::uuid)
on conflict do nothing;
