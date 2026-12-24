-- Session 21 (24 Dec 2026): Duet parts 3 and 4, Egypt.
-- 1. The photos chosen for the 16 new products, looked at one by one. A set's main photo shows every piece in it.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('eg', 13634, 'overlay', false, '[{"id": "bf655258-ab33-475a-90ba-222b73f4762b.png", "alt": "يد تقطع البطاطس بقطاعة حمراء فوق درج"}]'::jsonb),
    ('eg', 16976, 'clean', false, '[{"id": "3c91bee4-3c24-4fce-af92-69a28e4de15d.jpg", "alt": "مكحلة خشبية طويلة مزخرفة على خلفية بيضاء"}, {"id": "1de754d4-c07d-4482-acc5-d438cc2bd439.jpg", "alt": "الجزء العلوي من مكحلة خشبية"}]'::jsonb),
    ('eg', 17297, 'clean', false, '[{"id": "a7c5b243-53b5-4fc5-a15e-55a39af5f200.jpg", "alt": "عبوة طمي نيلي شفافة عليها ملصق بني"}]'::jsonb),
    ('eg', 18486, 'clean', false, '[{"id": "3b6076ab-1b75-47b1-be66-96527822eb70.png", "alt": "كنبة سوداء على مقعدها وجانبيها مفارش فاتحة"}, {"id": "3a6cd4f3-21ef-4584-9a3f-f21b9f9a91bc.png", "alt": "كنبة جلدية سوداء عليها مفرش فاتح في غرفة"}]'::jsonb),
    ('eg', 18499, 'overlay', true, '[{"id": "1dfb7a90-1474-4975-8f02-df77642e9385.png", "alt": "ماكينة لف ورق العنب ومكبس معجنات برتقالي"}, {"id": "c9c82063-a102-495a-8f4c-d50e83427958.jpg", "alt": "ماكينة لف ورق العنب أمام علبتها"}]'::jsonb),
    ('eg', 18956, 'clean', false, '[{"id": "0840c4ce-408b-4592-9279-d8ab15d817e0.jpg", "alt": "عبوة رغوة تنظيف صفراء على خلفية بيضاء"}, {"id": "369b55c1-ee54-43a9-b9ad-abc187d41068.jpg", "alt": "عبوة رغوة صفراء مائلة على خلفية زرقاء"}]'::jsonb),
    ('eg', 19530, 'overlay', true, '[{"id": "be92d415-439f-48e9-80d6-fb5a3fde0bee.jpg", "alt": "سجادتان رماديتان وثلاثة بخاخات شفافة"}, {"id": "5e5412ad-bd88-49b2-a23a-2fd07f8ec090.jpg", "alt": "سجادتان رماديتان على أرض مطبخ"}]'::jsonb),
    ('eg', 19582, 'overlay', true, '[{"id": "4ff756dc-99b6-4808-a2ec-68ae04a6c7e4.jpg", "alt": "علبة شمع صفراء وبخاخ أسود مع عنوان"}]'::jsonb),
    ('eg', 20821, 'clean', false, '[{"id": "1125d442-c496-45a6-a971-fe5c68105abf.jpg", "alt": "بخاخ أزرق وأبيض على خلفية زرقاء"}, {"id": "dc63fd01-90c9-4c08-a9e1-f564dc04c472.jpg", "alt": "بخاخ أزرق وأبيض مائل"}]'::jsonb),
    ('eg', 21528, 'overlay', true, '[{"id": "f7e1871b-da58-4678-a2a2-1aa05001f6a1.jpg", "alt": "كرة حمراء ومنظم شبكي وإسفنجة حمراء"}, {"id": "018f021f-59ae-4dad-affe-7eef2e717f36.jpg", "alt": "غطاء أحمر على زر تشغيل في سيارة"}]'::jsonb),
    ('eg', 23099, 'overlay', false, '[{"id": "55b1bf4a-9485-4cdd-9268-cdae6cb0a8c6.jpg", "alt": "قالب ثلج أزرق بين قطع ثلج وليمون"}, {"id": "4c654d79-2b9a-44a0-8067-9d2eba8c9429.png", "alt": "لقطة قريبة لتجاويف قالب أزرق"}]'::jsonb),
    ('eg', 23105, 'clean', false, '[{"id": "2d92baf5-42b3-4f77-88c2-c1f0c42dce6e.png", "alt": "عبوة إسفنجة الشيف على خلفية بيضاء"}]'::jsonb),
    ('eg', 3046, 'clean', false, '[{"id": "8e5db5f2-e08f-425e-ae09-58b3395b9294.jpg", "alt": "روبوت بنفسجي على خلفية بيضاء"}, {"id": "4bdb5931-b727-4b1d-9bcc-607ba61f85c5.jpg", "alt": "روبوت بنفسجي من الجانب"}]'::jsonb),
    ('eg', 9691, 'clean', false, '[{"id": "2acd8a89-45c8-4980-949e-80d7e5e4f535.jpg", "alt": "جمل مضيء عليه راكب بجانب علبته"}, {"id": "5dec5b33-378e-4ff9-8fdf-de0bfdaf88d1.jpg", "alt": "جمل عليه راكب بملابس بيضاء"}]'::jsonb),
    ('eg', 19623, 'clean', false, '[{"id": "cac9cc2e-8e5c-4900-9707-637bb29d6e45.jpg", "alt": "أداة حشو شفافة وأنبوبان على خلفية سوداء"}]'::jsonb),
    ('eg', 18485, 'clean', true, '[{"id": "95f33691-1b96-4329-beb5-b92ce8822776.jpg", "alt": "مفرش على طاولة خشبية ووسادتان متناسقتان على أريكة سوداء"}, {"id": "91bd1b96-560a-4fff-8e0d-7dedb3cd1af1.jpg", "alt": "مفرش طولي أسود وذهبي بأطراف بيج على طاولة خشبية"}, {"id": "477ca972-c6fd-4e65-9ab8-eef8f1f30752.jpg", "alt": "وسادتان بغطاءين أسود وذهبي وأطراف بيج"}, {"id": "2a35d51d-eab8-4ce6-89f2-31b07e5d842d.jpg", "alt": "لقطة قريبة لنقوش فوانيس وأهلّة ذهبية على قماش أسود"}]'::jsonb)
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

-- 2. Pairs that read alike, compared picture by picture: different products.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'eg', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 24 Dec 2026 (session 21): different products', now()
  from (values (18485,18483), (18486,18483), (20821,8069), (18499,18401), (13634,12434), (19530,22272)) as p(x, y)
  join public.brain_listings a on a.store_code = 'eg' and a.taager_product_id = p.x
  join public.brain_listings b on b.store_code = 'eg' and b.taager_product_id = p.y
on conflict do nothing;
