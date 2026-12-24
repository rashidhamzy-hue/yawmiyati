-- Session 21 (24 Dec 2026): publishing Egypt 7017 re-saved the other products of its build and dropped the approved photos of two (hidden when
-- they came back from the order site) and the set-photo marks of others. The photos approved in 20261224100000 go back.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('eg', 7239, 'overlay', true, '[{"id": "06ab635a-1062-4142-839f-602b241d6c90.png", "alt": "جهاز غلق الأكياس وآلة اللف جنبًا إلى جنب"}, {"id": "33a8f7be-19bc-4b65-8ad8-4ad36f436e2c.png", "alt": "جهاز غلق أكياس أسود مع لحم في كيس"}]'::jsonb),
    ('eg', 18857, 'overlay', true, '[{"id": "12218525-d0cf-4122-9b84-de2112d29fce.jpg", "alt": "مسدس الغسيل وملحقاته بجانب المكنسة المحمولة"}, {"id": "b22eac50-132c-43a7-ba82-d34fa138bfc0.png", "alt": "مسدس غسيل أسود مع حقيبته وملحقاته"}, {"id": "ac5ce097-d2e4-403a-a3cf-3bb732c37f9d.jpg", "alt": "مكنسة يدوية فضية على خلفية بيضاء"}]'::jsonb),
    ('eg', 12942, 'clean', true, '[{"id": "2d7ee023-ffbc-466b-b9d3-a7da6d3ce97c.png", "alt": "أربع شموع عاجية طويلة على شمعدانات سوداء"}]'::jsonb),
    ('eg', 9904, 'overlay', true, '[{"id": "6475c8da-dad8-4564-a243-579841ee3df8.png", "alt": "دعامتا ركبة زرقاوان وأخرى ملفوفة حول الركبة"}]'::jsonb),
    ('eg', 5272, 'clean', true, '[{"id": "cacfbaef-e782-460e-a6be-34f14de2000b.jpg", "alt": "قطعتا غطاء مقود سوداوان على خلفية داكنة"}, {"id": "b9e37961-0525-4bc5-9c7e-6c3b894aeb8a.jpg", "alt": "مقود سيارة عليه غطاء أسود بمظهر الكاربون"}, {"id": "bd25422d-2c3c-4243-9ee2-9081f142524a.jpg", "alt": "مقود أسود مغطى الجانبين داخل سيارة"}, {"id": "179af0e6-7a86-4c16-8ce1-02333ae445b1.jpg", "alt": "يد تركّب قطعة الغطاء على جانب المقود"}]'::jsonb),
    ('eg', 5184, 'clean', true, '[{"id": "16938a62-51f3-446e-b773-b7e716d685f9.jpg", "alt": "قطعتان بيضاوان طويلتان بمظهر الكاربون على سطح رمادي"}]'::jsonb),
    ('eg', 7702, 'clean', false, '[{"id": "c90543f3-01a1-4566-90a2-d095181afab4.jpg", "alt": "أكياس شفافة مرصوصة وكيس فيه فواكه مجففة"}, {"id": "740fce81-14ac-4b43-9cf2-81eacefbcc89.jpg", "alt": "كيس شفاف مغلق فيه طماطم صغيرة"}, {"id": "374489cc-6030-4d2e-acac-acebc4867037.jpg", "alt": "صورة مقربة لنسيج كيس شفاف"}]'::jsonb)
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

-- 2. Pairs that read alike, compared picture by picture: different lamps.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'eg', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 24 Dec 2026 (session 21): different products', now()
  from (values (1748,8110), (7330,547)) as p(x, y)
  join public.brain_listings a on a.store_code = 'eg' and a.taager_product_id = p.x
  join public.brain_listings b on b.store_code = 'eg' and b.taager_product_id = p.y
on conflict do nothing;
