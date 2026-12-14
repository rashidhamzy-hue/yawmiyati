-- Session 16 (14 Dec 2026), Iraq wave 4 (build 5800420b): 16 products published (10 with a supplier photo the page
-- helpers passed, 6 through the studio). The session's own look at the first pictures hides 4 of the 10 (box cut off,
-- accessories the title names not shown, tool touching the frame) and swaps one; the solar work light moves to tools.
-- Then the Iraq nightly loop by hand.
-- First pictures: 5 pass, 1 swapped, 4 hidden for the studio; 4 gallery photos dropped.
do $$
declare r record; n integer; passed integer := 0;
begin
  update public.brain_listings b
     set media = (select coalesce(jsonb_agg(m order by ord), '[]'::jsonb) from jsonb_array_elements(b.media) with ordinality as x(m, ord)
                   where m->>'id' <> all (array['ef33a5a7-b9cd-45c5-9a63-34fcccf51245.png', '8d3851cd-ff2c-4e72-b8e4-c7737823130f.jpg', 'cf82fce0-19a4-445f-8db6-962c44d833a5.png', 'f05714b2-8f6e-459e-826a-f2c93d853247.png']::text[])),
         updated_at = now()
   where b.store_code = 'iq' and b.run_id = '5800420b-8f4f-474b-ae47-757e35e8f7c0'
     and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = any (array['ef33a5a7-b9cd-45c5-9a63-34fcccf51245.png', '8d3851cd-ff2c-4e72-b8e4-c7737823130f.jpg', 'cf82fce0-19a4-445f-8db6-962c44d833a5.png', 'f05714b2-8f6e-459e-826a-f2c93d853247.png']::text[]));
  update public.brain_listings set category = 'tools', updated_at = now() where store_code = 'iq' and listing_id = '6e591d32-7ce3-40be-b568-f360d69e9d4e'::uuid;
  update public.brain_listings b
     set media = (select jsonb_agg(m order by (m->>'id') <> 'dd25ac9a-d283-4630-808c-f9ab4ffa3562.jpg', ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord)),
         updated_at = now()
   where b.store_code = 'iq' and b.listing_id = '327af2ff-3862-434b-beb3-499781755fb3'::uuid and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = 'dd25ac9a-d283-4630-808c-f9ab4ffa3562.jpg');
  for r in select * from (values
      ('7e3085b5-85e0-4e8b-b5b4-37dbac241ed7', '669400c7-050f-4914-8201-7bbd3783e03e.jpg', 'appliances'),
      ('b43b9e13-97db-49c4-90ae-1b2aebc015dd', '79a1291a-a6d2-4406-96b0-86a098e55a95.png', 'kitchen'),
      ('565d2585-0149-4ca3-b55e-a79dc45b9e4c', '6918ac4a-7b56-45c7-b19d-7298bfe7f4c4.jpg', 'kitchen'),
      ('cd9b634b-1ec7-413c-95b7-ee98284ff437', 'b15cd895-1cc7-4b95-b1f7-d7180cbb9d3c.jpg', 'kids'),
      ('ec53d425-32f7-4a59-aa70-c4ff58322ab5', '8e723c3a-a2cc-4053-9209-55e03ae90591.jpg', 'home'),
      ('327af2ff-3862-434b-beb3-499781755fb3', 'dd25ac9a-d283-4630-808c-f9ab4ffa3562.jpg', 'cleaning')
    ) as t(listing, first_id, section)
  loop
    update public.brain_listings b
       set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', r.first_id, 'section_ok', r.section,
             'gallery_ok', (select jsonb_agg(m->>'id' order by ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord))),
           updated_at = now()
     where b.store_code = 'iq' and b.listing_id = r.listing::uuid and b.media->0->>'id' = r.first_id and b.category = r.section;
    get diagnostics n = row_count; passed := passed + n;
  end loop;
  raise notice 'approved % (expected 6)', passed;
  update public.brain_listings b
     set paused = jsonb_build_object('by', 'brain', 'kind', 'main_picture', 'at', now(),
           'reason', 'Session 16: no supplier photo meets the main-picture standard; goes to the studio.',
           'seen', coalesce((select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m), '[]'::jsonb)),
         updated_at = now()
   where b.store_code = 'iq' and b.listing_id = any (array['7353add8-a079-477e-b215-ec9396af05d7'::uuid, '0e83859d-6622-49fb-b93f-08b3b3990008'::uuid, '731b3064-7f71-421c-b517-ac2a60040cdc'::uuid, '6e591d32-7ce3-40be-b568-f360d69e9d4e'::uuid]) and b.paused is null;
end $$;
-- Studio pictures: the supplier's own photo cut out locally and centred on white (scripts/picture-studio.py), judged at
-- full size beside its original by a helper and again by the session; re-made, matched and uploaded by "Studio pictures upload".
insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
  ('studio-57791837-f2f0-466d-94c3-97434d44abb5.jpg', 'cfdaffc6-fbf2-458b-8113-719274d11a32.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [42, 108, 315, 540], "product_px": 433, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 546, '39ec671c8335b857720921c7a72330f50dfdbedb4d0019e543b442fb15b04268', '03a4e12c1f7d969bc82dd4a8c066b65220126188aa6b3de3cace4df44b0e8a69', 'session-16', 'cooler whole with remote, 433 px, feature text dropped, no drawn airflow; source poster dropped from gallery as repeat'),
  ('studio-c05c512a-789b-4bf8-b71c-b7f208640301.jpg', 'bd604c6d-add7-4f0a-951f-c120bbd9fc0d.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [73, 89, 527, 550], "product_px": 462, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 582, 'c86995ecc30aafbdb79d02c11a01cdb80b7dffce6141461edc809518e6049931', '10fc77fd36a03520f4011f6e6b4bad5be9acbb097fa2ee8722c76d9018d4d4ea', 'session-16', 'vacuum whole with hose, wand and floor nozzle, 462 px, poster text and floor gone; dropped 67f1385b (not among the photos seen)'),
  ('studio-923ae94d-6e86-4de1-8e6d-eb364027f877.jpg', 'a424630e-a416-4cc8-a3d0-2c1a4f010fe6.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [256, 12, 469, 519], "product_px": 508, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 640, 'bdcae183808b6f62216b0ce15bf787e692cffb09c4eec7198bca9115aef3b42f', '4cbd560aa6fed30b5b445f8bca579159640293273855212fe850c562b0f191dc', 'session-16', 'stick vacuum whole, handle to floor head, 508 px, poster text gone, white parts intact'),
  ('studio-ecff8a75-635d-46ea-ab63-66c8ce3a4571.jpg', '8052edf7-4168-437e-a0f9-50721ddd5f1d.webp', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [158, 58, 294, 577], "product_px": 520, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 655, '70a91a526b61252b1037d23a2bb689138e28b1c991e1ffe41ce44473f23867dc', 'c6580841514213f5fa615b1ed96f05b8a643c488fb108a07d2bdacdc7dcef228', 'session-16', 'one 1000 ml can whole, 520 px, caption dropped; gallery drops 400 ml and 500 ml cans, three-can photo and source repeat'),
  ('studio-1d6ca353-ef50-4224-b861-e37580b9d980.jpg', '020c6e3c-81a5-49e1-913c-85580e082ba6.webp', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [151, 64, 289, 556], "product_px": 493, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 621, '3c1a8edc01738953b839d6f04389fc2d4038f6dc5b810cea1d92b246c2598efa', '8bb736c7aa8c93ae9997dc7e160b9b77fa4c4d33dbacfc7915a74434d7e11c7f', 'session-16', 'one 235 ml can front, 493 px, clear cap intact; source dropped from gallery as repeat'),
  ('studio-1e10539e-3470-4a12-9ad2-13dd30b2ffc9.jpg', '9807c632-b6da-4799-95c4-cb3385fe64b7.webp', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [15, 45, 209, 546], "product_px": 502, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 632, '1497264de72cc71c8c3fa342a0a5586eb444c8512acc3990d5e33db5beafe8f8', '19733c07b97431ccdf6d24cee64b5e7ba2d6aae8d1acf6da6f61fd7a94bebd13', 'session-16', 'one 330 ml bottle with trigger whole, 502 px, feature list dropped; source dropped from gallery as repeat')
on conflict (id) do nothing;
do $$
declare r record; restored integer := 0; absent integer := 0;
begin
  for r in select * from (values
  ('iq', '69a98c69-39bb-4699-b86c-9c1620f2f4ce'::uuid, 'studio-57791837-f2f0-466d-94c3-97434d44abb5.jpg', 'مبرد هواء متنقل أبيض وأسود مع جهاز التحكم عن بعد على خلفية بيضاء', array['41893566-f02a-424d-964b-5595fdd7f4bc.jpg', '268fb5a3-2523-4a7f-9286-ea3d8971c54b.jpg', 'cc9b0e79-bcb4-4b18-8dc5-0806ee78740a.jpg']::text[], 'appliances', false),
  ('iq', '8a07bfaf-b4cd-469a-acff-5c88c2ffb02f'::uuid, 'studio-c05c512a-789b-4bf8-b71c-b7f208640301.jpg', 'مكنسة كهربائية حمراء وسوداء للتنظيف الجاف والرطب مع خرطوم وفرشاة أرضية على خلفية بيضاء', array['7122d8c5-b683-4e44-9a51-6f2f749957da.jpg', '8b8f5ad3-38a6-461a-a837-eb0826b3af3f.jpg', 'fee5fd4f-1999-4873-9442-1b9f328125d6.jpg', '46e72e0a-07a4-419e-a537-6b65767c310f.jpg', '2fc248db-d443-4da7-9ab6-35897ae288ac.jpg', '3fe0e717-04ff-4b0e-8176-977bb6b9a53b.jpg', '9374c7fa-4c20-4285-88b5-555aff8c3a49.jpg', '00e38533-c0b1-44f1-983d-4c6983ab561e.jpg', '336d28ff-4c23-4101-a157-f4c3ade9c740.jpg']::text[], 'appliances', false),
  ('iq', '8da54617-8d22-487c-961e-03f878f9ee96'::uuid, 'studio-923ae94d-6e86-4de1-8e6d-eb364027f877.jpg', 'مكنسة لاسلكية عمودية بيضاء مع وعاء غبار شفاف على خلفية بيضاء', array['3a22e721-dc8f-47aa-ada9-4eb62f90d5b4.png', 'cda13270-79ab-42e9-ba93-d4d23513e1b1.png', '3f2fc95c-1b90-4b9c-b30f-002bd29bc393.png']::text[], 'appliances', false),
  ('iq', '8a720687-0982-46fc-9b4f-3117de98729f'::uuid, 'studio-ecff8a75-635d-46ea-ab63-66c8ce3a4571.jpg', 'بخاخ طفاية حريق أحمر بسعة 1000 مل على خلفية بيضاء', array['86115415-0576-4216-a55a-47b78f0ac8c0.png', '342d4fde-920d-4c1c-9fd2-87522144e7ca.png', 'df6eceee-ca8c-4c9a-8e7a-df72b93b79d2.png', 'e19f5b6c-2c79-4a01-91e4-bf97194e3c19.webp']::text[], 'home', false),
  ('iq', '4afea024-83cf-43ea-9f27-0de7e501e4bc'::uuid, 'studio-1d6ca353-ef50-4224-b861-e37580b9d980.jpg', 'بخاخ تجديد فوانيس السيارة GETSUN بعبوة سوداء وغطاء شفاف على خلفية بيضاء', array['6d4ec096-e31e-4977-93dd-7a4177fdfb3c.jpg', '0cd95661-b57a-4aa9-9a5e-2942ff5898f8.jpg', '4ed30d3d-3312-4042-a7cc-5f98208c317b.jpg', '6e99bdf3-c710-4c00-a660-0445e21717cb.jpg']::text[], 'car', false),
  ('iq', '05df771e-80b9-488c-b4b5-ae3f5f6b30d0'::uuid, 'studio-1e10539e-3470-4a12-9ad2-13dd30b2ffc9.jpg', 'بخاخ ملمع وحماية طلاء السيارة Shield Bright بعبوة سوداء وحمراء على خلفية بيضاء', array['cfcf711a-4033-4ad0-b295-59f2fe523861.jpg']::text[], 'car', false)
    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if not exists (select 1 from public.brain_listings b where b.store_code = r.store and b.listing_id = r.listing) then absent := absent + 1; continue; end if;
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-16') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: % products shown again, % listings not in this database', restored, absent;
end $$;

select public.brain_daily_rerun('iq');
