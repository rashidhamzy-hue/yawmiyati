-- Session 16, pictures pass (owner decision 3, 15 Dec 2026), UAE: 1 of 28 hidden products comes back (the beard filler
-- pen with its brush), its studio picture made from Taager's own photo, judged at full size by a helper and the session,
-- re-made and uploaded by the workflow "Studio pictures upload" (manifest studio/ae-p1.json). No other UAE product,
-- hidden or left out, has a passing picture in Taager's photos or video frames (listed in SESSION-16.md).
--
-- Iraq, RAF 3-in-1 vacuum: the nightly integrity step counts "600" (watts) and "2" (cleaning positions) as figures
-- Taager's data does not give. The session read 600W printed on the box in Taager's own photo, and Taager's text says
-- two positions in words: both recorded as read (extras.figures_ok).
update public.brain_listings set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('figures_ok', jsonb_build_array(600, 2)), updated_at = now()
 where store_code = 'iq' and listing_id = 'c3d33c41-c7df-475e-a538-4468d528bd22';
insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
  ('studio-5bbe60d5-2dcd-42c4-8784-8222dff01725.jpg', 'a00f4d83-5d65-4b6b-b8a7-0ebbd7396715.jpg', 'all', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "all", "fill": 0.8, "background": "#ffffff", "box_in_source": [138, 26, 453, 590], "product_px": 565, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 711, 'b3065c4661174e76637ba2f4ae17646303d011c6fcc64cf04739644e4361ea41', '1145c6b862e120a0863939e5fad7eb6d84240c10b521cad8eb9492d5aeae88c4', 'session-16', 'pen and brush both whole, black, 565 px, clean outline; dropped photo 4 (double-ended pen, another model) and the repeat of photo 1')
on conflict (id) do nothing;
do $$
declare r record; restored integer := 0; absent integer := 0;
begin
  for r in select * from (values
  ('ae', 'fc6a139b-fb51-4328-bea6-82769a98dcc0'::uuid, 'studio-5bbe60d5-2dcd-42c4-8784-8222dff01725.jpg', 'قلم تحديد اللحية الأسود بأربعة رؤوس مع فرشاة سوداء على خلفية بيضاء', array['83fb0871-1d4b-4247-adec-5155617dffb3.jpg', '80245d85-e5a4-4281-8536-9c213def6ca4.jpg', '1de7ce47-2bd9-472e-9bfc-2d5ce08443d9.jpg']::text[], 'grooming', false)
    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if not exists (select 1 from public.brain_listings b where b.store_code = r.store and b.listing_id = r.listing) then absent := absent + 1; continue; end if;
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-16') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: % products shown again, % listings not in this database', restored, absent;
end $$;
select public.brain_daily_rerun('ae');
