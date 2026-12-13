-- Session 16 (13 Dec 2026), Oman wave 2 (build af66a930): 5 products published.
-- * The electric drum slicer passes with its supplier photo (looked at by the session at full size with its gallery and
--   section; held at publish against the glass-bowl chopper, a different product).
-- * Four picks without a passing photo were published hidden and get their studio picture: rotating grain dispenser,
--   shower head, folding camping lounger, DENX 500 W solar floodlight.
-- Then the Oman nightly loop by hand.
update public.brain_listings b
   set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', '4fcdbf5e-0834-4c98-885c-26d9857267f3.jpg', 'section_ok', 'kitchen',
         'gallery_ok', (select jsonb_agg(m->>'id' order by ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord))),
       updated_at = now()
 where b.store_code = 'om' and b.listing_id = 'fdd51ce1-5d0c-450f-b608-235d73566146'
   and b.media->0->>'id' = '4fcdbf5e-0834-4c98-885c-26d9857267f3.jpg' and b.category = 'kitchen';
-- Taager names some photos with an upper-case extension (….PNG): the source-photo check now ignores case.
alter table public.studio_pictures drop constraint if exists studio_pictures_source_photo_check;
alter table public.studio_pictures add constraint studio_pictures_source_photo_check
  check (source_photo ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpe?g|png|webp)$');
-- The studio pictures (products hidden for their main picture come back with a studio picture (scripts/picture-studio.py:
-- the supplier's own photo cut out locally and centred on white). Each was judged at full size beside its original by a
-- helper and again by the session against docs/DESIGN-SYSTEM.md ("Main picture"); the workflow "Studio pictures upload"
-- re-made each one from the supplier photo, matched it to the approved outline and put it in the bucket product-media.
insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
  ('studio-fee2bf14-afb3-4046-8d70-1e5897c52d8b.jpg', '0ea72c93-bf3b-49a2-b171-ee47001bb356.PNG', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [109, 60, 543, 517], "product_px": 458, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 578, '21e0cd0842557633402578947874968cb752cc66ef50c7977571e23e1ba8c0d7', '3256efc2ec5ecde0be762501d6357296d5ef777d4c40fdd693e4ddd02c2d7175', 'session-16', 'photo 4, 458 px; kitchen counter, sink and plant removed; empty dispenser whole, transparent dome and lid intact, no fringe'),
  ('studio-3c858b10-5d12-42e7-89b8-4f5c2ba0d3da.jpg', '3a201df1-8164-4d27-a24c-071bb3af2622.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [33, 22, 242, 578], "product_px": 557, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 701, '9e9e6468d076dae3ecefd243650c2e7b8595c388b1548c4f0ab5a6cc9ee9735b', '799d3111eed95b4b6125a90cb2a15be7c075b85c9958bae78d3bec8460f53608', 'session-16', 'poster photo 6, 557 px, no edge; blue background, Arabic/English text and order button dropped; whole head to threaded end, no blue fringe on zoom'),
  ('studio-d7180afb-46fb-48d6-8350-d77fc387e7ca.jpg', '787ee782-6dba-41a4-996f-c32af0dc6cde.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [34, 124, 543, 482], "product_px": 510, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 642, '56d9a46c9ef08461b4288dfbf6447a729d9cf66af449dbe5a2c0a215136422f8', '90bdb9e386474e63a219d1f7e8de4f26905e1c6c2d2ee6cdf16d1bfeabb7b5ed', 'session-16', 'photo 5, 510 px; dimension lines and cm labels dropped; whole chair with all feet and footrest hook, clean outline. Title names no colour; supplier photos show beige, navy, white and black, so photo 4 (two chairs in other colours) dropped from gallery; delivered colour unconfirmed'),
  ('studio-aed3ae36-5eee-4ece-ba72-42f064a2dc6a.jpg', '447d697a-3215-4ecc-adc3-375d7439f7c6.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [68, 171, 526, 458], "product_px": 459, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 579, '3fa58ac0dc5a706869d6e615ae22f2209e9ec2356fe6a3be13a0e219f1a75fd3', '038fd4f3c6ec22e3f6d086b1472f60fa1b56dce68b52037ec4303da1fa20b721', 'session-16', 'floodlight, solar panel with stand and remote all whole, clean outline, 459 px, print only on product')
on conflict (id) do nothing;
do $$
declare r record; restored integer := 0; absent integer := 0;
begin
  for r in select * from (values
  ('om', '94172d84-944b-4473-a1d1-2d9bcd91c168'::uuid, 'studio-fee2bf14-afb3-4046-8d70-1e5897c52d8b.jpg', 'موزع حبوب دوّار شفاف بقاعدة بيضاء ودرج أزرق على خلفية بيضاء', array['f0af7e57-a04e-45ae-b24c-d21e46a31e60.jpg', '3cf588ef-877a-4bdb-953c-55f4ab07bcbf.PNG', '68ea5bcd-35ea-4f3b-b05e-acedf7819ee9.PNG', '0ea72c93-bf3b-49a2-b171-ee47001bb356.PNG', '71aa8004-a786-468b-9637-b0e5c25a4ca3.PNG', 'a82af4c2-6311-4d68-b41c-ce976e532e68.PNG']::text[], 'organize', false),
  ('om', 'e03a8440-7cbf-4e32-9c97-6c20ebc298d1'::uuid, 'studio-3c858b10-5d12-42e7-89b8-4f5c2ba0d3da.jpg', 'رأس دش محمول رمادي بزر تحكم ومقبض طويل على خلفية بيضاء', array['927767bf-91b3-42c9-980b-1c06f5c4fe74.jpg', '27898eeb-3958-48ee-a5db-278fd84735b7.jpg', '6f34372c-16b1-4b25-8a56-326ac8fce37b.jpg', '357afb3e-fbaa-43af-a05d-ecc564e134a3.jpg', 'c5bb1290-901a-448b-ae41-26e0ba6b5621.jpg', '3a201df1-8164-4d27-a24c-071bb3af2622.png', 'cfbe60e1-2550-4ba4-8391-389edc12d578.jpg']::text[], 'home', false),
  ('om', 'ab88e3d6-5543-494f-a061-cd71ab590351'::uuid, 'studio-d7180afb-46fb-48d6-8350-d77fc387e7ca.jpg', 'كرسي تخييم قابل للطي باللون الأسود بمسند للظهر والساقين على خلفية بيضاء', array['9daf4dd8-1428-4642-bdc1-fc74b0256641.png', 'f340716c-2795-416f-b789-0afde5633dfa.jpg', '36877e24-9c21-47e3-b5ea-b167041663a7.png', '787ee782-6dba-41a4-996f-c32af0dc6cde.jpg']::text[], 'home', false),
  ('om', '02ecf99d-62c6-49d1-9ba2-64bf29c2ec1f'::uuid, 'studio-aed3ae36-5eee-4ece-ba72-42f064a2dc6a.jpg', 'كشاف LED أسود بالطاقة الشمسية مع لوح شمسي وجهاز تحكم عن بعد على خلفية بيضاء', array['447d697a-3215-4ecc-adc3-375d7439f7c6.jpg', 'a577ac67-8ff1-4a14-a1cf-9c26b3934c13.webp', '6f2db384-b788-44cd-999e-48c7d23e16b7.webp', 'a663fcc8-9edb-496e-b19e-c5154e21e383.webp']::text[], 'home', false)
    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if not exists (select 1 from public.brain_listings b where b.store_code = r.store and b.listing_id = r.listing) then absent := absent + 1; continue; end if;
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-16') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: % products shown again, % listings not in this database', restored, absent;
end $$;

select public.brain_daily_rerun('om');
