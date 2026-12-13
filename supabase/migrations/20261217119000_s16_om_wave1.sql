-- Session 16 (13 Dec 2026), Oman wave 1 (build 3d104149): 15 products published.
-- * Ten pass with their supplier photo, looked at by the session at full size with their gallery and section.
--   Gallery fixes: the solar street light loses an almost blank close-up; the camping chair keeps only the photo of the
--   colour it shows first (the other photos show a green chair).
-- * The beard pen's supplier photo is clean but the brush touches the bottom edge: hidden, then given a studio picture.
-- * Four picks without a passing photo were published hidden by publish_for_studio and get their studio picture
--   (wrench, Kemei shaver, DENX wet and dry vacuum, flashlight with lanyard and cable).
-- Then the Oman nightly loop by hand.
do $$
declare r record; n integer; passed integer := 0;
begin
  update public.brain_listings b
     set media = (select jsonb_agg(m order by ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord)
                   where m->>'id' not in ('e3840691-4e40-4ecb-8b17-fe32782316b0.webp', '3e20cc9d-5f09-43b3-832f-50734efa3891.webp', 'dae69a31-07ff-4929-95a6-a493b5760efa.webp')),
         updated_at = now()
   where b.store_code = 'om' and b.listing_id in ('55d35d0f-7e81-408c-86f2-d0d2f05c920c', 'e91cdc7b-1c1c-4fcd-8bae-64253b83bbb6');
  for r in select * from (values
      ('9b78e243-3dcb-4ff8-b5ce-a07ac727fcb8', 'ded99878-c21b-441e-863c-ba848c79934c.jpg', 'home'),
      ('07b1b469-ea4b-4eea-beb6-a68ed65764ec', 'f9043974-204f-45a8-a640-9df4b8d3ed41.png', 'kitchen'),
      ('d1ea7358-2abe-42d3-a552-f7c94b11a489', 'e64c9e07-8736-44e7-86a5-0712dfbeb9fe.jpg', 'car'),
      ('b43161e8-3693-483d-b22e-8f42638e51dc', 'e1989275-0803-4048-a5d6-be072c2ce26b.jpg', 'home'),
      ('b5978be5-7bb5-457b-99a3-20ee5a10482c', '66694ad9-f108-4974-a5b9-2351da16f752.webp', 'car'),
      ('14aacc3c-dc5a-479d-8b00-f0af7ce1c7eb', '747e395c-4c05-406e-8d1b-aef1e575a46e.jpg', 'home'),
      ('0ddf257b-ed78-45e7-9477-ba02534ca6ea', '62479f68-03f4-4f37-8567-6ac7a1121561.webp', 'cleaning'),
      ('43ed5c7a-01ce-4b9d-b87b-36c5e8d7ece5', '1256e19c-4f90-45e1-b2f9-99e86d4583c9.webp', 'kitchen'),
      ('e91cdc7b-1c1c-4fcd-8bae-64253b83bbb6', '3e390a3a-fee1-438d-b49c-34044ddc3ac5.webp', 'home'),
      ('55d35d0f-7e81-408c-86f2-d0d2f05c920c', '9aba988e-f1d3-45d5-9f01-51d2093def30.webp', 'home')
    ) as t(listing, first_id, section)
  loop
    update public.brain_listings b
       set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', r.first_id, 'section_ok', r.section,
             'gallery_ok', (select jsonb_agg(m->>'id' order by ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord))),
           updated_at = now()
     where b.store_code = 'om' and b.listing_id = r.listing::uuid and b.media->0->>'id' = r.first_id and b.category = r.section;
    get diagnostics n = row_count; passed := passed + n;
  end loop;
  raise notice 's16 om wave 1: % approved (expected 10)', passed;
  update public.brain_listings b
     set paused = jsonb_build_object('by', 'brain', 'kind', 'main_picture', 'at', now(),
           'reason', 'Session 16: the supplier photo is clean but the brush touches the bottom edge; studio picture follows.',
           'seen', coalesce((select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m), '[]'::jsonb)),
         updated_at = now()
   where b.store_code = 'om' and b.listing_id = '04590c3c-da36-480a-8aa5-70d0044437ba' and b.paused is null;
end $$;
-- The studio pictures (products hidden for their main picture come back with a studio picture (scripts/picture-studio.py:
-- the supplier's own photo cut out locally and centred on white). Each was judged at full size beside its original by a
-- helper and again by the session against docs/DESIGN-SYSTEM.md ("Main picture"); the workflow "Studio pictures upload"
-- re-made each one from the supplier photo, matched it to the approved outline and put it in the bucket product-media.
insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by, note) values
  ('studio-d774e6d4-5c2f-484f-80bf-f6c76674321d.jpg', 'b31361fd-8fc7-4092-92e6-ebc84da225de.jpg', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [100, 110, 573, 502], "product_px": 474, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 598, '5137993e7eae51823a2096170b2f62982b9ca8430d4dca59cef7658d00bacf98', '6b7eaea192fa6f3e8cdc393fb38fd00dd67f0c4bac459fac320f298720f738e7', 'session-16', 'poster photo 1, 474 px; text and circle insets dropped; whole wrench, both socket heads intact, clean outline'),
  ('studio-72467d0b-c357-4195-b57b-2324039c9052.jpg', '25ab19a2-eaad-4de6-81c7-2beeea10e19b.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [210, 80, 389, 519], "product_px": 440, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 555, 'a575c0923a2e8cbf795ef705419044a51b129e2dd1ab731f4f3b03fa953ea2ac', '101337a6235a46729ba8a4dd8102bcf92babc464b926e3bb46e538c0e786b6df', 'session-16', 'only photo, 440 px; poster text, podium and order badge dropped; shaver on its stand whole, outline clean'),
  ('studio-48e3e7bf-8086-4ba5-9335-30e98cd90def.jpg', '666513d0-a987-422e-b4df-952d1b238473.png', 'main', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "main", "fill": 0.8, "background": "#ffffff", "box_in_source": [149, 145, 503, 549], "product_px": 405, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 511, '101ad3f748b5c192c9a00ff0e85c7ce1cfcbc6ab6e6f7bc52fe4b05967162b7b', '6501bea064d82c5083f3a2e18036a7a0b10b5c3c8dcdd5b3c62112b35a5c7c0e', 'session-16', '405 px, whole vacuum with hose, nozzle and all wheels; poster text and floor dropped; clean outline'),
  ('studio-5347a492-a4de-47ce-9302-7cf65a2db1be.jpg', '4bc7c9c5-9d64-44fb-912f-ea940da62cbd.jpg', 'all', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "all", "fill": 0.8, "background": "#ffffff", "box_in_source": [150, 59, 532, 574], "product_px": 516, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 650, 'cc6f123d2bec4137b2a0459906305fe8c1cea71751133f310b6cb865bba72b44', '68dac043a90b0ff0e686c023ec719213461f51998e841c23d15c9f053496a613', 'session-16', '516 px, flashlight with its lanyard and cable (box contents); ''Products include'' text box dropped; clean'),
  ('studio-04377d1e-f61a-4756-b830-ee304e17cd55.jpg', '9c933b49-d5c6-4b80-b73e-df4f741aa796.jpg', 'all', '{"tool": "rembg 2.0.92, onnxruntime 1.29.0 (CPU, 2 threads)", "model": "isnet-general-use", "model_sha256": "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a", "variant": "all", "fill": 0.8, "background": "#ffffff", "box_in_source": [138, 26, 453, 590], "product_px": 565, "remade_by_workflow": "outline mean diff 0.00", "script": "scripts/picture-studio.py"}'::jsonb, 711, 'b3065c4661174e76637ba2f4ae17646303d011c6fcc64cf04739644e4361ea41', '1145c6b862e120a0863939e5fad7eb6d84240c10b521cad8eb9492d5aeae88c4', 'session-16', 'session: supplier photo clean but the brush touches the bottom edge; studio gives it air. Gallery drops a repeated photo and a before/after photo of another pen.')
on conflict (id) do nothing;
do $$
declare r record; restored integer := 0; absent integer := 0;
begin
  for r in select * from (values
  ('om', '14565bb1-8248-49a3-af64-53cc419c79d4'::uuid, 'studio-d774e6d4-5c2f-484f-80bf-f6c76674321d.jpg', 'مفتاح براغي وصواميل متعدد الرؤوس بمقبض أسود وأحمر على خلفية بيضاء', array['b31361fd-8fc7-4092-92e6-ebc84da225de.jpg', '61b28af0-11b7-470c-94f9-4914956c9834.jpg', 'faf08f9a-768d-4e91-8884-d421c51400ab.jpg', 'ea883eb9-887b-4f5c-99da-5b4195e4daec.jpg', 'f22009e1-e3af-4c57-964c-bc2609dc82d1.jpg', '41ec461d-4871-49de-a6ec-2bba7a89f577.jpg', 'af0f963f-7c5a-4363-bbd3-16b875d09745.jpg', '8dc39d80-8b04-46de-9736-f017454a15e9.jpg', '9355a7c7-824c-40b5-a80e-355947b21ead.jpg']::text[], 'tools', false),
  ('om', '7ac34ff8-ce06-45b3-80a4-cd0da1d6b9ca'::uuid, 'studio-72467d0b-c357-4195-b57b-2324039c9052.jpg', 'ماكينة حلاقة لاسلكية سوداء بلمسة صفراء على قاعدة الشحن على خلفية بيضاء', array['25ab19a2-eaad-4de6-81c7-2beeea10e19b.png']::text[], 'grooming', false),
  ('om', 'f451a20c-5365-4c0a-85d6-6b419394ed5f'::uuid, 'studio-48e3e7bf-8086-4ba5-9335-30e98cd90def.jpg', 'مكنسة كهربائية حمراء وسوداء للتنظيف الجاف والرطب مع خرطوم وفرشاة أرضيات على خلفية بيضاء', array['666513d0-a987-422e-b4df-952d1b238473.png', '2f2929b8-b258-4fa0-b2da-e20c517cd56f.png']::text[], 'appliances', false),
  ('om', '0dea4ee7-6d29-49bf-951c-76a2ac6500e2'::uuid, 'studio-5347a492-a4de-47ce-9302-7cf65a2db1be.jpg', 'كشاف LED أسود قابل للشحن بإضاءة جانبية مع حبل تعليق وكابل شحن على خلفية بيضاء', array['5020344b-5cb2-4197-b336-336a03256fe4.png', '4bc7c9c5-9d64-44fb-912f-ea940da62cbd.jpg']::text[], 'home', false),
  ('om', '04590c3c-da36-480a-8aa5-70d0044437ba'::uuid, 'studio-04377d1e-f61a-4756-b830-ee304e17cd55.jpg', 'قلم تحديد اللحية والحواجب الأسود مع فرشاة التمشيط على خلفية بيضاء', array['9c933b49-d5c6-4b80-b73e-df4f741aa796.jpg', '6eadbaaa-4e55-44a1-addc-2f1191631e0f.jpg', 'a71d5492-1fbc-455e-b1ff-8a1ed3b77357.jpg', '5cc3ef65-01cf-47af-aae8-b4a6fd1a295c.jpg']::text[], 'grooming', false)
    ) as t(store, listing, picture, alt, gallery, section, bundle_counted)
  loop
    if not exists (select 1 from public.brain_listings b where b.store_code = r.store and b.listing_id = r.listing) then absent := absent + 1; continue; end if;
    if public.studio_restore(r.store, r.listing, r.picture, r.alt, r.gallery, r.section, r.bundle_counted, 'session-16') then restored := restored + 1; end if;
  end loop;
  raise notice 'studio: % products shown again, % listings not in this database', restored, absent;
end $$;

select public.brain_daily_rerun('om');
