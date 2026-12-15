-- Session 16 (15 Dec 2026), Saudi wave s16-3 (run 82128a09) closed.
--   * The slow juicer (18833) is shown with Taager's own photo: the whole juicer with its parts and its box on a plain
--     light background, looked at full size; its main picture, section and gallery are recorded as looked at.
--   * One studio picture made from Taager's own photo (slim storage cabinet, 13197), looked at full size; the other
--     three hidden products of the wave have no photo that passes and are listed for Taager.
--   * Then the Saudi nightly loop is rerun.
do $$
declare n integer;
begin
  update public.brain_listings b
     set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', b.media->0->>'id', 'section_ok', b.category,
           'gallery_ok', (select jsonb_agg(m->>'id' order by ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord))),
         updated_at = now()
   where b.store_code = 'sa' and b.listing_id = '70f5a110-3dcf-49c6-9003-54a8097d65bc'
     and b.media->0->>'id' = 'df84d6f9-8527-44f4-a903-4c31a396af3d.jpg' and b.category = 'kitchen';
  get diagnostics n = row_count;
  raise notice 'juicer approved: %', n;
end $$;

insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
  ('studio-2e21cb3c-6bba-47cc-90cc-e9b864484219.jpg', '2699b494-4b0e-4bc2-981b-c79ebd21d5b8.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [67, 111, 429, 552], "product_px": 442, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 558, '0ac307bbbf5182297a1fb52037ec42c245f3076b9d5252eb43239b3fd56f6df1', 'e0c5706fdc72e6b4e698d8b9549046683fd5c101c9a0f6fe9802697e57ae3082', 'session-16', 'whole cabinet alone, 442 px, heading and icons dropped, checked at full size')
on conflict (id) do nothing;
do $$
declare r record; restored integer := 0; absent integer := 0;
begin
  for r in select * from (values
  ('sa', 'fbae76d4-4458-4f70-872b-616e2646c8b7'::uuid, 'studio-2e21cb3c-6bba-47cc-90cc-e9b864484219.jpg', 'خزانة تخزين نحيفة بيضاء بغطاء علوي شفاف ودرجين بنيين شفافين على خلفية بيضاء', array['2699b494-4b0e-4bc2-981b-c79ebd21d5b8.png', '45668730-8957-41ee-93c5-7c2bd35a6fc1.png', 'd723bac4-e679-46d4-a735-53d9fdd69fb1.png', '64bf747e-b9c2-4259-a6a8-bbb36de1c9b5.png', '90dc427d-d4fb-4916-9ebc-737ef7810fd6.png', 'cbb946fe-8d18-4e19-8328-ddd7e393ee1c.png']::text[], 'organize', false)
    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if not exists (select 1 from public.brain_listings b where b.store_code = r.store and b.listing_id = r.listing) then absent := absent + 1; continue; end if;
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-16') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: % products shown again, % listings not in this database', restored, absent;
end $$;

select public.brain_daily_rerun('sa');
