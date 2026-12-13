-- Session 16 (13 Dec 2026), UAE wave 2 (build 1cdb69b8): 5 products published.
-- * Three pass with their supplier photo, looked at by the session at full size with their gallery and section:
--   steam cleaner (machine with all its parts on white), money-box safe (colour arrives at random, the page says so),
--   hip-thrust belt.
-- * The mini smart vacuum (9582, white "SWEEPIN ROBOT") is the same moulded robot as the black one restored from the
--   studio in wave 1 (13957): one card per product, so the later, priced-up one is retired.
-- * The SADOER charcoal mask, published hidden for the studio, gets its studio picture.
-- Then the UAE nightly loop by hand.
do $$
declare r record; n integer; passed integer := 0;
begin
  for r in select * from (values
      ('c1b3c98d-0a64-4275-a834-a7892049f2c8', 'ecfe9185-78cc-4eaa-8bd2-f638a9f869b9.jpg', 'appliances'),
      ('39f7c5d1-01c4-45bd-87f1-bcbf1b09ebf1', 'cb6ab949-cbe2-4a54-a4d1-40f8c7971509.jpg', 'kids'),
      ('89c82ad8-ed3c-4954-a70e-128aa0a72a4d', '4ff9b3db-b176-4fa1-8715-ba2c93e25ce0.webp', 'wellness')
    ) as t(listing, first_id, section)
  loop
    update public.brain_listings b
       set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', r.first_id, 'section_ok', r.section,
             'gallery_ok', (select jsonb_agg(m->>'id' order by ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord))),
           updated_at = now()
     where b.store_code = 'ae' and b.listing_id = r.listing::uuid and b.media->0->>'id' = r.first_id and b.category = r.section;
    get diagnostics n = row_count; passed := passed + n;
  end loop;
  raise notice 's16 ae wave 2: % approved (expected 3)', passed;
  if exists (select 1 from public.brain_listings where store_code = 'ae' and listing_id = 'a4b47116-374a-40a6-8d35-1ad141cec9c6') then
    perform public.brain_retire_listing('ae', array['a4b47116-374a-40a6-8d35-1ad141cec9c6'::uuid],
      'Session 16: duplicate of the black SWEEPIN ROBOT vacuum already on the store (same moulded product, another colour).');
  end if;
end $$;
-- The studio picture (products hidden for their main picture come back with a studio picture (scripts/picture-studio.py:
-- the supplier's own photo cut out locally and centred on white). Each was judged at full size beside its original by a
-- helper and again by the session against docs/DESIGN-SYSTEM.md ("Main picture"); the workflow "Studio pictures upload"
-- re-made each one from the supplier photo, matched it to the approved outline and put it in the bucket product-media.
insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
  ('studio-f2fb8330-349d-4531-9efe-d7ee33cf9716.jpg', '50cc779e-0a88-4a30-abb6-a39386d643b1.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [279, 47, 517, 548], "product_px": 502, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 632, '9652aac5d76452a872001dcb939fac25ffa7135cb561ec70fdbcb596bf96323a', '8f38e0b09012f3b7ac93d4ac4ea439552c0ac268ce4cdcf73a673d8acd2aa128', 'session-16', 'single black SADOER tube, 502 px, clean edges; repeat photo adc9b1da dropped from the gallery')
on conflict (id) do nothing;
do $$
declare r record; restored integer := 0; absent integer := 0;
begin
  for r in select * from (values
  ('ae', '69a7848d-7413-4489-91f1-aeeae4d07f7b'::uuid, 'studio-f2fb8330-349d-4531-9efe-d7ee33cf9716.jpg', 'أنبوب قناع الوجه الأسود بالفحم والبامبو على خلفية بيضاء', array['50cc779e-0a88-4a30-abb6-a39386d643b1.jpg', '594f513a-ced5-4527-ad67-b3e68301e520.jpg', '33ef4a1e-778c-4227-b299-ac9b01cc8da3.jpeg', '0aca66ca-4a80-4326-a243-8d8a90d21fd8.png']::text[], 'beauty', false)
    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if not exists (select 1 from public.brain_listings b where b.store_code = r.store and b.listing_id = r.listing) then absent := absent + 1; continue; end if;
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-16') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: % products shown again, % listings not in this database', restored, absent;
end $$;
select public.brain_daily_rerun('ae');
