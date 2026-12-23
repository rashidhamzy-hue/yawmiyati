-- Session 20, 23 Dec 2026: Saudi look-alike pairs named after the last "add all" run, and two sets without an approved picture.

-- 1. Compared side by side: different products (another mould, size, power source or set).
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'sa', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 23 Dec 2026 (session 20): different products', now()
  from (values (4703,14040), (4703,14473), (4703,22242), (4703,14472), (4703,20779), (4703,20837), (4703,19914), (5602,22397),
               (13420,22661), (13684,13420), (14040,20598), (14047,22874), (14476,20598), (15789,21617), (15933,18922), (15975,18922),
               (16644,20598), (17354,19779), (18565,15273), (18565,22439), (18922,15008), (19400,18563), (19525,13420), (19585,20300),
               (19689,20598), (19779,18581), (19830,15454), (19952,23275), (20300,20021), (20493,19587), (20837,22739), (21643,14489),
               (21643,18544), (21643,22440), (21643,22492), (21643,21495), (21884,20493), (21953,12748), (22397,14239), (22397,21778),
               (22397,19891), (22397,23075), (22397,16826), (22397,17228), (22739,22865), (23011,21643), (23154,23275), (23272,23003),
               (23272,22265), (23272,23261), (23272,23011), (23272,14209), (23272,22492)) as p(x, y)
  join public.brain_listings a on a.store_code = 'sa' and a.taager_product_id = p.x
  join public.brain_listings b on b.store_code = 'sa' and b.taager_product_id = p.y
on conflict do nothing;

-- 2. One true duplicate: the same 1 kg jar and brush under two SKUs. The cheaper one (21953) stays.
select public.brain_retire_listing('sa', array(select listing_id from public.brain_listings where store_code = 'sa' and taager_product_id = 22131),
  'Duplicate (session 20): the same waterproof glue jar and brush as 21953; the cheaper one stays.');

-- 3. The serum set: its first picture shows all three bottles (looked at full size). A republish had dropped the approval.
update public.brain_listings b
   set extras = b.extras || jsonb_build_object('bundle_picture_ok', b.media->0->>'id'), updated_at = now()
 where b.store_code = 'sa' and b.taager_product_id = 19030 and b.media->0->>'id' = '01f8988d-b516-4505-8f83-13c123b0215b.jpg';

-- 4. The Iraqi mist brush sold as two pieces: the supplier's texts disagree on the piece count and the photo shows one brush from both sides. Hidden.
update public.brain_listings b
   set paused = jsonb_build_object('kind', 'main_picture', 'by', 'session', 'at', now(),
         'seen', (select jsonb_agg(regexp_replace(u, '^.*/', '')) from public.taager_catalog k, jsonb_array_elements_text(k.detail->'variant'->'images') u
                   where k.market = 'iq' and k.sku = b.sku),
         'reason', 'Session 20: the supplier states both one and two pieces, and no photo shows two brushes.'), updated_at = now()
 where b.store_code = 'iq' and b.taager_product_id = 23149;

select public.brain_daily_rerun_all(now() + interval '2 minutes');
