-- Session 20 (23 Dec 2026): pictures of the products sold as single pieces only, each photo looked at. A product still missing from its
-- order site is hidden again by the rerun, as usual.
-- pins eg
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (1346, 'overlay', false, '[{"id": "00db9264-ffea-45e0-949f-d0380021bd50.jpg", "alt": "كشاف أسود يضيء واجهة مبنى أمام سور حديقة"}]'::jsonb),
    (9934, 'clean', false, '[{"id": "6acc2527-c206-4a8e-8530-216bbd89449f.png", "alt": "دش حنفية معدني لامع بوجه أسود على خلفية بيضاء"}, {"id": "c487be24-2863-4ba7-ac58-ccff6e072c95.png", "alt": "يدان تمسكان دش الحنفية أمام حوض المطبخ"}]'::jsonb),
    (11385, 'clean', false, '[{"id": "b85a2112-be8e-4d0a-afe5-d48dadad533a.png", "alt": "طابعة ملصقات بيضاء ووردية بوجه قطة مرسوم"}]'::jsonb),
    (12093, 'clean', false, '[{"id": "b5bf7003-1197-45bc-8c98-0d1e73ad4852.png", "alt": "مسّاحة ببخاخة مسنودة إلى جدار خشبي فاتح"}]'::jsonb),
    (13438, 'clean', true, '[{"id": "4817ad5c-8490-4865-8911-ece2b261c632.png", "alt": "سجادة كبيرة وأخرى صغيرة بإطار رمادي على خلفية بيضاء"}]'::jsonb),
    (14006, 'overlay', true, '[{"id": "0358e0a0-67a0-468c-b6c2-95668b81bd40.png", "alt": "طقم لقم ثقب ذهبية في علبة خضراء مزرقة مفتوحة على طاولة."}]'::jsonb),
    (18541, 'overlay', false, '[{"id": "b0c4c576-1b02-4248-9b49-d5487a6fdc75.png", "alt": "سجادة صلاة ملفوفة جزئيًا بنقشة مسجد ذهبية."}]'::jsonb),
    (18748, 'overlay', false, '[{"id": "af2c4c6b-feac-4f7d-9930-6d6239deecb7.jpg", "alt": "مقشرة زرقاء بوعاء شفاف بجانبها عنب وطماطم."}]'::jsonb),
    (19488, 'clean', false, '[{"id": "53a284bf-08f1-4428-bf05-1d1174a51c30.png", "alt": "وسادة زرقاء منحنية عليها نقاط بارزة على خلفية فاتحة."}]'::jsonb),
    (19692, 'clean', false, '[{"id": "7a5d36da-fb03-4549-8216-ff7430594de4.jpg", "alt": "خلاط أبيض فيه فاكهة خضراء بجانب كوبي عصير."}, {"id": "712509fe-c5e1-4e86-aedc-4858603363b8.jpg", "alt": "خلاط أبيض على لوح خشبي بجانب كوب عصير أخضر."}]'::jsonb),
    (20159, 'clean', false, '[{"id": "937af9e3-e8b0-4e72-b53f-8717795d0428.jpg", "alt": "فواحة سفينة مضاءة يتصاعد الرذاذ من مدخنتيها."}, {"id": "b3f7c86d-99ce-4d82-8bf6-608bbd2e56ed.jpg", "alt": "فواحة سفينة مضاءة على طاولة بجانب السرير."}, {"id": "ad5f9f83-7f86-400c-be48-1628ea55731c.jpg", "alt": "غطاء السفينة الأحمر بجانب خزان الماء الأبيض."}]'::jsonb),
    (21121, 'clean', false, '[{"id": "3ff147ef-7d39-4ed4-892f-28d91d7310e8.jpg", "alt": "شبكة سوداء مطوية وبجانبها لفة شريط لاصق أسود."}]'::jsonb),
    (10756, 'clean', false, '[{"id": "b0507835-8d46-453a-bdc8-5ea895eaef84.jpg", "alt": "لعبة فقاعات زهرية بمقبض علوي على خلفية بيضاء"}]'::jsonb)
  ) as t(pid, kind, counted, pics) loop
    update public.brain_listings b
       set media = r.pics,
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.pics->0->>'id',
                         'gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(r.pics) m), 'section_ok', b.category,
                         'main_picture_s20', jsonb_build_object('kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.counted then jsonb_build_object('bundle_picture_ok', r.pics->0->>'id') else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'eg' and b.taager_product_id = r.pid;
    get diagnostics n = row_count;
    if n <> 1 then raise notice 's20 eg: product % matched % listings', r.pid, n; end if;
    done := done + n;
  end loop;
  raise notice 's20 eg: % listings', done;
end $$;

-- pins sa
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (12877, 'clean', false, '[{"id": "62dbcb9e-37aa-41e4-a4fd-fab8b14545af.jpg", "alt": "دفاية كوارتز بيضاء بمقبض علوي وقاعدة"}]'::jsonb),
    (14203, 'overlay', false, '[{"id": "063e3bb2-fc20-4056-9e25-ae3f57450221.png", "alt": "طفل مبتسم يركب سيارة دريفت حمراء في فناء منزل"}]'::jsonb),
    (15919, 'overlay', false, '[{"id": "76e45b7b-c345-40d1-818e-4c5e126d6194.png", "alt": "باور بنك DENX أسود بحزام وأربعة كابلات مدمجة"}]'::jsonb),
    (17839, 'overlay', true, '[{"id": "e9954ee2-1510-45a4-a8ef-ca7929942b5a.jpg", "alt": "وجه شاشة السيلفي وظهرها مع العلبة وجهاز التحكم والملحقات"}]'::jsonb),
    (21933, 'clean', false, '[{"id": "df89016c-da2b-4f8d-8b6f-a499ea7c1307.png", "alt": "بساط خبز سيليكون بيج بحواف حمراء ومثبتات معدنية"}]'::jsonb),
    (21982, 'clean', false, '[{"id": "f672103b-9205-468e-a469-f9866957572b.png", "alt": "مجفف ملابس أبيض بغطاء قماشي بيج ودليل استخدام"}]'::jsonb)
  ) as t(pid, kind, counted, pics) loop
    update public.brain_listings b
       set media = r.pics,
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.pics->0->>'id',
                         'gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(r.pics) m), 'section_ok', b.category,
                         'main_picture_s20', jsonb_build_object('kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.counted then jsonb_build_object('bundle_picture_ok', r.pics->0->>'id') else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'sa' and b.taager_product_id = r.pid;
    get diagnostics n = row_count;
    if n <> 1 then raise notice 's20 sa: product % matched % listings', r.pid, n; end if;
    done := done + n;
  end loop;
  raise notice 's20 sa: % listings', done;
end $$;

-- pins om
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (20922, 'clean', false, '[{"id": "2d131c4e-77b0-46e2-9490-a5eb51bdb0ce.jpg", "alt": "جهاز تشغيل سيارة أسود من HONTON مع مشابك حمراء"}]'::jsonb),
    (21481, 'clean', true, '[{"id": "96fa30f6-a0c6-495d-a25a-15fc1dfc126d.webp", "alt": "فرشاة شعر حمراء مع رأس ثانٍ وسلك بقابس"}, {"id": "87a55a94-05ef-4b40-afaf-8c7cef797edb.webp", "alt": "جهاز أحمر ورأسا فرشاة منفصلان وسلك أسود"}]'::jsonb),
    (22231, 'clean', false, '[{"id": "c095d056-8c05-4029-8980-3188c21ff095.jpg", "alt": "ماكينة فطور حمراء بفرن وصاج علوي وإبريق قهوة"}]'::jsonb)
  ) as t(pid, kind, counted, pics) loop
    update public.brain_listings b
       set media = r.pics,
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.pics->0->>'id',
                         'gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(r.pics) m), 'section_ok', b.category,
                         'main_picture_s20', jsonb_build_object('kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.counted then jsonb_build_object('bundle_picture_ok', r.pics->0->>'id') else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'om' and b.taager_product_id = r.pid;
    get diagnostics n = row_count;
    if n <> 1 then raise notice 's20 om: product % matched % listings', r.pid, n; end if;
    done := done + n;
  end loop;
  raise notice 's20 om: % listings', done;
end $$;

-- pins ae
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (22337, 'clean', true, '[{"id": "3b94a1d6-2898-4816-99b5-a859bc867a1e.jpg", "alt": "فرشاة شعر وردية مع مشبكين ودليل على حجر"}, {"id": "4f6a1c7a-675a-4388-b9d3-ee3268e7cb93.jpg", "alt": "فرشاة شعر وردية ومشبكان ودليل على مكعب حجري"}]'::jsonb)
  ) as t(pid, kind, counted, pics) loop
    update public.brain_listings b
       set media = r.pics,
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.pics->0->>'id',
                         'gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(r.pics) m), 'section_ok', b.category,
                         'main_picture_s20', jsonb_build_object('kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.counted then jsonb_build_object('bundle_picture_ok', r.pics->0->>'id') else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'ae' and b.taager_product_id = r.pid;
    get diagnostics n = row_count;
    if n <> 1 then raise notice 's20 ae: product % matched % listings', r.pid, n; end if;
    done := done + n;
  end loop;
  raise notice 's20 ae: % listings', done;
end $$;

-- Pairs the duplicate check names, compared picture by picture: different products (another mould, print or size of set).
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select p.s, least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 23 Dec 2026 (session 20): different products', now()
  from (values ('eg',21476,20055), ('eg',17726,20066), ('eg',9991,8110), ('eg',9070,9991), ('eg',9070,8110), ('eg',16276,16685),
               ('eg',12935,22182), ('eg',17840,16685), ('eg',20159,15962), ('sa',21982,18904), ('sa',15919,17988)) as p(s, x, y)
  join public.brain_listings a on a.store_code = p.s and a.taager_product_id = p.x
  join public.brain_listings b on b.store_code = p.s and b.taager_product_id = p.y
on conflict do nothing;

select public.brain_daily_rerun_all(now() + interval '2 minutes');
