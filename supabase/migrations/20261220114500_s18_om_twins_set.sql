-- Session 18, Oman step 5 (20 Dec 2026). The look-alike check (store_twin_candidates) matched 7 pairs on shared title
-- words. Each pair was looked at (titles and Taager's first photos): different products, recorded as such.
-- Set 83b120d2 holds 21331 (foot massager), which is not shown (its Taager stock reading is older than 72 hours):
-- withdrawn so no set offers a piece the store does not show.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'om', v.a::uuid, v.b::uuid, 'different', v.reason, now()
  from (values
    ('183bc6de-4882-44f1-bcd2-707c9e4942a8', '4abf8cca-ccd6-4d5a-845d-657b761e9bef', 'session 18: 15520 six-head back massager vs 16571 shawl kneading massager with heat'),
    ('9d11407b-9f30-408e-a94f-4aa5df8790bc', 'd48df227-5ac6-4879-bd44-018a3e1b5e90', 'session 18: 22094 11-piece tube band set with handles vs 19354 ankle-strap glute band set'),
    ('539526eb-72c7-4fc2-83b9-d376c41cd711', 'de7d5e8a-59ab-4330-9749-4a910c8f53f6', 'session 18: 21254 500 W chopper with glass bowl vs 21146 1800 W mincer with 8 l steel bowl'),
    ('b5978be5-7bb5-457b-99a3-20ee5a10482c', 'f570a7b5-9500-4626-a188-f4bca3dc273f', 'session 18: 21248 7.5 l cooler box vs 15722 8 l cube mini fridge with handle'),
    ('3a7c003d-b44f-443a-8c27-cb152ba2b613', 'f9726732-7af1-49af-9f5b-a32d165fd7f4', 'session 18: 11380 3-in-1 grater vs 18827 multi-blade mandoline slicer'),
    ('539526eb-72c7-4fc2-83b9-d376c41cd711', 'fdd51ce1-5d0c-450f-b608-235d73566146', 'session 18: 21254 bowl chopper vs 18280 50 W electric slicer-grater'),
    ('807a5fb7-5dc7-409e-8cc7-30b814327d57', 'fdd51ce1-5d0c-450f-b608-235d73566146', 'session 18: 17482 centrifugal juicer vs 18280 electric slicer-grater')
  ) v(a, b, reason)
 where exists (select 1 from public.brain_listings l where l.listing_id = v.a::uuid)
   and exists (select 1 from public.brain_listings l where l.listing_id = v.b::uuid)
on conflict do nothing;

update public.store_offers set status = 'rejected'
 where store_code = 'om' and id = '83b120d2-fc49-42fe-a66a-8c2d0e2ce11d' and kind = 'bundle' and status = 'approved';
