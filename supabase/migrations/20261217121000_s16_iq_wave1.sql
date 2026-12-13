-- Session 16 (13 Dec 2026), Iraq wave 1 (build 4192b273): 31 products published.
-- * 24 pass with their supplier photo, looked at by the session (first pictures) with galleries and sections checked by a
--   helper; 15 gallery photos dropped (other colours of the money box, tent, trimmer and dye stick; repeats; an unbranded
--   compact beside the hair powder).
-- * The plastic wardrobe's only clean photo has clothes hanging in it: hidden for its picture.
-- * Seven picks without a passing photo were published hidden and get their studio picture.
-- Then the Iraq nightly loop by hand.
do $$
declare r record; n integer; passed integer := 0;
begin
  update public.brain_listings b
     set media = (select coalesce(jsonb_agg(m order by ord), '[]'::jsonb) from jsonb_array_elements(b.media) with ordinality as x(m, ord)
                   where m->>'id' <> all (array['b619eb81-2c0d-40b0-8611-ebf49a6d6b96.png', '7a87f18f-9896-4079-816f-264ac3f11681.jpg', 'f3a42fad-2b26-43f6-b57c-63f27e505e01.jpg', '563cd4d1-0f76-44e5-a908-37cc625beaee.jpg', 'fb8eed90-662b-402d-b3ed-799c2060eff0.png', 'f2a4aed1-41c7-4335-b6b3-9afa6a31b8c1.jpg', '5ed69684-190d-480e-a81c-c6c2d9eb03ee.jpg', 'ef041a55-4cac-4d54-b096-62aa63790f1d.jpg', '9c41f294-7fa7-48bb-9567-f0491d77d8ea.png', 'cb14ad70-caf7-48f4-baf0-baf149560eee.jpg', '12ded610-3c85-43df-ba31-fa1a8db89e41.jpg', 'ec1f0adb-b41f-4027-9e0c-902bf0b2263f.jpg', 'bd222e49-1f79-4f42-9b1c-d71da0b08a85.jpg', 'a5e2d675-05cb-451a-b669-6520c2f63a4d.jpg', 'f0deafaa-9034-40df-ad23-90fc1b685488.jpg']::text[])),
         updated_at = now()
   where b.store_code = 'iq' and b.run_id = '4192b273-4946-461d-b075-3cfc554a55c4'
     and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = any (array['b619eb81-2c0d-40b0-8611-ebf49a6d6b96.png', '7a87f18f-9896-4079-816f-264ac3f11681.jpg', 'f3a42fad-2b26-43f6-b57c-63f27e505e01.jpg', '563cd4d1-0f76-44e5-a908-37cc625beaee.jpg', 'fb8eed90-662b-402d-b3ed-799c2060eff0.png', 'f2a4aed1-41c7-4335-b6b3-9afa6a31b8c1.jpg', '5ed69684-190d-480e-a81c-c6c2d9eb03ee.jpg', 'ef041a55-4cac-4d54-b096-62aa63790f1d.jpg', '9c41f294-7fa7-48bb-9567-f0491d77d8ea.png', 'cb14ad70-caf7-48f4-baf0-baf149560eee.jpg', '12ded610-3c85-43df-ba31-fa1a8db89e41.jpg', 'ec1f0adb-b41f-4027-9e0c-902bf0b2263f.jpg', 'bd222e49-1f79-4f42-9b1c-d71da0b08a85.jpg', 'a5e2d675-05cb-451a-b669-6520c2f63a4d.jpg', 'f0deafaa-9034-40df-ad23-90fc1b685488.jpg']::text[]));
  for r in select * from (values
      ('b6227ee9-9798-444a-a7f0-b2ffeaf9032e', 'ec9bb029-1cc4-4cc2-ad14-0a824c21a4ee.jpg', 'beauty'),
      ('f998215d-0a17-476a-a290-ffc79bcae466', 'ac21494c-f2d3-4fe6-8d7b-e60bed6a2651.jpg', 'beauty'),
      ('bad136f1-2ba1-48d7-bda0-1246c37d2c21', 'c4b8964d-94dc-4680-9292-5355d1e22baf.jpg', 'beauty'),
      ('75512c4d-9ddb-45c3-9e5b-58e60d37a20c', '4fa64f0f-413b-4696-8f9d-c6ed88e48ab2.jpg', 'home'),
      ('8e3f6b33-80bd-44e1-834d-23f1d3717be3', '1527a115-4e30-47c4-b775-4b1b144573f2.jpg', 'beauty'),
      ('149e3f56-f327-41d7-b2aa-d3e6d5e4e99f', '92973bdd-4563-4996-9676-15a7f08ff229.jpg', 'wellness'),
      ('d972c88c-6f07-46ed-9324-e5b26fa43fdd', 'aa4dd894-1860-4cd0-afa9-c8a85825eb8c.jpg', 'kids'),
      ('924b4c1b-cba6-44cd-8426-161ee385465c', '6524467a-f4e7-4ee2-bdae-7cccd5a80676.jpg', 'cleaning'),
      ('8950724c-4523-4227-960d-26b64539f4db', '158589b9-ee60-4138-aeb3-922099f23e04.jpg', 'kids'),
      ('e4f65378-86c1-4cb4-972b-fd6ae161fe7c', '5bf66a83-3d7b-4544-ae37-2751343eb2bf.png', 'wellness'),
      ('1c85a547-0994-4c7c-acda-5d7ff2d56cef', '2a62c113-4e6d-4eb9-bbd3-1329fc56913d.jpg', 'wellness'),
      ('209dcd37-7869-419a-a2e8-acc4f403eda1', 'a66cbd86-4e00-44de-bbb6-04a968bc07d6.jpg', 'appliances'),
      ('7b424f03-b0df-496d-8b2a-ba971c6d862c', 'f6f65ecf-b548-4910-8b36-ab8e25d46b1e.jpg', 'kitchen'),
      ('5e61ad46-d99d-4352-87c9-7693f7df578b', 'a4a9ce42-f94e-4618-b0fd-10f4932f302d.jpg', 'home'),
      ('a2829eb9-7f54-4c5f-946d-1119ac6c873e', '36b4a819-0bfe-458e-825b-954575d7d9c1.jpg', 'kitchen'),
      ('fde7e1a9-95ba-418d-87ec-3203da5380fb', '6e2d12a9-48fc-4c4e-9ea5-6d507ad819ca.png', 'beauty'),
      ('009d0358-4e43-4caf-a22a-7cf3ffd12829', 'a950e702-e163-4453-803e-cd9c67994124.jpg', 'kids'),
      ('8b4e6135-b059-41d9-9731-022ff465f20d', 'f3ce1cda-f2eb-42f6-b589-10756956f266.jpg', 'kitchen'),
      ('85c6b383-5fbc-4a8d-a25f-3ad94b539d89', 'b19db587-11b2-46b2-932a-ed0670792d9d.png', 'appliances'),
      ('ccc1986b-4dc2-4c62-a949-da7c46535282', '10d92d7f-0523-4c57-9158-6784ec0d4c57.png', 'appliances'),
      ('96196e78-1314-4b17-b06c-8e29a16b89ed', 'fb866744-3a0a-4818-a040-2705c2384cb2.jpg', 'tools'),
      ('8adf7912-8b2e-4929-8778-5bde07a45533', '4677bbc7-3857-45eb-a404-70cf34b3bdaa.png', 'beauty'),
      ('49b06cd2-22f3-4091-964c-4c3e250a2237', 'c2ced7b2-3296-45be-a10e-07cf45cdcf90.jpg', 'kids'),
      ('cf12c0c0-c36f-42ed-b997-6ee0631d4507', '934e8ccc-d355-49e7-be0b-56fb624e995f.jpg', 'kids')
    ) as t(listing, first_id, section)
  loop
    update public.brain_listings b
       set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', r.first_id, 'section_ok', r.section,
             'gallery_ok', (select jsonb_agg(m->>'id' order by ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord))),
           updated_at = now()
     where b.store_code = 'iq' and b.listing_id = r.listing::uuid and b.media->0->>'id' = r.first_id and b.category = r.section;
    get diagnostics n = row_count; passed := passed + n;
  end loop;
  raise notice 's16 iq wave 1: % approved (expected 24)', passed;
  update public.brain_listings b
     set paused = jsonb_build_object('by', 'brain', 'kind', 'main_picture', 'at', now(),
           'reason', 'Session 16: clothes hang inside the wardrobe in its only clean photo; waits for a better supplier photo.',
           'seen', coalesce((select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m), '[]'::jsonb)),
         updated_at = now()
   where b.store_code = 'iq' and b.listing_id = 'f7a5abae-c993-407e-981a-2b2fa8109828' and b.paused is null;
end $$;
-- The studio pictures (products hidden for their main picture come back with a studio picture (scripts/picture-studio.py:
-- the supplier's own photo cut out locally and centred on white). Each was judged at full size beside its original by a
-- helper and again by the session against docs/DESIGN-SYSTEM.md ("Main picture"); the workflow "Studio pictures upload"
-- re-made each one from the supplier photo, matched it to the approved outline and put it in the bucket product-media.
insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
  ('studio-6b991e51-86be-400c-b30b-1e2650ed03a0.jpg', '3376eadc-3208-4472-a5b6-ed37a571883a.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [40, 52, 558, 547], "product_px": 519, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 654, 'ba334cdd9cc6058318a451679a00eb5e22d4eb00de22fa3c830afb609b7bb7ac', '4ec3ab6a1b4a6b45eb3534f76b2dc7236be2d2ba5cbc1a2015f9dd3046094b6d', 'session-16', 'whole bike with push bar and training wheels, carton text dropped, clean outline, 519 px'),
  ('studio-fd2ea09c-dfdf-435d-8292-0496661a4f1c.jpg', 'a8d70c2e-1958-4224-800a-e1cc558d82a3.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [166, 169, 489, 586], "product_px": 418, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 528, 'e28f2ccaa468545eb095c52ccd1d13955555a2ca978e04ab40d70a784b6f3177', '51a5f9727159d9431f2b2539f1861901a3c537cbe5410bc6d7bcff803ad19cef', 'session-16', 'machine with both cups, caption and beans dropped, clean, 418 px'),
  ('studio-24e16065-44e5-487f-a51b-5c443633960f.jpg', '50664a33-97c4-400b-98d7-1d159e9d2679.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [101, 53, 286, 547], "product_px": 495, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 624, '1b38a4b9d07e1706f35ebeda8889b04ce26885a5c0016b423d59ee558d060d8b', 'e3295d3a2358bbbf9602246b88ca5d13edc4e4f02421cba7f91dc2534496b69a', 'session-16', 'front view of F-37 flashlight, whole, hammer and clip intact, clean edges, 495 px'),
  ('studio-f9c5045e-fda7-438b-8051-a01ff24daa05.jpg', '609f5304-7389-4cc2-966f-de2a5107300e.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [3, 65, 380, 536], "product_px": 472, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 595, '87aa3324415d896e15f3d1d6420a68535070704add4c8fa4dffb917ccebf4d61', '8c7d11912d41c44abd9b7b3d29d91cdf2b4f5f714ebe766da0b02e46e230d403', 'session-16', 'whole chopper with handles and lid, insets dropped, clean outline, 472 px'),
  ('studio-616674a7-8b6e-4adf-9dd0-49ea79f4c7e1.jpg', '66ac3a68-aef5-46bd-90d3-08b9df7c028a.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [125, 100, 586, 573], "product_px": 474, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 598, '5cbc9ffa4fd6dbf72768d4817e8c60f3d27d0ab93d22082b5e0bc114ed2c9e75', '8c90c929c3eec6d30c72657d48cda7edfde8f506b7736dea46360bf799df105e', 'session-16', 'photo 3, 474 px, no edge; floor and wall removed; whole bike, both pedals, straps and knob intact, clean outline'),
  ('studio-96135396-c4df-420c-a030-d1824468d103.jpg', '65c70f6d-62eb-468c-9186-8c7e5198f930.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [114, 141, 558, 558], "product_px": 445, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 561, 'b52b2e51a6698fb5e6c2aaa414b1c005a2e469e5d4f94a663cb60dca3eceaeb4', '125b58f812bfb5222854d9e4215cd1042cf92f798e6f484bcc2d9e9189b8537d', 'session-16', 'photo 4, 445 px, no edge; orange poster, Arabic caption and order button dropped; whole gun, head and grip intact, no fringe'),
  ('studio-8cd613f5-8f70-4e29-bdf4-9772ff02fba8.jpg', 'b1c04edf-a866-4463-a027-646a203e839b.jpeg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [242, 76, 566, 530], "product_px": 455, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 574, 'f7c4c2aa3a4cfa6e2b4237089a708fcfe401d8cd37a411356cd1e6c6249d095a', '8e88763b76e3c3f9ee5c39f569e63090d0fd8d3aa5d52940a3e7f099251e0bfd', 'session-16', 'photo 3, 455 px, no edge; English caption and four circle insets dropped; whole device, six heads and both handles, red light is the device''s own')
on conflict (id) do nothing;
do $$
declare r record; restored integer := 0; absent integer := 0;
begin
  for r in select * from (values
  ('iq', '1a06cad3-4670-4485-bb7e-d0e39258afa8'::uuid, 'studio-6b991e51-86be-400c-b30b-1e2650ed03a0.jpg', 'دراجة أطفال بيضاء وبيج مع عصا دفع وعجلتين مساعدتين وسلة أمامية على خلفية بيضاء', array['3376eadc-3208-4472-a5b6-ed37a571883a.jpg', '35e0e255-ce49-4d47-8961-668bfdae4fea.jpg', '19c0f905-241b-481e-ac01-47463ed003dc.jpg', '204f05b3-df92-4781-a9c4-efd3655cec92.jpg', '37bb0039-f536-4ba8-ba3b-bb1b99205e9a.jpg', 'f879da52-d3fa-4676-8418-938a642a9750.jpg']::text[], 'kids', false),
  ('iq', 'd63f165e-dc51-47d3-838a-126082969921'::uuid, 'studio-fd2ea09c-dfdf-435d-8292-0496661a4f1c.jpg', 'صانعة قهوة بالتقطير حمراء مع كوبين داكنين على خلفية بيضاء', array['1ea1da05-d5d1-4700-ae38-90b879f86355.jpg', '8ac4ed9b-836b-448d-a175-0e32471f4b15.jpg', '2cb673ce-fbfe-43fb-b2d1-cc924d61f8ad.jpg', 'a8d70c2e-1958-4224-800a-e1cc558d82a3.jpg', '745c30cf-628e-4937-8a32-fd8eb12a43e7.jpg', '31cb1576-7ba9-4401-a4a5-6a9ff22206a0.jpg']::text[], 'kitchen', false),
  ('iq', 'be113843-4578-4100-bfda-86d2ded9c6e5'::uuid, 'studio-24e16065-44e5-487f-a51b-5c443633960f.jpg', 'كشاف طوارئ أصفر بهيكل شفاف ومطرقة أمان على خلفية بيضاء', array['96e69c10-7c9c-4445-a1b1-d7886a01efd8.jpg', '3a869d16-614e-4f41-9c87-67fedcee2596.png', 'a9a7008a-c3fa-47dd-807a-babbb887d303.jpg', '50664a33-97c4-400b-98d7-1d159e9d2679.jpg', '3fd85be9-b480-4110-9df0-9bdde22379a3.jpg', '6d37f704-3bc2-4fff-9584-0dbad7f01e7f.jpg']::text[], 'car', false),
  ('iq', '3f493f54-544a-4cc4-91aa-c23219bf0831'::uuid, 'studio-f9c5045e-fda7-438b-8051-a01ff24daa05.jpg', 'محضّرة طعام كهربائية بوعاء من الفولاذ المقاوم للصدأ وغطاء أسود على خلفية بيضاء', array['a5e8ee07-a612-4692-8407-d36d97d26975.jpg', '18601759-2535-4787-8b3e-ab1799a960b2.jpg', 'e74ec424-48d0-4278-8be3-5d9b34b76137.jpg', '609f5304-7389-4cc2-966f-de2a5107300e.jpg', 'ffda2ec5-a011-4dc1-8dcf-d26f05bffeb3.jpg', '8d27a5c7-8a42-4f5e-afd4-dfb04216f5db.jpg', 'e1897b96-5aa3-4e43-b793-b9701a94cd4a.jpg', 'e39c8a0b-4c3a-4f62-bc5d-dff68800f5fc.jpg']::text[], 'kitchen', false),
  ('iq', 'be7d2cf5-3541-4794-87d2-ec495235a96a'::uuid, 'studio-616674a7-8b6e-4adf-9dd0-49ea79f4c7e1.jpg', 'دراجة تمارين صغيرة سوداء بدواسات وشاشة رقمية على خلفية بيضاء', array['02d20aee-a446-4d88-843d-8a5b8a08a047.png', '43d951dc-a82e-488b-a9ff-8d2fcb5d52f6.png', '66ac3a68-aef5-46bd-90d3-08b9df7c028a.jpg', '555a45c2-1d4f-4d33-9092-ebd137b28b36.png']::text[], 'wellness', false),
  ('iq', '5497199c-8d7b-4882-9357-ae6436cad816'::uuid, 'studio-96135396-c4df-420c-a030-d1824468d103.jpg', 'مسدس تدليك أسود بحلقات ذهبية ورأس كروي على خلفية بيضاء', array['1d988b81-b346-496c-b3dc-dafc7c6aedfb.jpg', 'c405c754-f76b-4bb4-a8e6-f85290764402.jpg', '64743610-8d52-43f2-9b00-f8430c8cce45.jpg', '65c70f6d-62eb-468c-9186-8c7e5198f930.png']::text[], 'wellness', false),
  ('iq', '8cbb0a90-f661-4b83-8eb4-5ab5599aff5c'::uuid, 'studio-8cd613f5-8f70-4e29-bdf4-9772ff02fba8.jpg', 'جهاز مساج أسود بستة رؤوس كروية ومقبضين وضوء أحمر على خلفية بيضاء', array['2bd4cf47-ab58-4f43-ba8e-ded9ed4b4e87.jpg', 'c4575587-6331-42b0-8bd2-99ded0dd895d.jpg', 'b1c04edf-a866-4463-a027-646a203e839b.jpeg', 'e46ca239-02c1-4326-9dc5-eac4ce239a2c.jpg', 'fcd60f07-760e-4207-a2e9-638d6d089285.jpg', '4d952588-4850-4c00-bfbf-e825feebcbd1.jpg', '3aaf5097-25d3-4d1e-b761-8f56ff181abd.png']::text[], 'wellness', false)
    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if not exists (select 1 from public.brain_listings b where b.store_code = r.store and b.listing_id = r.listing) then absent := absent + 1; continue; end if;
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-16') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: % products shown again, % listings not in this database', restored, absent;
end $$;

select public.brain_daily_rerun('iq');
