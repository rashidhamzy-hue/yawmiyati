-- Session 21 (24 Dec 2026): pictures of the products published today, each photo looked at (Taager's own photos, all 600 px).
-- 1. The juice dispenser comes in several colours and Taager does not say which one arrives: the page says so.
do $$
declare v_l uuid; c jsonb; r jsonb;
begin
  select b.listing_id, a.content into v_l, c
    from public.brain_listings b
    join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id)
   where b.store_code = 'eg' and b.taager_product_id = 4372;
  if v_l is not null and position('قد يختلف لون' in c->>'description') = 0 then
    r := public.brain_revise_page_core('eg', v_l, jsonb_set(c, '{description}', to_jsonb((c->>'description') || ' قد يختلف لون الغطاء والحنفية عن الصورة.')));
    raise notice 's21 4372: %', r;
  end if;
end $$;

-- 2. Pictures. A product still missing from its order site is hidden by the nightly check, as usual.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('eg', 3720, 'clean', false, '[{"id": "07416472-ed7a-4905-807d-f28180d4d2ad.jpg", "alt": "حامل أسود عليه ملابس وأحذية بجانب جدار"}, {"id": "6d864fda-e35d-44cc-9d90-cce1c21984fa.jpg", "alt": "حامل أسود للملابس والأحذية بجانب باب أبيض"}]'::jsonb),
    ('eg', 1200, 'clean', false, '[{"id": "a6d6a2cf-5e47-47c3-a6a1-58f687051f66.png", "alt": "يد تضغط زر جهاز أسود يغلق كيسًا فيه سمك"}, {"id": "98a6a092-c560-4fb8-a13b-653c7ad176c7.png", "alt": "جهاز غلق أكياس أسود بغطاء مفتوح"}]'::jsonb),
    ('eg', 1748, 'clean', false, '[{"id": "b879682a-1548-4423-ba2f-fd9e66e48636.jpeg", "alt": "كشاف شمسي بلوحه العلوي ومصابيحه على خلفية بيضاء"}, {"id": "6601bc94-fac9-4617-8581-df33952847d0.jpeg", "alt": "كشاف شمسي أسود من الأمام بمصابيحه وحساسه"}, {"id": "8de443f3-9daf-4890-a5f9-c067f53d7bde.jpeg", "alt": "يد تحمل الكشاف الشمسي الأسود"}]'::jsonb),
    ('eg', 4279, 'clean', false, '[{"id": "8558189e-224c-4326-8229-96abaa1a1bd9.jpg", "alt": "كشاف أبيض بأطراف برتقالية وضوء أمامي مضاء"}, {"id": "e01e4f56-20e3-4fa7-820d-4e28f95c3054.jpg", "alt": "لقطة قريبة لمنافذ الكشاف وحلقة التعليق"}]'::jsonb),
    ('eg', 4372, 'clean', false, '[{"id": "078919cc-a1ad-4e09-b377-4ae56c5b4f23.png", "alt": "موزع مشروبات شفاف بغطاء وحنفية برتقاليين على مكعب أبيض"}]'::jsonb),
    ('eg', 4811, 'clean', false, '[{"id": "f344c3c7-7234-44e8-989b-0f7b4692f3cb.jpg", "alt": "الجهاز الأبيض بإضاءة بنفسجية على خلفية بيضاء"}, {"id": "61bb3d1a-b888-44f3-90be-e31d69f1f59f.jpg", "alt": "جهاز أبيض بإضاءة بنفسجية على خلفية زرقاء"}, {"id": "23e6f52f-0f9f-4489-85c4-f71b14920274.jpg", "alt": "الجهاز الأبيض مطفأ مع كابله على خلفية زرقاء"}]'::jsonb),
    ('eg', 5028, 'overlay', true, '[{"id": "18af89e6-7782-433d-a45e-a72b95c1fac0.png", "alt": "آلتان للف ورق العنب بجانب لفائف جاهزة على طاولة"}, {"id": "4b072bb4-6cd7-412c-a2e2-9221f1e72f93.jpg", "alt": "آلة لف عليها ورقة عنب وحشوة"}]'::jsonb),
    ('eg', 20583, 'clean', false, '[{"id": "5fabf641-ef80-4cff-b896-0c1e3ae6e126.png", "alt": "مكبر صوت أسود بمقبض علوي وإضاءة ملونة"}, {"id": "95fb1fd2-e046-443d-b52a-a5604585b1ae.png", "alt": "لقطة قريبة لمنافذ مكبر الصوت وأزراره"}]'::jsonb),
    ('sa', 23293, 'clean', false, '[{"id": "e648b709-ee17-4567-9e7c-9d934e943c50.jpg", "alt": "خيمة تخييم رمادية بحواف سوداء منصوبة على العشب قرب بحيرة"}]'::jsonb),
    ('sa', 23278, 'overlay', false, '[{"id": "4d88656a-2ef2-47e1-b842-72ff5acb0c8c.jpg", "alt": "مصباح أسود مضيء مثبت بمشبك على عمود في حديقة"}, {"id": "d96b189b-df8e-482e-bbf7-3d2b27f9a937.jpg", "alt": "مصباح أسود بمشبك على طاولة خشبية"}]'::jsonb),
    ('ae', 23292, 'overlay', true, '[{"id": "f89355dc-3b37-42d3-b4f1-d1d91e15df04.png", "alt": "عبوة صبغة وشامبو أخضر وكيس صبغة بجانب علبها"}, {"id": "685ed733-c931-4260-9214-14564f697bf7.jpg", "alt": "علبة صبغة خضراء وبجانبها عشرة أكياس"}, {"id": "9773e2d5-ae34-4e21-a170-6a5946e9284f.jpg", "alt": "علبة صبغة خضراء وبجانبها كيس على خلفية بيضاء"}]'::jsonb),
    ('om', 18830, 'clean', false, '[{"id": "c875a747-3419-4503-aac8-a2f151c505f3.jpg", "alt": "مكنسة سوداء بعجلات وخرطوم ورأس أرضيات"}, {"id": "69d0ca42-588c-4bde-9071-243150b98cff.jpg", "alt": "خزان المكنسة السوداء من الأمام على خلفية بيضاء"}]'::jsonb)
  ) as t(store, pid, kind, counted, pics) loop
    update public.brain_listings b
       set media = r.pics,
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.pics->0->>'id',
                         'gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(r.pics) m), 'section_ok', b.category,
                         'main_picture_s21', jsonb_build_object('kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.counted then jsonb_build_object('bundle_picture_ok', r.pics->0->>'id') else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = r.store and b.taager_product_id = r.pid;
    get diagnostics n = row_count;
    if n <> 1 then raise notice 's21 %: product % matched % listings', r.store, r.pid, n; end if;
    done := done + n;
  end loop;
  raise notice 's21: % listings', done;
end $$;

-- 3. The paint sprayer's three approved photos, in the order the page shows them now.
update public.brain_listings b
   set extras = b.extras || jsonb_build_object('gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m))
 where b.store_code = 'eg' and b.taager_product_id = 15211
   and (select jsonb_agg(m->>'id' order by m->>'id') from jsonb_array_elements(b.media) m)
     = (select jsonb_agg(g order by g) from jsonb_array_elements_text(b.extras->'gallery_ok') g);

-- 4. Pairs the duplicate check names, compared picture by picture: different products.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select p.s, least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 24 Dec 2026 (session 21): different products', now()
  from (values ('eg',1748,9070), ('sa',23293,18717), ('sa',23278,15313), ('om',18830,16183), ('om',18830,21469)) as p(s, x, y)
  join public.brain_listings a on a.store_code = p.s and a.taager_product_id = p.x
  join public.brain_listings b on b.store_code = p.s and b.taager_product_id = p.y
on conflict do nothing;
