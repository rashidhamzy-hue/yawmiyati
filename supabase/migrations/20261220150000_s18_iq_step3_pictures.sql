-- Session 18 (20 Dec 2026), Iraq step 3: build cefc0325 published 70 of the 85 rule-2 picture passes (pages reused from
-- session 17 or written this session). Each leads with the Taager photo judged under fill-week rule 2 (owner, 20 Dec 2026)
-- and comes back on sale. Left out: 9145 (Taager profit 0), 13608 and 15685 (refused: contents unclear or contradictory),
-- 10790 (same folding fan as an Iraq listing), 20523 (priced 1.41x the minimum: Duet first), 10315 (a camera: cameras
-- stay out, as for 15503). Sixteen judged photos were not in the page's gallery: they are added with an Arabic alt.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (8988, 'd4e2408f-86f2-4974-90b5-aa64228ed112.png', 'clean', null),
    (9019, 'a1998d2c-4336-4719-b3c6-2dcf4a065220.jpg', 'overlay', 'كرسي تدليك كهربائي على مقعد مع جهاز التحكم'),
    (9139, 'c23d29d2-d821-4f3a-9303-f26f12c8313f.png', 'overlay', null),
    (9176, 'cc0b173f-fb12-4079-b48e-ebb4298c1c39.jpg', 'clean', null),
    (9343, '45a6737b-e6b5-4de7-8ed3-27c13aa358a6.jpg', 'overlay', null),
    (10134, '442e2362-4995-44e9-82f8-8a08699e4678.jpg', 'clean', null),
    (10210, '48f255fd-0731-4922-893f-222498682dfb.jpeg', 'overlay', null),
    (10233, 'cf493350-a0f6-4ff3-aa6f-a7b11c64f581.png', 'overlay', null),
    (10429, '5b0142c2-7f73-4d3e-b284-f2892992a023.jpg', 'overlay', null),
    (10430, 'ea5d51ad-fc3f-402c-96aa-57483f1922ae.jpg', 'clean', null),
    (10625, '294e04f0-1ee1-4fa3-a100-396736cb0812.png', 'overlay', 'كرسي هوائي قابل للنفخ بملمس مخملي'),
    (10696, '70262001-a186-44ce-8892-d34209ace8f9.png', 'overlay', null),
    (10807, 'e49e069e-833f-4d70-82c4-8f981202e845.png', 'clean', null),
    (10842, '1a46d8a5-6444-402a-bfcc-f77e1d3226e9.jpg', 'overlay', null),
    (10843, 'f6354d30-4eac-44dc-90c4-674de2a7faf3.png', 'overlay', 'عبوة معجون تلميع الأواني'),
    (10935, '6b37c907-cb03-437b-befe-45326fbf74b1.png', 'overlay', 'خرطوم رذاذ لتلطيف الجو بفتحاته'),
    (10966, 'ebea093e-5904-41a4-b06f-c220f66aa05c.png', 'clean', null),
    (11629, '1a54032b-03c5-48f4-96d2-bb6d82e346aa.jpg', 'overlay', 'رف زاوية للحمام بأربعة رفوف'),
    (11963, 'c0212a05-0631-4115-b4be-84f81d6272fb.png', 'overlay', 'كماشة متعددة الاستخدامات مع رؤوسها القابلة للتبديل'),
    (11990, '7ec95b55-4b24-4380-b3e7-87d1b81608fc.png', 'overlay', null),
    (12069, 'e4bce22e-0607-4b96-8c72-cf54bb970b6e.jpg', 'clean', null),
    (12451, '5ce9a329-8c90-4b9e-925f-aa9f46ebb278.png', 'overlay', null),
    (12455, '0034722f-3e82-4c0c-b734-c453fc7103ee.jpg', 'overlay', null),
    (12586, 'f8c22e80-8c6e-4247-8db8-516918dcfa80.jpg', 'clean', null),
    (12645, '0d1e3c6f-4145-44fc-8a24-afd9bee888e5.png', 'overlay', 'كشاف يدوي من الألومنيوم مع باور بانك مدمج'),
    (12660, '836af692-a553-49fa-a54a-11985253bd80.png', 'overlay', null),
    (12876, '510a07a9-9ae0-46a2-83cb-a4311fac9829.jpg', 'overlay', null),
    (13036, '6b8d78a6-ff47-48a5-924b-50c567e2615c.jpg', 'clean', null),
    (13129, '0ba306fe-9401-465a-a662-13cfe008fffa.jpg', 'clean', null),
    (13356, 'b58a618d-0f6d-4cd6-9972-1ad1c892024d.png', 'overlay', null),
    (13402, '69250c0b-4d34-45e4-be87-3b5381044932.jpg', 'overlay', null),
    (13448, 'dcd266db-a380-4a04-b741-dcb46aee6e1d.jpg', 'overlay', null),
    (13517, '6629cfc9-7e58-433f-9a3a-836895271d0f.jpg', 'clean', null),
    (13979, 'b434a9b9-5731-4a9b-8d31-f13f28904671.png', 'overlay', null),
    (14039, 'ac0c2580-f039-45af-9a8b-1f8e1b915d64.jpg', 'overlay', null),
    (14365, 'c976539d-c3ca-40f7-8b4d-a6596b47c260.jpg', 'clean', null),
    (14543, '85042cb3-a8dc-422d-b2de-6b372f718999.jpg', 'overlay', 'بيانو أطفال إلكتروني مع ميكروفون'),
    (14925, '74ac4a82-df80-4223-998e-88658df00839.jpg', 'overlay', null),
    (14926, 'a813ea0a-a536-402d-a0b8-a1028b236c2a.jpg', 'clean', null),
    (15337, '8903430c-247f-42af-8856-b5986b176fb0.png', 'clean', null),
    (15499, '56e5ca6f-01fa-4634-b195-5f75334070b8.jpg', 'clean', null),
    (15501, '425f9747-8bcd-4f73-a59f-bd992fec3e28.png', 'clean', null),
    (15544, '00237546-3238-4b5b-b2c9-af5026120fc9.jpg', 'overlay', null),
    (16345, 'f44dcc3c-d632-4080-90f3-64b9ce570c35.jpg', 'clean', null),
    (16733, 'b529d4d9-c730-4611-aa0a-9dd60b59e170.png', 'overlay', 'كرسي استراحة هزاز باللون البرتقالي'),
    (16933, '3d78ad0a-44d3-409e-b49e-4ee98402edbe.jpg', 'overlay', null),
    (17476, '3705a013-6bed-4e4d-b793-da98d9e05759.png', 'overlay', null),
    (17911, 'abf5d174-73bd-468b-a729-a002186263a0.jpg', 'clean', null),
    (18342, 'da7edc82-f56e-4461-9f61-f63a58757ea5.png', 'overlay', null),
    (18351, 'cf007e3a-b0ce-4432-af5a-937fd2e03aac.jpg', 'overlay', 'كشاف LED قابل للنفخ والطي'),
    (18865, 'd0e2693e-0492-49f5-a66a-31c0d00520de.jpg', 'overlay', 'طقم أغطية أرائك جاكار رمادي فاتح على الأرائك'),
    (19010, 'c1c2e686-2a3d-42e3-a466-ba56a4917b05.jpg', 'clean', null),
    (19424, '204967aa-3818-49cd-b63f-fda19e7564a8.jpg', 'clean', null),
    (19712, 'b05195b2-21b3-4d32-a4a1-81f93618116e.png', 'clean', null),
    (20170, 'b1a47241-e680-451a-b8d5-60ac6a738fef.webp', 'clean', null),
    (20283, 'b177abe7-8963-4ebe-80dc-13cbebaeeab5.jpg', 'overlay', 'مروحة صغيرة محمولة بدون شفرات'),
    (20444, '13f25db2-fe70-46bc-8861-c5e9c7d266f0.png', 'overlay', null),
    (20701, '2a97bdb3-dd36-4e0b-90f0-588ce4c04ea2.png', 'overlay', null),
    (20745, 'cfeaed7b-1bb8-4f73-99b0-7b001cbc1895.png', 'overlay', 'ثلاجة سيارة محمولة بسعة 12 لترًا'),
    (20788, 'e3f4ee6a-6c68-44a4-9493-4d50ca93c73a.jpg', 'overlay', null),
    (20832, '10432921-a616-4f6f-a978-69f81657ff20.png', 'overlay', 'فرشاة تمليس الشعر الكهربائية'),
    (20947, 'c20cc650-dca5-4e0e-95f9-ce46c9ea605d.webp', 'clean', null),
    (20948, '30ed3304-0041-4f3c-81d7-0876819b2206.webp', 'overlay', null),
    (21304, '3076659e-5d1f-434d-8b04-4b628356aaef.png', 'clean', null),
    (21441, '2839185c-e2c2-4c1c-89d4-cb87a74247c8.png', 'overlay', null),
    (21583, '98ef219a-ae79-4a69-bbd3-0d0caee5d976.jpg', 'overlay', null),
    (22051, 'ded5d2b8-3a0f-4f93-8462-c93cba2bfddf.png', 'overlay', 'ليفة الحمام الأفريقية الطويلة'),
    (22096, 'e0de1628-519e-4f64-8f07-f53b10c818e1.jpg', 'clean', null),
    (22379, '45ef5089-2c58-4855-b4ff-8964dd5eda47.png', 'overlay', 'كشاف طاقة شمسية خارجي مع لوحه الشمسي وجهاز التحكم')
  ) as t(pid, lead, kind, alt) loop
    update public.brain_listings b
       set media = jsonb_build_array(coalesce(
                     (select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1),
                     jsonb_build_object('id', r.lead, 'alt', r.alt))),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'owner fill-week rule 2, 20 Dec 2026',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'iq'
       and b.sku = (select t.sku from public.taager_catalog t where t.market = 'iq' and t.product_id = r.pid limit 1)
       and (r.alt is not null or exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead));
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 iq step 3: product % not updated', r.pid; end if;
    done := done + n;
  end loop;
  raise notice 's18 iq step 3: % listings', done;
end $$;

select public.brain_daily_rerun('iq');
