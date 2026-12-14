-- Session 16 (14 Dec 2026), Iraq wave 2 (build 83e31e87): 31 products published.
-- * 21 with a supplier photo the page helpers passed. A second helper looked at every gallery and section, and the
--   session at every first picture: 14 pass, 1 takes its open-case photo first (screwdriver set), 6 are hidden
--   for their picture (cut off, exploded view, parts in tiles, box larger than the product) and go to the studio;
--   11 gallery photos dropped (another colour or model, a near-repeat, a photo with text added).
-- * 10 picks without a passing photo were published hidden and get their studio picture (below).
-- Then the Iraq nightly loop by hand.
do $$
declare r record; n integer; passed integer := 0;
begin
  update public.brain_listings b
     set media = (select coalesce(jsonb_agg(m order by ord), '[]'::jsonb) from jsonb_array_elements(b.media) with ordinality as x(m, ord)
                   where m->>'id' <> all (array['d2dc96fa-24bb-4c3d-b2c4-c9da99dad8c1.jpg', '7bfedc46-1ff5-4743-8fb1-c9bc387bd010.jpg', '534e460c-a7ac-4554-a464-f2682b61c638.jpg', '72dfe31a-5d4a-49c7-8e19-1e230292f220.jpg', '5376581d-3761-4f81-a599-e322e3d1c557.png', '3fef0c8f-1bd2-4f71-977a-c73dea73b656.jpg', 'a82db2a7-4786-4cc2-ad99-ff764883f87d.png', '581be0e3-9242-4943-b3fb-6a5635866605.png', '8cbdd64e-ca03-497f-9e1e-e5eb75bfc8f1.png', 'b66341f5-1f45-4138-ad4f-8e3f85e4a71c.jpg', '871953a3-6e84-4072-94ba-84ec3e764e63.jpg']::text[])),
         updated_at = now()
   where b.store_code = 'iq' and b.run_id = '83e31e87-c2e9-4b5e-9227-1cc193d16264'
     and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = any (array['d2dc96fa-24bb-4c3d-b2c4-c9da99dad8c1.jpg', '7bfedc46-1ff5-4743-8fb1-c9bc387bd010.jpg', '534e460c-a7ac-4554-a464-f2682b61c638.jpg', '72dfe31a-5d4a-49c7-8e19-1e230292f220.jpg', '5376581d-3761-4f81-a599-e322e3d1c557.png', '3fef0c8f-1bd2-4f71-977a-c73dea73b656.jpg', 'a82db2a7-4786-4cc2-ad99-ff764883f87d.png', '581be0e3-9242-4943-b3fb-6a5635866605.png', '8cbdd64e-ca03-497f-9e1e-e5eb75bfc8f1.png', 'b66341f5-1f45-4138-ad4f-8e3f85e4a71c.jpg', '871953a3-6e84-4072-94ba-84ec3e764e63.jpg']::text[]));
  update public.brain_listings b
     set media = (select jsonb_agg(m order by (m->>'id') <> 'e0a166f8-85c9-4fa8-a366-11c765535ef7.jpg', ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord)),
         updated_at = now()
   where b.store_code = 'iq' and b.listing_id = 'bbd5f7ae-4c64-47a2-9172-8753eac699c7'::uuid and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = 'e0a166f8-85c9-4fa8-a366-11c765535ef7.jpg');
  for r in select * from (values
      ('19e3d89a-5ae6-47b2-8401-15ada4e4dca3', '3c4ee84a-886b-44d4-a7e3-87c49c15852e.jpg', 'home'),
      ('1e99c7c7-3681-4784-ae24-7f32fe9b7cce', 'cf70c0f6-6cce-4089-8b25-6f63b5022f63.jpg', 'home'),
      ('c3d33c41-c7df-475e-a538-4468d528bd22', '99f4f481-fe11-4a97-b660-9c0c0d5498ad.jpg', 'appliances'),
      ('a5b181cc-c4de-4df4-a7b3-99397d486c21', '4d045132-16bf-4fa4-a7ef-356b6c36c89a.png', 'home'),
      ('78ae58a3-d933-4874-97ba-d5c0853a4e91', '37269d14-16b7-4e5a-b4f0-40f48de2e293.jpg', 'appliances'),
      ('a99d6890-b5a2-42cc-92cc-8804ce6780f8', 'd1419cbf-ecf3-4f8c-80b0-0e0d93cc7476.png', 'appliances'),
      ('15c41390-154b-495a-82ef-9edafd251590', '66516721-9249-4f0a-b7b2-b309b1fbac7f.jpg', 'appliances'),
      ('bc0b5174-7f49-46b7-aab4-f3ae88a28a13', '5fa26203-be0d-4bf5-bee1-7148abca08b9.jpg', 'kitchen'),
      ('d12a48f3-e0d2-46f5-a0a7-aa71d3011775', '6843bca0-e151-4f20-a03e-e04427b95cce.png', 'kitchen'),
      ('939ad395-f800-4b8a-a917-2d9de3fa3f68', '0487e86c-8cf3-4069-bc10-e17e8ff949bc.png', 'kitchen'),
      ('439486c5-fe9a-43bb-87f6-1745ac72a361', 'd929e2fb-0271-40ad-94b2-43c342a45091.png', 'kitchen'),
      ('d8d576a5-cf24-46c3-abe1-6c647b2e1e7d', '33165c55-d15f-46a2-b925-f3583dc5bf88.png', 'car'),
      ('84d28aff-844b-4cb0-9f73-64cfdf7e71c3', 'fb2bb881-7991-4f26-8fed-1e4caf651190.jpg', 'car'),
      ('d27c8f2c-ca36-4847-8fba-44a0a770c725', 'aaa6d2c2-151c-4dab-bd71-61fd904d373c.png', 'wellness'),
      ('bbd5f7ae-4c64-47a2-9172-8753eac699c7', 'e0a166f8-85c9-4fa8-a366-11c765535ef7.jpg', 'tools')
    ) as t(listing, first_id, section)
  loop
    update public.brain_listings b
       set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', r.first_id, 'section_ok', r.section,
             'gallery_ok', (select jsonb_agg(m->>'id' order by ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord))),
           updated_at = now()
     where b.store_code = 'iq' and b.listing_id = r.listing::uuid and b.media->0->>'id' = r.first_id and b.category = r.section;
    get diagnostics n = row_count; passed := passed + n;
  end loop;
  raise notice 's16 iq wave 2: % approved (expected 15)', passed;
  update public.brain_listings b
     set paused = jsonb_build_object('by', 'brain', 'kind', 'main_picture', 'at', now(),
           'reason', 'Session 16: no supplier photo meets the main-picture standard (cut off, exploded view, parts in tiles or box larger than the product); goes to the studio.',
           'seen', coalesce((select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m), '[]'::jsonb)),
         updated_at = now()
   where b.store_code = 'iq' and b.listing_id = any (array['107a633e-2662-41e5-97cc-428c6656bd3a'::uuid, 'f9767caf-3c9d-48ff-a847-6bc89cfca7e5'::uuid, '6406aa68-9b30-4dbe-b7ca-3517d8cafa98'::uuid, 'be55daf2-fb8e-4621-8662-b241ba2454bf'::uuid, '65c641ac-d7f8-489d-90e0-dcb5c294263c'::uuid, 'd8799475-69d0-4bf8-a2ed-6b9c77dec695'::uuid]) and b.paused is null;
end $$;
-- Studio pictures: the supplier's own photo cut out locally and centred on white (scripts/picture-studio.py). Each was judged
-- at full size beside its original by a helper and again by the session against docs/DESIGN-SYSTEM.md ("Main picture");
-- the workflow "Studio pictures upload" re-made each one, matched it to the approved outline and put it in product-media.
insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
  ('studio-7717df86-d1e5-4733-bf75-a4ba5ff175bc.jpg', '499859a4-a92f-48d4-ab41-c7f7260b8f47.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [48, 12, 325, 497], "product_px": 486, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 612, 'c98cd02be6a7f7732adaa42a76e7d72fa6f51a0a8a5e11316960256c27864c4d', '80eeaf6a403c3ec2c574f48b3331d5f3aa9b267bbd675c0d1fbe118bc0bdc4bb', 'session-16', 'clean black pump with hose, 486 px; other gallery photos show a glossy blue/silver body, dropped'),
  ('studio-6a6d7480-5e75-465e-9477-652681082175.jpg', '0d454e54-5048-47c2-a9fc-6c9e94e1a903.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [33, 22, 242, 578], "product_px": 557, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 701, 'c1c7010b6a0a514215529f82cb062ad47bf2962dbfe19c6c203bd6f32c5ab59b', 'ed9f43835ce6be198e1abc01c2385879dad2fae9a9a3a2f5eca024750c6b0245', 'session-16', 'whole shower head, clean outline, poster text dropped, 557 px'),
  ('studio-c588d24d-d56a-46d6-a4eb-390ddb58409a.jpg', 'd8db054b-8291-4939-9421-2476f1c137c5.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [53, 53, 580, 554], "product_px": 528, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 665, '969c631269759b9147ec5e4a224b0da903f4d766a1365d0fc2d90c0fea333366', '6874feb4550b524cefac7c62f5d27ad95ebaa5bc74c007a8e9f73b465f1e0eb7', 'session-16', 'white steamer intact on white, cable whole, 528 px; dropped scene photo with two other-model steamers'),
  ('studio-f53c094f-0cf4-4aa5-a23f-be53d40f03e6.jpg', '9cf7d4ab-4ba4-40fb-9834-1e9511baa556.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [129, 0, 502, 599], "product_px": 600, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 750, 'f6393df56abcba8265033bd1ebe77356af6d6bb2bdb4c9da56b6977cd86b5d24', '7012a55c77356501da374f93a4662bc1bf246edd32bed4258675c08816451206', 'session-16', 'whole built model, logo dropped, 600 px, clean'),
  ('studio-ec27b4e3-70ac-4ecb-b727-08c439b85257.jpg', 'b92afc88-7110-42ad-876a-4022d4d5052d.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [48, 61, 229, 555], "product_px": 495, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 624, 'e5bc082ea581e97db08ba8d98c18dc207c78b6b31024cef2608020a7d13a99f5', 'ef7686c4aa330d8354d42ebd316be8748eb16536919ae545c0a803c4cd7ab293', 'session-16', 'empty green blender, clean, 495 px; dropped photos with two units / other panel model'),
  ('studio-f99c1ae6-e9a7-494d-896e-6a73b86c87e5.jpg', 'b281d8bc-3372-4157-afcc-ba609d01cdff.jpg', 'all', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "all", "fill": 0.8, "background": "#ffffff", "box_in_source": [57, 67, 477, 586], "product_px": 520, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 655, 'cb9125d8305ab207ae2cd90be2c8b60bc57ea991028766b76bef86908d2d7a95', '94f4730b1beda83cf62ae322bade92222f5a4639cae5cf43f97ccdc06c1ad927', 'session-16', 'pen, cap, brush and box only; drawn lines and icon dropped, 516 px'),
  ('studio-a161bc2a-e46d-4b2b-a6c7-11b2a52f32af.jpg', '3320f7ba-6335-4d43-9627-6744917e838c.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [65, 111, 554, 556], "product_px": 490, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 618, 'b5c59bc2674aea1c744827fe9852934520ca108e83ca42754ba27d514b9ae275', '08edf77bf35f1e161f4c93261ec7ddd2d9e1e61050d58f44b40e1db6bb1e1fee', 'session-16', 'clean full vacuum with brush nozzle, 490 px; dropped gallery photos of other models (4d687f1e flat black, 561b4376 white, c8de8e00 green GREATZOMALL, e4d95cd8 white/blue) and unseen 45720b8f'),
  ('studio-44b3ac00-c474-44ad-8e12-faedb8c8d407.jpg', 'bceebc63-af36-4508-8ba2-43e951a49a31.jpeg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [182, 23, 381, 577], "product_px": 555, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 699, '46f619f676aa8ab69d15cc3cfc3f392c43e77a9e347cc76a65aaa8ee91ba685b', '717a3c682948e0b1093bf7e49193f778f5ff55b388517e00a3b83b6de2949625', 'session-16', 'clean bottle 555 px, watermark logo beside it dropped; only gallery photo is the same source with a watermark, so dropped'),
  ('studio-ba6bf1c5-a815-4cc0-9c1e-22aabad79b27.jpg', '04c779be-6dd2-4cd0-90e8-ad12fd9a8eb9.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [155, 10, 467, 599], "product_px": 590, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 740, '5be464b234ccc93648e005231416629742a786866ff7c6e8627cdd294cc17577', '320a23755fda138054592aaf62ec8bcf053aadb3494fc360e29d37cbc8a9b595', 'session-16', 'white fan whole and intact on white, 590 px, no eaten edges; gallery all same white fan'),
  ('studio-6d6dc11a-99b9-48ae-8920-4cfbfff1f913.jpg', '7d70f1e6-18e4-4c19-ae16-48495feeec20.jpg', 'all', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "all", "fill": 0.8, "background": "#ffffff", "box_in_source": [2, 0, 597, 599], "product_px": 600, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 750, '81dd68c38cd3090b8d50f5ff88a6a339e48ee2cb1a5a78a36507a9a793ef2ef9', 'd8b86d7359fe118f038b0b64a54bfcdbc4e11f6318afffecfd4fa1f2a513030f', 'session-16', 'machine with its own pedal, adapter, bobbins and threader, 439 px; white body intact, nothing eaten')
on conflict (id) do nothing;
do $$
declare r record; restored integer := 0; absent integer := 0;
begin
  for r in select * from (values
  ('iq', 'ad9ca61f-11e7-4cf2-98f5-a36bcda14cd8'::uuid, 'studio-7717df86-d1e5-4733-bf75-a4ba5ff175bc.jpg', 'منفاخ إطارات رقمي محمول أسود مع خرطوم هواء على خلفية بيضاء', array['499859a4-a92f-48d4-ab41-c7f7260b8f47.jpg']::text[], 'car', false),
  ('iq', 'ab5c51c9-1b3e-4840-81ce-e61303cb75cf'::uuid, 'studio-6a6d7480-5e75-465e-9477-652681082175.jpg', 'رأس دش رمادي بفلتر مدمج وزر لتغيير وضعيات التدفق على خلفية بيضاء', array['4ba644f4-5dc5-4370-8a35-a7b41453c450.jpg', '6f9e3d27-3742-4635-92b7-9364e49b6a86.jpg', '40666864-d536-44e4-98ec-4e3c7c2fe932.jpg', '6aeca19f-ec75-4b85-b76c-ac71a8333e25.jpg']::text[], 'home', false),
  ('iq', 'e5bf3460-0ded-4378-afda-d394fa3317e8'::uuid, 'studio-c588d24d-d56a-46d6-a4eb-390ddb58409a.jpg', 'مكواة بخار محمولة بيضاء مع سلك الكهرباء على خلفية بيضاء', array['d8db054b-8291-4939-9421-2476f1c137c5.png', '724f910b-ce7c-4d08-be2e-e621a6f916ce.png', 'd086f0ac-34fe-49b5-ba14-f82678b74851.png']::text[], 'appliances', false),
  ('iq', '2559cefd-5b9b-4b1d-bf17-466395524b64'::uuid, 'studio-f53c094f-0cf4-4aa5-a23f-be53d40f03e6.jpg', 'مجسم ملون مبني من عصي وكرات مغناطيسية للأطفال على خلفية بيضاء', array['9cf7d4ab-4ba4-40fb-9834-1e9511baa556.png', 'c871ee32-6b88-4739-9ee8-99dcb1660a00.png', 'f0ada4bd-b244-4576-9b1b-9e163e0e762f.png']::text[], 'kids', false),
  ('iq', '5f559058-0e0e-4b83-a084-aecd3b04fd82'::uuid, 'studio-ec27b4e3-70ac-4ecb-b727-08c439b85257.jpg', 'خلاط عصير محمول أخضر بكوب شفاف وحلقة تعليق على خلفية بيضاء', array['b92afc88-7110-42ad-876a-4022d4d5052d.png']::text[], 'kitchen', false),
  ('iq', '05cb8870-7f67-4935-a79a-76956ccf4cd6'::uuid, 'studio-f99c1ae6-e9a7-494d-896e-6a73b86c87e5.jpg', 'قلم تحديد اللحية الأسود مع فرشاة وعلبته على خلفية بيضاء', array['b281d8bc-3372-4157-afcc-ba609d01cdff.jpg', '68960324-93a8-4972-99bd-53011ffc4048.jpg', '7364a09c-692d-420f-a057-3a0369b2103a.jpg', 'bbf3576d-bfaf-47d2-bb06-dee6c3de6f6a.jpg', '218f8098-4edd-4b36-9f6e-d37a60abcb7d.jpg', '78ca5c5c-ef1f-4623-af28-3d67a3d29819.jpg', '61d77fae-c3df-481c-b97f-acc1b68bb821.jpg', '0f9b4cd4-14ee-4d30-9502-7fd8f69bd812.jpg']::text[], 'grooming', false),
  ('iq', '89c98abb-3d02-406e-8ca6-078d65ccb0df'::uuid, 'studio-a161bc2a-e46d-4b2b-a6c7-11b2a52f32af.jpg', 'مكنسة سيارة لاسلكية سوداء مع فوهة فرشاة على خلفية بيضاء', array['8b2fb7af-ba86-43f7-992f-098b616b685c.jpg', 'd70e5d8f-a18e-4b43-9deb-8ddbc6b6ac9f.jpg', '55fd127d-8710-4a0e-8006-bfb2c24949da.jpg', '7e1bb436-92d8-4d17-9482-10372292c304.jpg', '16de9740-658f-45f2-bb26-d6583ef901f5.jpg']::text[], 'car', false),
  ('iq', '85b2f775-2aa7-4ca6-b12f-159111376ca6'::uuid, 'studio-44b3ac00-c474-44ad-8e12-faedb8c8d407.jpg', 'بخاخ تلميع لطلاء السيارة بعبوة زرقاء ورأس رش على خلفية بيضاء', array[]::text[], 'car', false),
  ('iq', '252bb5dc-1bdf-4ba5-8264-839c1f09bd44'::uuid, 'studio-ba6bf1c5-a815-4cc0-9c1e-22aabad79b27.jpg', 'مروحة بيضاء قابلة للطي على حامل قابل للتعديل على خلفية بيضاء', array['04c779be-6dd2-4cd0-90e8-ad12fd9a8eb9.jpg', '8fb902c1-3c02-4ce7-9204-d9005eb737b7.jpg', '57e64a75-56a6-426f-8e78-2e74811eb059.jpg', '0f70fba0-46ac-4cbf-adb9-3f08adc2fc24.jpg', '7de3d831-4351-4699-901d-f4ba753f3af0.jpg', 'f33ec246-8cf9-49a8-a824-96b94a5d1e13.jpg', '27a37ad7-cafa-49ba-b26b-5b4dc913e14c.jpg', '11f00323-bd61-4cdd-91bf-4ad1c896f839.jpg', '58cc2265-d252-4c13-aca6-449c58d185f0.jpg']::text[], 'appliances', false),
  ('iq', '28c374b7-8ed9-4607-b9dd-e7046811ed99'::uuid, 'studio-6d6dc11a-99b9-48ae-8920-4cfbfff1f913.jpg', 'ماكينة خياطة صغيرة بيضاء وبنفسجية مع دواسة ومحول كهرباء وبكرات على خلفية بيضاء', array['7d70f1e6-18e4-4c19-ae16-48495feeec20.jpg', 'f2711a5d-21f5-4dde-b8d8-14881f3fb46e.jpg', '9da489b0-7842-42a0-9604-cbceafdba3a2.jpg', '2976f858-87b9-4666-a7a9-dead8f12c2c7.jpg']::text[], 'appliances', false)
    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if not exists (select 1 from public.brain_listings b where b.store_code = r.store and b.listing_id = r.listing) then absent := absent + 1; continue; end if;
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-16') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: % products shown again, % listings not in this database', restored, absent;
end $$;

select public.brain_daily_rerun('iq');
