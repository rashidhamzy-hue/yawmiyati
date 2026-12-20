-- Session 18 (20 Dec 2026), Oman steps 3 and 4: build 4a04e0a1 (products left out for their picture that pass under
-- fill-week rule 2, and products from the categories opened by rule 3: car accessories, power tools, dash cams).
-- 20 picks were published (`control/om-s18-3-publish*.json`); each now shows the photo judged at full size in session 18
-- first. Five judged photos were not in the listing's media (the build drops photos it marks as sales graphics), so they
-- are added from Taager's own photos with an Arabic description. 21291 (DENX 600 W floodlight) was not published: the
-- same moulding as 21145 (500 W) already on the store.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('f570a7b5-9500-4626-a188-f4bca3dc273f', 'e39352e4-f2bc-48b2-8d51-061880844381.jpg', 'overlay', null),  -- 15722 mini fridge
    ('66c9d5a3-4b41-4f56-b4a6-a378b966b2b7', 'b1c22a6a-7511-45df-886d-428fb08ee36b.jpg', 'overlay', 'مسند يد للسيارة مع حامل أكواب وعلبة مناديل داخل السيارة'),  -- 16573
    ('d8447364-5683-4fd0-824e-1366b70a9324', 'f324b980-2a14-4345-9615-5d1557bdfc6f.jpg', 'clean', null),    -- 16956 folding ladder
    ('032e051a-e139-4f20-b17b-2b59c34cc4ce', '58e0bcab-0377-41a6-931b-f078c688602e.jpg', 'overlay', null),  -- 17010 vertical grill
    ('807a5fb7-5dc7-409e-8cc7-30b814327d57', '018e4456-ef2f-4aa7-a616-36c8ef7d4737.png', 'overlay', null),  -- 17482 juicer
    ('8a22b880-411a-4287-8a78-641f148e7341', '23105112-6102-450a-81e3-6e57145ee1eb.jpg', 'clean', null),    -- 18823 crepe maker
    ('f9726732-7af1-49af-9f5b-a32d165fd7f4', 'dba9c5aa-590c-4ff7-9f4f-6433df89e409.jpg', 'overlay', null),  -- 18827 mandoline
    ('96b174a9-0209-44bf-a175-3b8f850e36ba', 'e8c69c5c-6e51-44e8-bb4a-1c502d25e708.jpg', 'overlay', 'جهاز التنظيف بالبخار مع الأنبوب وفوهات الفرش على أرضية'),  -- 19016
    ('1d6c69a4-e7e2-4c05-bbe3-d98d643b20cb', '576afeeb-fb98-4fa6-bbc5-b7e1cb7ee1f1.jpg', 'overlay', null),  -- 19492 travel steam iron
    ('b8ddb59c-1930-4b02-8f1f-dc2a0d6b57dd', '9f071eed-3e6a-41fc-8001-68f72c365b41.jpg', 'overlay', null),  -- 19825 handheld steamer
    ('66a9eee1-beb3-4c66-bd0e-e731cc097a32', '98a5bc0a-baae-484c-bce7-ae944c7d2523.jpg', 'overlay', null),  -- 20399 AC deflector
    ('41ee2411-fac2-4575-8828-9f0803cefeaa', '877b14af-77c6-4307-9500-ba723d1b169d.jpg', 'overlay', null),  -- 21108 drying rack
    ('cfd02956-05db-4ef4-b0f9-e782786a7519', '8060e593-a704-4961-8856-55ea4181966b.webp', 'clean', null),   -- 21250 portable washer
    ('2c4252f7-88fa-41dc-8d31-0b6f20f1b3e0', '04432484-9e6a-4f3d-84c1-3b4d8e3a0939.webp', 'overlay', 'عبوة شامبو صبغة الشعر Bubble Mousse مع الرغوة'),  -- 21765
    ('72ba4ab7-928f-4019-92d6-c37c201a4e8c', 'b15f63c8-38f0-4eb0-ace6-0f65006a935c.png', 'overlay', 'جهاز تشغيل السيارة مع الملاقط ومكنسة السيارة اليدوية وملحقاتها'),  -- 22566
    ('5dcd4f91-1418-4a6a-91d2-8100f2d9276e', '7310a62d-2f45-4798-9b3c-f589c14bdbf3.PNG', 'clean', 'ماكينة تلميع السيارة مع اللباد وسلك ولاعة السيارة'),  -- 11665
    ('33ed76b6-a843-4ee2-b7a6-e51180f925ef', 'b35da773-81a3-49a0-936c-f5df970cb8c9.jpg', 'overlay', null),  -- 15718 wash gun
    ('2af57409-b40d-4b5d-96c4-4279eead1474', 'ab0bce33-416d-4fba-a5d4-8f6b4e0bef42.jpg', 'clean', null),    -- 15984 mirror dash cam
    ('47f1ec88-2c38-4e22-b9ca-27ab3f0059f0', '0139bafc-d45f-444f-a8a3-4fb1ae023067.jpg', 'clean', null),    -- 18824 mini chainsaw
    ('6dc03940-b2e0-4c9e-a703-4fb406471aba', 'd26c751c-34d2-4ea0-93f2-324b77049784.webp', 'clean', null)    -- 21106 air blower
  ) as t(listing, lead, kind, alt) loop
    update public.brain_listings b
       set media = jsonb_build_array(coalesce(
                     (select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1),
                     jsonb_build_object('id', r.lead, 'alt', r.alt))),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'owner fill-week rules 2 and 3, 20 Dec 2026',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'om' and b.listing_id = r.listing::uuid
       and (r.alt is not null or exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead));
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 om steps 3-4: listing % not updated', r.listing; end if;
    done := done + n;
  end loop;
  raise notice 's18 om steps 3-4 pictures: % listings', done;
end $$;

select public.brain_daily_rerun('om');
