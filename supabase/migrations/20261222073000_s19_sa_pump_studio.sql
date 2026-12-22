-- Session 19 (22 Dec 2026), Saudi air pump 9675: every supplier photo shows tools the data does not list, or a warranty.
-- The supplier's own photo cut out on white (scripts/picture-studio.py) shows the pump with its hose and plug only; the workflow
-- "Studio pictures upload" re-made it and put it in the bucket product-media. No supplier photo or video is kept in the gallery.
insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
  ('studio-74c76353-ad92-4617-b7cf-e7ebe8e80463.jpg', 'eff612ae-1e70-416a-8ad7-1238514a3881.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [65, 59, 490, 394], "product_px": 426, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 538, '01ae245d7e62cd04556f9c383539053b5de06ca6f6b353d93eac4d1a938f1b4e', 'ab0d456d77abf819668085f79cba530e22cd6178c496038ab07af6e2f2150f0e', 'session-19', 'two-cylinder air pump alone, 426 px, clean outline')
on conflict (id) do nothing;
do $$
begin
  -- a test database (CI) does not hold this listing
  if exists (select 1 from public.brain_listings b where b.store_code = 'sa' and b.listing_id = '71965db4-0031-45f1-85bd-77344f99a88c'::uuid) then
    if not public.studio_restore('sa', '71965db4-0031-45f1-85bd-77344f99a88c'::uuid, 'studio-74c76353-ad92-4617-b7cf-e7ebe8e80463.jpg',
        'ماطور هواء للسيارة بأسطوانتين مع خرطوم وسلك توصيل على خلفية بيضاء', '{}'::text[], 'car', false, 'session-19') then
      raise exception 'the pump was not restored';
    end if;
    update public.brain_listings set extras = extras - 'videos' where store_code = 'sa' and listing_id = '71965db4-0031-45f1-85bd-77344f99a88c'::uuid;
  end if;
end $$;
