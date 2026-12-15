-- Session 16 (15 Dec 2026), Saudi wave s16-2 closed.
--   * The two solar camping lamps (22246, 22492) were compared at publish and are different products
--     (one with magnet and Type-C charging, the other a folding hook lamp with a USB phone-charging port).
--   * Noon's identical items for the car dashboard fan (14806) and the triangle mop (13200), from Duet's verdicts
--     (docs/handoff/market-check-sa-candidates-2026-12-15.md), saved as exact evidence with 28 SAR delivery so the
--     nightly re-price brings both within 15% of the market (both still earn the floor at the lower price).
--   * One studio picture made from Taager's own photo (kids' inflatable punching bag, 23058), looked at full size.
--   * Then the Saudi nightly loop is rerun.
insert into public.store_duplicate_reviews(store_code, listing_a, listing_b, verdict, reason)
values ('sa', '017a2429-cf6a-41e9-9c58-1bb016df9d5c', '98373598-a009-4ffd-9418-f66694604b10', 'different',
        'session 16: different solar camping lamps (magnet and Type-C vs folding hook with USB phone charging), compared on Taager photos')
on conflict do nothing;

insert into public.market_price_evidence(store_code, sku, url, retailer, title, price_minor, delivery_minor, match, confidence, credible, cited, source, seen_at)
values
  ('sa', 'SA050101LM0099', 'https://www.noon.com/saudi-en/three-head-car-cooling-fan-12v-360-degree-rotating-two-adjustable-speeds-51-inch-cord-length-portable-cooling-fan-for-suvs-rvs-cars-boats-and-golf-courses/Z93F69A8829145778D7DAZ/p/?o=ea0f0f656a604aca', 'Noon', 'three head car dashboard fan 12v', 9600, 2800, 'exact', 0.8, true, true, 'owner', now()),
  ('sa', 'SA030201II0099', 'https://www.noon.com/saudi-en/360-rotating-triangular-mop-set-with-long-handle-hands-free-wet-dry-dual-use-floor-wall-ceiling-corner-cleaner-for-living-room-includes-2-replacement-pads/Z847409DA1BE400414F77Z/p/?o=ae845ab0b770173c', 'Noon', '360 rotating triangle mop self wringing', 8010, 2800, 'exact', 0.8, true, true, 'owner', now());

insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
  ('studio-9d42971a-f0f5-4ac3-99aa-d20888c24a57.jpg', 'fa5b9ec3-e5f9-4e94-90b0-1de446413dbb.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [74, 27, 273, 581], "product_px": 555, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 699, '4dbe8a801a1158284886f711b02766aa22ccbf08f3ca17424f31fac0b5713d91', '84594374edcb08d20810ae7e480d0fe3eea308527d94a3668a0797d57843325e', 'session-16', 'whole inflated bag with base, 555 px, clean outline, caption and folded bag dropped')
on conflict (id) do nothing;
do $$
declare r record; restored integer := 0; absent integer := 0;
begin
  for r in select * from (values
  ('sa', 'd2f1cede-b43e-44e8-a9d0-67e5fbc47d1b'::uuid, 'studio-9d42971a-f0f5-4ac3-99aa-d20888c24a57.jpg', 'كيس ملاكمة أصفر قابل للنفخ للأطفال بقاعدة دائرية ورسوم كرتونية على خلفية بيضاء', array['fa5b9ec3-e5f9-4e94-90b0-1de446413dbb.jpg', 'f1fd8fa1-1393-4d08-a53e-96a10350992c.jpg', '602373c1-3e72-4cbe-af1e-9408f58e9272.jpg', '00198fe8-4245-4a3f-af32-ccf6fbabf257.jpg', '19b41715-82bb-43ea-a833-9ab27a6c9692.jpg', '97f9859b-4bba-4a4f-8566-77e7ac6cbfc7.jpg', '7b5e6e30-3785-44c1-9792-4c8a325f648b.jpg', '0b32800b-cc8d-4891-856f-40dbb81fb9da.jpg']::text[], 'kids', false)
    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if not exists (select 1 from public.brain_listings b where b.store_code = r.store and b.listing_id = r.listing) then absent := absent + 1; continue; end if;
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-16') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: % products shown again, % listings not in this database', restored, absent;
end $$;

select public.brain_daily_rerun('sa');
