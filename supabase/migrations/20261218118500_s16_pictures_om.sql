-- Session 16, pictures pass (owner decision 3, 15 Dec 2026): products hidden for their main picture were tried again with
-- Taager's own sources only: every gallery photo through the picture studio and frames of Taager's product video. Each
-- result was judged at full size by a helper and again by the session (docs/DESIGN-SYSTEM.md, "Main picture"); the
-- workflow "Studio pictures upload" re-made each one, matched the approved outline and put it in product-media.
-- Oman: 1 of 29 hidden products comes back (foot massager); 38 others still fail (listed in SESSION-16.md).
insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
('studio-2dce6df8-4d1c-428d-9383-d8d1cc371eb5.jpg', 'e9471947-62f6-48e7-85b0-0fd7346fba5a.webp', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [9, 191, 553, 396], "product_px": 545, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 686, 'c33c68db49053b73c807bb3ea07e62cb277f8fd58c365755c00f1c27f396c0fe', 'c431fb1e8cf6ab668bc3102f861fb0e51b76471bfa8b26d181d55d06a731881c', 'session-16', 'whole black massager with its retail box beside it, 545 px, clean outline, floor removed; adapter left out')
on conflict (id) do nothing;
do $$
declare r record; restored integer := 0; absent integer := 0;
begin
  for r in select * from (values
('om', '565b17d4-c988-4078-b582-25b1f9b5cb7f'::uuid, 'studio-2dce6df8-4d1c-428d-9383-d8d1cc371eb5.jpg', 'جهاز مساج للقدمين أسود بجانب علبته على خلفية بيضاء', array['bb6c0bcb-7bee-4222-b89d-461b6dd78707.webp', 'e9471947-62f6-48e7-85b0-0fd7346fba5a.webp', 'e8909690-448b-41fc-b248-b30665b67381.webp', '85a73cfd-7baf-418d-970c-e2f255aaa565.webp']::text[], 'wellness', false)
    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if not exists (select 1 from public.brain_listings b where b.store_code = r.store and b.listing_id = r.listing) then absent := absent + 1; continue; end if;
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-16') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: % products shown again, % listings not in this database', restored, absent;
end $$;

select public.brain_daily_rerun('om');
