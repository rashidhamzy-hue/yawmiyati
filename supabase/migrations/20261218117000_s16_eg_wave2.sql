-- Session 16, Egypt wave 2 (build c1c5c234): the 11 picks Duet's market check cleared (14 Dec 2026).
-- Published by session control: 5 with supplier photos (9990, 4963, 7837, 8110, 8399), 6 for the studio (15142, 17395, 9695, 11511, 13412, 14713).
-- 13 rejected as dearer than market; 2935 and 16976 held (a possible Amazon.eg match was never checked).
-- Supplier photos: each first picture, gallery and section looked at at full size; photos with sales text, a model or a different fan dropped.
-- First pictures: 5 pass, 0 swapped, 0 hidden for the studio; 9 gallery photos dropped.
do $$
declare r record; n integer; passed integer := 0;
begin
  update public.brain_listings b
     set media = (select coalesce(jsonb_agg(m order by ord), '[]'::jsonb) from jsonb_array_elements(b.media) with ordinality as x(m, ord)
                   where m->>'id' <> all (array['70739961-5144-416c-8a35-3fbaf3f76483.png', '21583fef-0e53-409b-bfb1-cfa52c874615.png', 'd42c70dd-7068-4578-b9de-e7a69dd7284e.png', 'dc5878e2-5c9d-4472-930c-13023565481a.jpg', '4c0e0bc3-be3a-4870-b4bd-dce0303548fd.jpg', '8b24d827-73d0-4f13-b5d9-960e878c94b9.jpg', '9873513b-93b1-4982-941f-5fc9f0244d19.png', '607a0d60-2c37-4159-b04b-650343548699.png', '0db284d2-848c-4ff5-aeba-1cb89c7496bd.png']::text[])),
         updated_at = now()
   where b.store_code = 'eg' and b.run_id = 'c1c5c234-e2d9-465e-9b9d-c9e5f1b43fef'
     and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = any (array['70739961-5144-416c-8a35-3fbaf3f76483.png', '21583fef-0e53-409b-bfb1-cfa52c874615.png', 'd42c70dd-7068-4578-b9de-e7a69dd7284e.png', 'dc5878e2-5c9d-4472-930c-13023565481a.jpg', '4c0e0bc3-be3a-4870-b4bd-dce0303548fd.jpg', '8b24d827-73d0-4f13-b5d9-960e878c94b9.jpg', '9873513b-93b1-4982-941f-5fc9f0244d19.png', '607a0d60-2c37-4159-b04b-650343548699.png', '0db284d2-848c-4ff5-aeba-1cb89c7496bd.png']::text[]));
  for r in select * from (values
      ('ba4769a0-151e-46a3-8b10-6bb5e7944c50', '49265eb4-cc12-4a35-a643-5fab9ee20451.jpg', 'kitchen'),
      ('8e669458-bfc2-4b55-8db4-12346dddef88', '11c8c929-0669-49c7-8b93-66f794868005.jpg', 'beauty'),
      ('1548bc1d-e6ef-450c-b312-fc39a1961d6c', '3ba51a17-715d-4353-901d-e135ef108802.jpg', 'appliances'),
      ('bccc2e5a-f022-4748-a5b9-793483da947e', '597433d0-e638-4ebb-bdf6-c4bea6ca012c.jpg', 'home'),
      ('4cc9a3f1-bc33-41f0-a609-27f586d30490', 'c7d063fe-7ec3-41f2-a2d2-7383f8e65bc8.png', 'appliances')
    ) as t(listing, first_id, section)
  loop
    update public.brain_listings b
       set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', r.first_id, 'section_ok', r.section,
             'gallery_ok', (select jsonb_agg(m->>'id' order by ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord))),
           updated_at = now()
     where b.store_code = 'eg' and b.listing_id = r.listing::uuid and b.media->0->>'id' = r.first_id and b.category = r.section;
    get diagnostics n = row_count; passed := passed + n;
  end loop;
  raise notice 'approved % (expected 5)', passed;
end $$;
-- Studio pictures: the supplier's own photo cut out locally and centred on white (scripts/picture-studio.py), judged at
-- full size beside its original by a helper and again by the session; re-made, matched and uploaded by "Studio pictures upload".
insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
  ('studio-0d414c10-41a4-4d2f-81db-2a56b4e582e3.jpg', '3e151f8d-4f2e-468e-b20b-751ab760280e.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [156, 174, 443, 579], "product_px": 406, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 512, '7053219e62bba0415a63ccbcce5d250ae170a302f594756e0cac4884b4e9565e', '5d7d0c8c91514b2fdf136dc34b996dc59047dd8e7647fd13ab35dca6197780b9', 'session-16', 'clean cut, text, clouds and stars dropped; 406 px; colour random'),
  ('studio-5f1f9526-de78-48d6-bc08-070318e289e4.jpg', '0012ee18-a3c8-4112-ad73-eb8ea54ce74f.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [209, 16, 511, 449], "product_px": 434, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 548, '95387203dc12dafe8ca5c555b225ce84802ebab779349b0764399c99b80371c2', 'c7cd832b08735bd2cfa173618c746cc743c15b0d54eed4c947c6bd9f9d7f1282', 'session-16', 'folded chair, whole, clean outline; 434 px; other clean photos cut at the border'),
  ('studio-4b3005b7-2b7e-447e-b35b-5c90a69baed0.jpg', 'c21f5203-0406-4414-a56c-eb185ba2ce86.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [23, 22, 336, 599], "product_px": 578, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 725, '7f086be693f50b8848e370d159f4b103de56ebc983aa825c96a2133b578c4070', '959d3f46f2ce733223d8c62dc8be6f5fac1a647da976e98be2be0e27ef2f9fab', 'session-16', 'whole frame and both pads, inset photo dropped; 578 px'),
  ('studio-83135795-57b2-4a07-a478-957f1f5346e3.jpg', '7d35460d-06f7-4e59-82dd-462eb6806fef.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [86, 15, 501, 537], "product_px": 523, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 659, 'b641a0e983035c184e6ad2c2b596811aab35c5cff6956f5640e8c2ceaedb4d40', '15ee1c7f77e630a315e1f47d6f69d292dec8901b1c41fd43a4892e654538d64f', 'session-16', 'photo 7 main: size lines dropped, whole red unit, clean'),
  ('studio-361244a1-0568-4c44-b5da-e3c285189d4c.jpg', 'b1f8718d-79c2-4324-881c-81efb472bb57.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [17, 327, 580, 599], "product_px": 564, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 710, 'f8779d9dd9197b1960de2a28fcd6a97457cceff79d1151a0bb84206d74b7d728', '49b3120c15097d65f06bef41396bf9884d8b6d599673a9635520fb3d9d58631e', 'session-16', 'photo 1 main: box and spatulas dropped, crepe maker whole, clean'),
  ('studio-4590c2da-89bf-4b6d-bdcd-378f83fdadbb.jpg', '73d7c1d5-451e-45ca-adab-86885686f3ef.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [144, 98, 467, 518], "product_px": 421, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 531, 'b378f716b094728fcaec10d588fc4f0c25b8735e4d671a37f4af6b9e72375d1f', '71d6ecdbfade9f3554b7017edaa566204d07e5e0b870a0526bea2ac32f5d9f1b', 'session-16', 'photo 1 main: 421 px, captions dropped, cable loop whole')
on conflict (id) do nothing;
do $$
declare r record; restored integer := 0; absent integer := 0;
begin
  for r in select * from (values
  ('eg', '4c6ef636-9996-4be4-951c-38d6428c109b'::uuid, 'studio-0d414c10-41a4-4d2f-81db-2a56b4e582e3.jpg', 'لعبة فانوس على شكل هلال أصفر يجلس عليه مجسم رجل فوق قاعدة خضراء على خلفية بيضاء', array['852aff5f-005d-45c1-9f5a-8e4e39a917f1.jpg', '41662d69-fc77-4750-bbd4-356607941e66.png', '3e151f8d-4f2e-468e-b20b-751ab760280e.png']::text[], 'kids', false),
  ('eg', '12fd7806-0fa0-4a6c-bb7a-292f637a6685'::uuid, 'studio-5f1f9526-de78-48d6-bc08-070318e289e4.jpg', 'كرسي رحلات مطوي بقماش مموه وإطار معدني أسود على خلفية بيضاء', array['2ff24e9f-3b61-4fb4-bb65-84dd962c158a.png', 'd1504cfc-1b46-461e-b8e7-a73639d4a04c.jpg', '2f50c5de-b06e-4e68-9306-9f1748f22c49.jpg', '0012ee18-a3c8-4112-ad73-eb8ea54ce74f.jpg', '6b6182f4-8edf-4c4f-95a8-3fb07f2c15da.png']::text[], 'home', false),
  ('eg', '5507f7e4-f822-4175-a0ec-9479c8331980'::uuid, 'studio-4b3005b7-2b7e-447e-b35b-5c90a69baed0.jpg', 'مسند ركبة بإطار من الفولاذ المقاوم للصدأ ووسادتين سوداوين على خلفية بيضاء', array['c21f5203-0406-4414-a56c-eb185ba2ce86.jpg', '94254c12-ee7f-4fac-8e13-eac3a05b88e1.jpg', 'fb1b075f-a28f-42c6-b617-49be3cc2d99e.jpg', '88599979-cb04-48c3-b746-ea5b06f5312b.jpg', '441b4b7d-63da-4b36-ab15-26c77c2f10a9.jpg']::text[], 'home', false),
  ('eg', '89edadff-8e7f-4108-a71b-8110efbeb4b3'::uuid, 'studio-83135795-57b2-4a07-a478-957f1f5346e3.jpg', 'صانعة وافل حمراء مفتوحة بألواح الوافل على خلفية بيضاء', array['3abdfa56-e55d-4a32-8ef2-af61930bd170.png', '23bcc0f8-9665-4b9d-8927-1edb2123bf7c.jpg', 'e970c471-0256-4a3f-a5a1-b60f83267b01.jpg', '33fa9939-45ff-4508-9fa8-f5400983cebc.jpg', 'bf571972-88ea-45af-9fc3-9231ed365e82.jpg', '1813609a-f41b-40af-a41a-1f190e38ff62.png', '7d35460d-06f7-4e59-82dd-462eb6806fef.jpg']::text[], 'kitchen', false),
  ('eg', '585af94e-2ece-4637-87eb-25a57ca5e097'::uuid, 'studio-361244a1-0568-4c44-b5da-e3c285189d4c.jpg', 'صانع كريب أسود دائري بسطح غير لاصق على خلفية بيضاء', array['b1f8718d-79c2-4324-881c-81efb472bb57.png', '40bf533c-bd61-4b28-bf0c-ea82db4aa567.png', '7ccfe71c-6594-4688-ba06-f85c0bb2a7cd.jpg']::text[], 'kitchen', false),
  ('eg', 'c12dda19-9b82-43cf-afc3-19dbd3fb1c1a'::uuid, 'studio-4590c2da-89bf-4b6d-bdcd-378f83fdadbb.jpg', 'قفل أمان أبيض للنوافذ المنزلقة بحلقة مرنة وأسطوانة مفتاح فضية على خلفية بيضاء', array['73d7c1d5-451e-45ca-adab-86885686f3ef.png', '1a73cbfb-8612-4f4c-bcf0-b04a60886ff4.png', '1b5d2239-b435-4e95-99f9-2f44e868bbac.png']::text[], 'home', false)
    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if not exists (select 1 from public.brain_listings b where b.store_code = r.store and b.listing_id = r.listing) then absent := absent + 1; continue; end if;
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-16') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: % products shown again, % listings not in this database', restored, absent;
end $$;

select public.brain_daily_rerun('eg');
