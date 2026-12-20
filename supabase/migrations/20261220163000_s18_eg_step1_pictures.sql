-- Session 18 (20 Dec 2026), Egypt step 1: the held session-17 pages published today.
--   * Five pages of build 7a95ca3a lead with the studio picture session 17 made from Taager's own photo (10667, 20552,
--     21353, 21805, 22117; manifest studio/eg-s17-1, uploaded and re-made by the workflow); each looked at full size.
--   * Ten pages of build 5685d643 lead with the Taager photo approved for them (session 17, or under the owner's
--     fill-week rule 2 of 20 Dec 2026 where an overlay photo leads: 2815, 9570, 15961). 9570's approved photo has an
--     upper-case .JPG name the store cannot serve, so its other Taager photo (the boxed 38-piece set) leads.
--   * Not published: 21783 (medicinal callus remover), 13787 (photos show cushions not included), 547 (its photo file
--     names hold spaces and the page has no picture), and 26 pages priced more than 40% over Taager's minimum, which
--     wait for Duet (fill-week rule 1).
--   * Then the Egypt nightly loop is rerun.
insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
  ('studio-1b83da19-26ec-4e9d-8980-fca7127205d4.jpg', 'e3e7992f-03f6-4bf4-b4ca-b25060be4908.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [61, 189, 521, 484], "product_px": 461, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 581, '6ae72f802e58365fd33652ce7aa47c204e9af060fb901b3ae049deb875c00702', 'fa564b9461c0f0833a4acaa05fa86c5854b0394e60545cb372471d700784cf1b', 'session-17', 'pink thermal cap with its controller, clean outline, checked at full size'),
  ('studio-f6fd0a83-4c31-45bb-8856-9cd17cda1a87.jpg', 'eb7c6242-640d-4ed0-a76c-857766fc57b2.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [40, 100, 515, 554], "product_px": 476, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 600, 'ebd3989b1a0327a9ab52b2d7d70036bfd1382d606120029b821b6d5f00ff8593', '3e7517b3bfcb55c157842ab2e7eaa6bcc9c434fa361935db684ac1adc833ec8c', 'session-17', 'folding stove and torch, both pieces shown, clean outline, checked at full size'),
  ('studio-3c5de0d0-8bdf-4542-8957-196cf79c1af5.jpg', '698fb1bb-5070-437c-88b2-387f75c296d8.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [63, 37, 565, 565], "product_px": 529, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 666, 'f01ec49bdac5799720726176a4eb2f9eabbd2156d9696a7f683a5d9a1603be7d', 'b2baec012b78805a9994a5de082ac24b64bbb5e2b24b9858bce76e412ec909d1', 'session-17', 'open black sandwich grill alone, power badge dropped, clean outline, checked at full size'),
  ('studio-da746be5-7b83-44b6-af18-202515198ecd.jpg', 'dc9b316f-ce24-4b31-bea5-f6512eedf3d6.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [10, 152, 584, 507], "product_px": 575, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 724, '02b1a76c8d6158c01649ffa650e45ded81b0c55526b788007e12516f0d8fdc4d', 'c91fda8d3148fbc5b3980a05caa40af706435d26d9f9450e3cfcac63164c3efd', 'session-17', 'tool case, work light and bit set, heading and button dropped, clean outline, checked at full size'),
  ('studio-90920637-0e67-421a-a411-6e87fbaeb173.jpg', 'f2841fed-002f-4288-be3f-ae19720ad97c.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [80, 140, 525, 529], "product_px": 446, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 562, '63f57d331801d59e4836b4f0a656b4eda5fe6c618326fae65fead55033c04bae', '4f1bf175cf04aea68cb34517f55ae6a6ff447607e5f242ea35e8a2308fa3dd97', 'session-17', 'portable baby bed alone, clean outline, checked at full size')
on conflict (id) do nothing;

do $$
declare r record; restored integer := 0; absent integer := 0;
begin
  for r in select * from (values
    ('eg', 'e3b59495-4352-4974-a561-c9646fc06430'::uuid, 'studio-1b83da19-26ec-4e9d-8980-fca7127205d4.jpg', 'بروكاب حراري وردي للشعر مع كابل ومنظم حرارة على خلفية بيضاء', array[]::text[], 'beauty', false),
    ('eg', '305bfca5-a8e2-4d3f-88e0-bfb190001f4e'::uuid, 'studio-f6fd0a83-4c31-45bb-8856-9cd17cda1a87.jpg', 'موقد غاز قابل للطي ومسدس لهب معدني على خلفية بيضاء', array[]::text[], 'home', true),
    ('eg', '13912053-35ee-4cd2-8a4e-d104140e2269'::uuid, 'studio-3c5de0d0-8bdf-4542-8957-196cf79c1af5.jpg', 'جريل كهربائي أسود مفتوح بسطحين مضلعين على خلفية بيضاء', array[]::text[], 'kitchen', false),
    ('eg', '2d3ecd02-2de2-463f-9b6f-6c884ef281ee'::uuid, 'studio-da746be5-7b83-44b6-af18-202515198ecd.jpg', 'حقيبة عدة مع كشاف وطقم لقم وسنون مفك على خلفية بيضاء', array[]::text[], 'tools', false),
    ('eg', 'f602269b-21a6-43dd-abbe-d5a00f0f9622'::uuid, 'studio-90920637-0e67-421a-a411-6e87fbaeb173.jpg', 'سرير أطفال محمول بنقشة حيوانات على خلفية بيضاء', array[]::text[], 'kids', false)
    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if not exists (select 1 from public.brain_listings b where b.store_code = r.store and b.listing_id = r.listing) then absent := absent + 1; continue; end if;
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-18') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: % products shown again, % listings not in this database', restored, absent;
end $$;

do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (2815, '4065730e-93f5-4a3d-83aa-65f2bee0b215.jpg', 'overlay'),
    (4944, '20a2f02b-ee23-449c-bd51-cb4d77b229b8.jpg', 'clean'),
    (9570, '53ecc171-164e-4ac9-be87-bf45f3f85cec.jpg', 'overlay'),
    (10666, 'e3c042d5-89e3-424d-8256-3684f7ec7122.png', 'clean'),
    (12535, '53336f95-a172-4d08-92c4-6062ac4848ff.jpg', 'clean'),
    (13812, '408a350d-5502-4ef9-83eb-e8564ebab4fa.jpg', 'clean'),
    (15961, '0ff7704b-bcbe-40f2-919f-9d7e22952f85.jpg', 'overlay'),
    (16130, 'c51be306-6e3f-4fc5-85c6-3d229cce03ff.jpg', 'clean'),
    (19139, 'd1f5ffdd-07e1-47db-88e2-841825c2b19e.jpg', 'clean'),
    (21160, '548e201a-1c0a-47ad-a592-a9b961823674.jpg', 'clean')
  ) as t(pid, lead, kind) loop
    update public.brain_listings b
       set media = jsonb_build_array((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'owner fill-week rule 2, 20 Dec 2026',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'eg'
       and b.sku = (select t.sku from public.taager_catalog t where t.market = 'eg' and t.product_id = r.pid limit 1)
       and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead);
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 eg step 1: product % not updated', r.pid; end if;
    done := done + n;
  end loop;
  raise notice 's18 eg step 1: % listings', done;
end $$;

select public.brain_daily_rerun('eg');
