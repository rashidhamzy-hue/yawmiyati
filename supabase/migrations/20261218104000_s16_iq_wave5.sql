-- Session 16 (14 Dec 2026), Iraq wave 5 (build a879c6c3, family alternates and singles not yet read): 11 published
-- (9 with a supplier photo the page helpers passed, 2 through the studio). The session's look keeps 4 first pictures and
-- hides 5 (box larger than the product, collage, items the title names not shown); the backpack sprayer moves to tools.
-- Then the Iraq nightly loop by hand. Iraq is now fully decided.
-- First pictures: 4 pass, 0 swapped, 5 hidden for the studio; 19 gallery photos dropped.
do $$
declare r record; n integer; passed integer := 0;
begin
  update public.brain_listings b
     set media = (select coalesce(jsonb_agg(m order by ord), '[]'::jsonb) from jsonb_array_elements(b.media) with ordinality as x(m, ord)
                   where m->>'id' <> all (array['afb8e56e-1d28-4376-8454-e5628ee45efa.png', '3f3b6a71-49ef-46a9-a957-3c042157fca8.jpg', 'c4fc9910-6e98-4de6-b2a4-aeafd8bcf882.jpg', '4a6f068a-a7ef-4ce0-9a3f-be8ab7ec5c42.jpg', 'f1695a33-79a7-4fbb-ba92-c493f47be4be.jpg', '700a5c04-0f10-4136-b7bf-5dea70d3ddcb.jpg', '2bc49169-7b95-46b6-82ea-27ece49e70b7.jpg', '5feec14f-19b3-4114-80bb-44c2a54b86d5.jpg', 'b55ede86-52d9-4d2b-b0f0-b262779a36d2.png', '56e5dbfd-3cd9-49af-8f96-d0540d611c7e.jpg', 'efc58254-2a83-4e4f-8754-d90772e69931.jpg', '741076a3-686d-4c84-bbd8-ea9ed3939efe.jpg', '56565e70-a50a-4fe2-9609-b730702a735a.jpg', '786461cf-7d30-419c-8746-7d965161aadb.png', '3b49fb89-f745-49b2-8a1b-36885777331f.png', 'f14e323a-7c72-44af-bff9-63c87ea057d6.png', '19ea5c32-9a5f-4aea-9486-ef4d4f86f503.png', 'a80c4b4b-c210-4584-b10d-f1019d738e48.png', '4a506bac-3896-4c83-b9ad-488cdde777e0.png']::text[])),
         updated_at = now()
   where b.store_code = 'iq' and b.run_id = 'a879c6c3-fb98-4610-a3d4-5aa5c9fc0960'
     and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = any (array['afb8e56e-1d28-4376-8454-e5628ee45efa.png', '3f3b6a71-49ef-46a9-a957-3c042157fca8.jpg', 'c4fc9910-6e98-4de6-b2a4-aeafd8bcf882.jpg', '4a6f068a-a7ef-4ce0-9a3f-be8ab7ec5c42.jpg', 'f1695a33-79a7-4fbb-ba92-c493f47be4be.jpg', '700a5c04-0f10-4136-b7bf-5dea70d3ddcb.jpg', '2bc49169-7b95-46b6-82ea-27ece49e70b7.jpg', '5feec14f-19b3-4114-80bb-44c2a54b86d5.jpg', 'b55ede86-52d9-4d2b-b0f0-b262779a36d2.png', '56e5dbfd-3cd9-49af-8f96-d0540d611c7e.jpg', 'efc58254-2a83-4e4f-8754-d90772e69931.jpg', '741076a3-686d-4c84-bbd8-ea9ed3939efe.jpg', '56565e70-a50a-4fe2-9609-b730702a735a.jpg', '786461cf-7d30-419c-8746-7d965161aadb.png', '3b49fb89-f745-49b2-8a1b-36885777331f.png', 'f14e323a-7c72-44af-bff9-63c87ea057d6.png', '19ea5c32-9a5f-4aea-9486-ef4d4f86f503.png', 'a80c4b4b-c210-4584-b10d-f1019d738e48.png', '4a506bac-3896-4c83-b9ad-488cdde777e0.png']::text[]));
  update public.brain_listings set category = 'tools', updated_at = now() where store_code = 'iq' and listing_id = '47d302c8-2e11-48c8-bb22-e2f96802209e'::uuid;
  for r in select * from (values
      ('f6b63bea-f5c1-4ed7-9dc9-deba43d6d32f', '8cc11188-90de-4ab6-a3ed-3c8e91113a7d.jpg', 'tools'),
      ('eb4f0560-e22b-469a-b5b4-5015d0bb68c8', 'cf1daf74-7ae4-47ee-8b73-842ef33b5002.jpg', 'appliances'),
      ('47d302c8-2e11-48c8-bb22-e2f96802209e', 'fbc7f8d6-7473-4a6a-9a76-ac05dedae975.png', 'tools'),
      ('2b51e5d0-cbb2-46e8-9a56-ff95ffe9e5e5', 'a82a00d0-88ba-494f-8cb4-0cdac746817c.png', 'organize')
    ) as t(listing, first_id, section)
  loop
    update public.brain_listings b
       set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', r.first_id, 'section_ok', r.section,
             'gallery_ok', (select jsonb_agg(m->>'id' order by ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord))),
           updated_at = now()
     where b.store_code = 'iq' and b.listing_id = r.listing::uuid and b.media->0->>'id' = r.first_id and b.category = r.section;
    get diagnostics n = row_count; passed := passed + n;
  end loop;
  raise notice 'approved % (expected 4)', passed;
  update public.brain_listings b
     set paused = jsonb_build_object('by', 'brain', 'kind', 'main_picture', 'at', now(),
           'reason', 'Session 16: no supplier photo meets the main-picture standard; goes to the studio.',
           'seen', coalesce((select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m), '[]'::jsonb)),
         updated_at = now()
   where b.store_code = 'iq' and b.listing_id = any (array['47bc72d3-b140-4b0c-8e34-61a4439d4a7d'::uuid, 'c7a92e56-66ef-48f0-9a9b-041f080f945e'::uuid, '93020d4a-8082-4356-9d15-a7e960fdfe4d'::uuid, '8c98b42e-e1bb-450c-a88b-a28af8f77865'::uuid, 'f6aff998-43be-4310-b181-b7e54f913800'::uuid]) and b.paused is null;
end $$;
-- Studio pictures: the supplier's own photo cut out locally and centred on white (scripts/picture-studio.py), judged at
-- full size beside its original by a helper and again by the session; re-made, matched and uploaded by "Studio pictures upload".
insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
  ('studio-4cec010b-accf-4960-aa43-683631e3be4b.jpg', '8be138fd-096a-4e52-99fc-cb13f7201673.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [8, 13, 582, 558], "product_px": 575, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 724, '716e8d6a0791c2f65e627bc833060004e8d0b3c1b36a5acf231edeaf1cb2b84b', '72ecadbc6145ef1fffb6ff4a902b350aeed484b3c194d8676202c52455f55137', 'session-16', 'whole black holder, clean outline, 575 px; approved supplier photo dropped from gallery as a repeat'),
  ('studio-4fcb9c1f-8322-4270-acec-95fa9de8a1e9.jpg', '5a464140-467f-454f-b556-59a9665b60de.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [148, 42, 392, 578], "product_px": 537, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 676, 'fe09f78ecdcfdc5e3bb8b653914ea4b4ac2019242a29c4729425e7af6f45efeb', '8f1185d91694da79dcf7c0b905be95aff05af42f9dce35c9601130694887cf27', 'session-16', 'whole teal iron, soleplate inset dropped, clean, 537 px; dropped 87762e3d (steamer with hose, different model) and the approved photo itself')
on conflict (id) do nothing;
do $$
declare r record; restored integer := 0; absent integer := 0;
begin
  for r in select * from (values
  ('iq', 'b7095a6d-29c0-45c3-9196-9839a137493f'::uuid, 'studio-4cec010b-accf-4960-aa43-683631e3be4b.jpg', 'حامل هاتف أسود للسيارة يُثبَّت على المرآة الداخلية مع ملقط الهاتف على خلفية بيضاء', array['7c6657e3-d3ad-4d1b-af52-f30474705c65.png', 'f3985cd5-ebbe-43ab-bc78-d78cae472e0f.png', '478ca5d8-27dc-4d5c-be11-0c8d903fac73.png', 'c125671b-8c69-45b0-873b-71b8438d8bb9.png', 'e718898f-87f3-4693-909e-1cf1ebf5be43.png', '97f59588-033a-47d0-aa8b-0dbd247989ab.png', '817e469a-13a3-40a4-a1ef-fe022449f634.png']::text[], 'car', false),
  ('iq', '84405be4-db43-4139-a0df-3363eaff0921'::uuid, 'studio-4fcb9c1f-8322-4270-acec-95fa9de8a1e9.jpg', 'مكواة ملابس صغيرة محمولة باللون الأخضر المزرق على خلفية بيضاء', array['d9bca7e2-9d51-4260-89c1-56b454c9e2c7.png', '97ab8f94-c4eb-463f-873c-4a04ca4ec0e6.png', '7e77c5ca-c200-48aa-99e2-f1dfe95abe1d.png']::text[], 'appliances', false)
    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if not exists (select 1 from public.brain_listings b where b.store_code = r.store and b.listing_id = r.listing) then absent := absent + 1; continue; end if;
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-16') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: % products shown again, % listings not in this database', restored, absent;
end $$;

select public.brain_daily_rerun('iq');
