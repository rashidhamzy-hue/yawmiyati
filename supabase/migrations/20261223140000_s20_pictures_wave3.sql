-- Session 20 (23 Dec 2026): pictures looked at in this session for the products published today.
-- Media are the approved photos only; hidden for the picture only until now.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (11153, 'overlay', false, '[{"id": "08c224b7-37ce-4e54-9034-1239dfd7aef6.PNG", "alt": "عبوة غسول الجسم والوجه بطين الرماد البركاني من SEFUDUN بمضخة"}]'::jsonb),
    (22763, 'clean', false, '[{"id": "05e35f88-d3fc-410d-a881-8448beb15858.jpg", "alt": "كوب زهري بغطاء وملعقة ذهبية فوق قاعدة التدفئة"}, {"id": "43292d5b-9b1f-4b15-9af7-0a679a919580.jpg", "alt": "يد تمسك كوبًا زهريًّا بغطاء وملعقة فوق قاعدة تدفئة"}, {"id": "9a35c83a-efaa-4240-b74c-e93e7f4b0e14.jpg", "alt": "علبة هدايا زهرية بمقابض ذهبية"}]'::jsonb),
    (22764, 'clean', false, '[{"id": "6bcfe9da-e107-4d76-9355-1676a34cf01c.jpg", "alt": "مصباح الغروب الأسود مضاء على طاولة بجانب علبته"}, {"id": "bbee317c-4e51-4faa-bab1-e8e701f856e0.jpg", "alt": "مصباح الغروب بجانب السرير ودائرة ضوء على الجدار"}, {"id": "ec895384-6151-46aa-b099-72152fa7de46.jpg", "alt": "علبة مصباح الغروب"}]'::jsonb),
    (22830, 'clean', false, '[{"id": "51a00c0b-cb5d-4c08-8345-6b55f7150e59.jpg", "alt": "بروجكتور النجوم مضاء وألوان المجرة على السقف"}]'::jsonb),
    (22845, 'clean', false, '[{"id": "88c76370-371a-43d5-80c7-a0be794b41af.jpg", "alt": "عبوة بلسم خضراء وسوداء بمضخة"}]'::jsonb),
    (6407, 'clean', true, '[{"id": "6b43403d-761c-46c0-a0bf-b457174a7c82.jpg", "alt": "كريم الأساس مفتوح وبجانبه الغطاء والإسفنجة"}]'::jsonb),
    (7477, 'clean', false, '[{"id": "00c600fa-7870-45df-8140-55ab05518f82.jpg", "alt": "وسادة تدفئة زهرية بحزام رمادي وشاشة صغيرة"}, {"id": "8cb7c220-67fb-4133-91c4-180d6b79125b.jpg", "alt": "وسادة التدفئة الزهرية واقفة مع حزامها"}, {"id": "eca0409b-ac02-4121-b64f-0f3e9e4781b2.jpg", "alt": "شخص يضع وسادة التدفئة حول الخصر"}]'::jsonb)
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

-- Session 20 (23 Dec 2026): pictures looked at in this session for the products published today.
-- Media are the approved photos only; hidden for the picture only until now.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (10920, 'clean', false, '[{"id": "c1228f1c-c4bf-4928-adda-405da5bbe9ab.jpg", "alt": "عبوة زرقاء بغطاء أحمر مدبّب على خلفية بيضاء"}]'::jsonb),
    (12215, 'overlay', false, '[{"id": "6b34d16f-0722-4c77-8f86-b40a492f2d8a.jpg", "alt": "عبوة منظف الأحجار أمام سطح مطبخ من الرخام"}]'::jsonb),
    (12361, 'overlay', false, '[{"id": "1bb2612b-1f9c-434e-9366-30c3a50dd4e7.jpg", "alt": "محوّل أسود بجانب هاتف أمام شاشة سيارة"}]'::jsonb),
    (15243, 'clean', false, '[{"id": "26cc6669-a9c0-4cae-99d1-2d6aacf5027f.jpg", "alt": "قلم تلميع أسنان بنفسجي بجانب علبته على خلفية بيضاء"}]'::jsonb),
    (6256, 'clean', false, '[{"id": "fc4ae12c-007c-4b4a-b00f-350285942305.jpg", "alt": "علبة هدايا خضراء فيها كوب وغطاء وملعقة وقاعدة تدفئة"}, {"id": "5f3a657e-d24c-4008-826c-930367ca8b24.jpeg", "alt": "كوب أخضر وملعقة ذهبية فوق قاعدة التدفئة وبجانبه غطاؤه"}]'::jsonb),
    (8442, 'clean', false, '[{"id": "9d14f3ba-489f-4cd3-a1cd-444e9bb9bab8.jpg", "alt": "عبوة غسول بيضاء بمضخة على خلفية بيضاء"}, {"id": "83da8482-6133-4ad8-a8e7-a38cec206417.jpg", "alt": "عبوة غسول بيضاء بمضخة وبجانبها رغوة"}, {"id": "57b9bcae-e6da-42b9-82b3-7d78e85830c7.jpg", "alt": "عبوة غسول بيضاء بجانب غصن مزهر"}]'::jsonb)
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

-- Session 20 (23 Dec 2026): pictures looked at in this session for the products published today.
-- Media are the approved photos only; hidden for the picture only until now.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (11970, 'clean', true, '[{"id": "6a68ecbb-f457-4abf-bbee-f4e0cb4a39a3.png", "alt": "طقم BioAqua من ستة منتجات أمام علبته البيضاء"}, {"id": "0fd3eaf1-34be-463c-91a4-81b3e1bfddfe.png", "alt": "منتجات BioAqua الستة مصفوفة أمام علبة الطقم"}]'::jsonb)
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

-- Session 20 (23 Dec 2026): pictures looked at in this session for the products published today.
-- Media are the approved photos only; hidden for the picture only until now.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (11559, 'clean', false, '[{"id": "aa9b005f-cd06-440a-a17f-0c27f55cc75b.jpg", "alt": "ناموسية بيضاء بحواف زرقاء مفتوحة فوق سرير في غرفة نوم"}, {"id": "8c9ea728-f1d1-4f87-a7e1-e615b7a5459f.jpg", "alt": "ناموسية بيضاء بإطار أزرق فوق سرير من زاوية جانبية"}]'::jsonb),
    (11581, 'clean', false, '[{"id": "ba1ba1bf-48ad-46e2-8dc3-72be6872c41c.jpg", "alt": "عبوة زرقاء بغطاء أحمر لمزيل خدوش السيارات"}]'::jsonb),
    (15738, 'overlay', false, '[{"id": "e5938084-8ee4-4895-9203-a3f64edb69ea.jpeg", "alt": "منفاخ أسود وبجانبه صورة للشاحن والبطارية"}]'::jsonb),
    (21290, 'clean', false, '[{"id": "060574c9-83e1-48b7-8af1-217cf4eaa03f.jpg", "alt": "قطاعة بطاطس مع شفرة إضافية ودليل وعلبتها الخضراء"}, {"id": "4c419120-025a-4fe6-82da-6ebf1a88552b.webp", "alt": "قطاعة بطاطس بذراع مرفوعة أمام علبتها"}]'::jsonb)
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

-- Session 20 (23 Dec 2026): pictures looked at in this session for the products published today.
-- Media are the approved photos only; hidden for the picture only until now.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (18176, 'clean', false, '[{"id": "1aff2c77-4e63-4047-b4d7-ecb74ecfe0e2.png", "alt": "رف أسود فوق حوض المطبخ عليه أطباق وعلب وأدوات"}]'::jsonb),
    (18569, 'clean', true, '[{"id": "ce307e7a-cf10-4839-b417-a83af1dacbc6.jpg", "alt": "جهازان أزرق ووردي مع العلبة والأحزمة وكابلي الشحن"}]'::jsonb)
  ) as t(pid, kind, counted, pics) loop
    update public.brain_listings b
       set media = r.pics,
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.pics->0->>'id',
                         'gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(r.pics) m), 'section_ok', b.category,
                         'main_picture_s20', jsonb_build_object('kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.counted then jsonb_build_object('bundle_picture_ok', r.pics->0->>'id') else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'iq' and b.taager_product_id = r.pid;
    get diagnostics n = row_count;
    if n <> 1 then raise notice 's20 iq: product % matched % listings', r.pid, n; end if;
    done := done + n;
  end loop;
  raise notice 's20 iq: % listings', done;
end $$;

-- Session 20 (23 Dec 2026): pictures looked at in this session for the products published today.
-- Media are the approved photos only; hidden for the picture only until now.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (8937, 'clean', false, '[{"id": "dc9c1b61-9943-4f65-906e-cc85e607f6d7.jpeg", "alt": "يد تمسك آلة لحام سوداء بزر أحمر"}]'::jsonb),
    (19194, 'overlay', true, '[{"id": "ed3284e7-a37c-43a2-8f4e-9925dc0cc1df.png", "alt": "جهاز تسجيل أسود للسيارة بثلاث كاميرات وبجانبه كاميرا خلفية"}]'::jsonb),
    (18243, 'clean', false, '[{"id": "db876910-e149-4b8d-9ee7-3bc17b97c42e.jpg", "alt": "شاحن لاسلكي رمادي بقرص أسود وموضعين جانبيين للشحن"}, {"id": "2243691f-7cc2-4673-8591-8dc3492227a2.jpg", "alt": "شاحن رمادي عليه هاتف وساعة وسماعات"}]'::jsonb),
    (15469, 'overlay', false, '[{"id": "fb279e74-0ab5-4c39-a51d-b0155cfdc3fb.jpg", "alt": "يد تمسك عكازًا أسود مطويًا وبجانبه ضوء كشاف"}]'::jsonb),
    (11470, 'overlay', false, '[{"id": "2c959c7d-5fa3-458c-9dd3-8a2b8b8fc77f.jpg", "alt": "مقص كهربائي أصفر وأسود يقص غصن شجرة"}]'::jsonb),
    (13910, 'clean', false, '[{"id": "737165b3-d989-4326-bf96-fb5669397b91.png", "alt": "ماكينة حلاقة برتقالية مع أمشاط سوداء وكابل USB"}]'::jsonb),
    (17618, 'overlay', false, '[{"id": "db0ea32e-2f74-484f-8786-919135233b7f.jpg", "alt": "أداة سيليكون حمراء على شكل سمكة مع صورة شفاه"}]'::jsonb)
  ) as t(pid, kind, counted, pics) loop
    update public.brain_listings b
       set media = r.pics,
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.pics->0->>'id',
                         'gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(r.pics) m), 'section_ok', b.category,
                         'main_picture_s20', jsonb_build_object('kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.counted then jsonb_build_object('bundle_picture_ok', r.pics->0->>'id') else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'iq' and b.taager_product_id = r.pid;
    get diagnostics n = row_count;
    if n <> 1 then raise notice 's20 iq: product % matched % listings', r.pid, n; end if;
    done := done + n;
  end loop;
  raise notice 's20 iq: % listings', done;
end $$;

-- Session 20 (23 Dec 2026): pictures looked at in this session for the products published today.
-- Media are the approved photos only; hidden for the picture only until now.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (1570, 'overlay', false, '[{"id": "8c3027ab-230e-4d30-be31-d22208a4d6c7.jpg", "alt": "مروحة سوداء برأسين فوق لوحة القيادة وحولها أوراق خضراء"}]'::jsonb),
    (9991, 'overlay', true, '[{"id": "dae5b61c-1f8a-41df-9f37-cdb89e59eccb.png", "alt": "كشاف مثمن أسود بجانبه العلبة وجهاز تحكم أبيض"}]'::jsonb),
    (13165, 'clean', true, '[{"id": "e0128c7d-c9bb-4480-b04a-3ee3b731cea5.jpg", "alt": "علبة حمراء بوردة تحت غطاء شفاف وبجانبها حقيبة حمراء"}]'::jsonb),
    (14135, 'overlay', false, '[{"id": "20e7daa4-fa72-40f4-a908-21503d375ac2.jpg", "alt": "لوحة ملاكمة سوداء بأربعة أهداف وإضاءة زرقاء وبرتقالية"}]'::jsonb),
    (15101, 'clean', false, '[{"id": "6274bfcd-328f-447d-a7f6-c89856e3bae4.png", "alt": "مكواة ملابس رمادية بقاعدة معدنية وقرص حرارة"}]'::jsonb),
    (16054, 'clean', true, '[{"id": "bb1b9da9-ccc9-42d0-8d3d-96052dab6cb8.jpg", "alt": "خيمة أطفال زرقاء بنجوم صفراء على أرضية خشبية"}]'::jsonb),
    (17304, 'clean', false, '[{"id": "cc81d181-7856-46e0-8de7-441b8d8ca53f.jpg", "alt": "سماعتان ورديتان فوق علبة شحن وردية مفتوحة"}, {"id": "84203aae-81dc-4f60-bfaf-6d86ab3eba29.jpg", "alt": "سماعتان ورديتان لاسلكيتان دون العلبة"}, {"id": "1b33a0d7-68f8-4252-b50b-6cff392fe01c.jpg", "alt": "علبة الشحن الوردية مغلقة مع مؤشر أخضر"}]'::jsonb),
    (17726, 'clean', false, '[{"id": "4d912607-6022-44d4-9983-d98615b2c7c4.jpg", "alt": "غطاء مرتبة رمادي مقلوب تظهر حوافه المطاطية على السرير"}]'::jsonb),
    (18483, 'clean', false, '[{"id": "4ef2c465-ce11-48bb-a4de-5e9ef08341d9.png", "alt": "كنبة عليها غطاء بيج بنقوش فوانيس ونجوم ملونة"}, {"id": "59632dc8-9184-43a3-aeec-4244f344bc6e.png", "alt": "كنبة بغطاء رمضاني ملون في غرفة جلوس"}]'::jsonb),
    (19078, 'overlay', false, '[{"id": "53ff73b4-a17d-4b9c-a087-b5d97d364376.png", "alt": "جهاز عرض أبيض أسطواني وبجانبه جهاز تحكم أسود"}]'::jsonb),
    (20066, 'overlay', false, '[{"id": "146b059c-4456-474c-962a-15e2078b7fb4.png", "alt": "سرير عليه طبقة مرتبة رمادية مبطنة ووسادتان بيضاوان"}]'::jsonb),
    (22974, 'overlay', true, '[{"id": "798358b1-90a0-44a1-bd42-aeb091502e09.png", "alt": "عبوة بودرة سوداء مفتوحة بمرآة وإسفنجة بيضاء"}]'::jsonb),
    (11608, 'overlay', false, '[{"id": "9168039d-b9c3-444e-94d3-2e59c261cab8.jpg", "alt": "مصباح أسود وأخضر بذراع منحنية مع خطوط الأبعاد"}]'::jsonb),
    (12719, 'overlay', false, '[{"id": "6046d4b7-6aec-400e-a860-c033594a2d47.png", "alt": "بيت كرات أزرق منقّط مع سلة وأسهم الأبعاد"}]'::jsonb),
    (12935, 'clean', false, '[{"id": "03ef3a8b-afeb-4ac3-aab0-3880cba05a06.jpg", "alt": "جهاز مساج رقبة رمادي بحزامين متقاطعين"}, {"id": "38141966-530e-4e35-81ad-ddf18d432af5.jpg", "alt": "جهاز مساج الرقبة مطوي وتظهر أزرار التحكم"}, {"id": "410c1fa1-76c7-4d0b-86ea-919e020ac980.jpg", "alt": "جهاز مساج الرقبة مفتوح مع حزاميه"}]'::jsonb),
    (14142, 'overlay', false, '[{"id": "339f8c55-8c6b-46ca-af38-523f341f08e9.png", "alt": "مفرمة لحم يدوية معدنية بذراع ومشبك مع نص إعلاني"}]'::jsonb),
    (14661, 'clean', false, '[{"id": "9fee5681-a894-40c1-bb28-d786306356bf.png", "alt": "خلاط يدوي أسود بذراع معدنية على خلفية بيضاء"}]'::jsonb),
    (20471, 'overlay', false, '[{"id": "99c83a3a-d94d-4732-b4ac-055f9ed4c3b1.webp", "alt": "سمكة قرش رمادية مع جهاز التحكم"}]'::jsonb),
    (20844, 'overlay', false, '[{"id": "bc2f3262-a7ef-4d1a-ab4d-de92af6a2eaf.jpg", "alt": "جهاز مساج أسود بأربعة رؤوس كروية مع نص إعلاني"}]'::jsonb),
    (20845, 'overlay', false, '[{"id": "08cc963e-0e42-40ed-b32d-833d9b09dee5.jpg", "alt": "مدلك رقبة أزرق فاتح بعجلات رمادية ومقبضين"}]'::jsonb),
    (20869, 'overlay', false, '[{"id": "94e5050e-55cc-4ae2-8886-1e49268da282.png", "alt": "إضاءة بيضاء بمرآة على ظهر هاتف وبجانبها علبتها"}]'::jsonb),
    (20961, 'overlay', true, '[{"id": "d02e3132-b8bb-456e-85dc-21e84570d50d.png", "alt": "جهاز خيط أسنان مائي أسود وبجانبه ثلاثة رؤوس"}]'::jsonb),
    (21476, 'overlay', false, '[{"id": "1b8a95e3-7d69-4cf7-b851-89821e600efd.jpg", "alt": "غطاء مرتبة بيج مبطّن على سرير مع صور للتفاصيل"}]'::jsonb),
    (7997, 'clean', false, '[{"id": "091bb4f0-12ae-4128-97bd-a7c1866f19e4.png", "alt": "مروحة سقف مضيئة فوق طاولة عليها مزهرية"}]'::jsonb),
    (8776, 'overlay', false, '[{"id": "9059e917-9028-434d-98b6-68fc45877f55.png", "alt": "كشاف حائط أسود يضيء لأعلى ولأسفل"}]'::jsonb),
    (9070, 'overlay', true, '[{"id": "5943bc62-c604-4a80-8b7c-10fb1f308912.png", "alt": "الكشاف واللوح الشمسي وجهاز التحكم"}, {"id": "529a575f-a9fa-42af-b7af-20c61c283868.jpg", "alt": "كشاف أسود بمصابيح مربعة وحامل خلفي"}]'::jsonb),
    (9685, 'overlay', false, '[{"id": "624040dc-0077-4753-b962-0f7904004b29.jpg", "alt": "شخص يمسح الأرض بالممسحة وبجانبه الجردل"}]'::jsonb),
    (11951, 'overlay', false, '[{"id": "e7f8df82-180c-4460-9237-8444b6dd03d2.png", "alt": "ماكينة وافل حمراء مفتوحة على يد"}]'::jsonb),
    (12670, 'clean', true, '[{"id": "39f00c7d-2134-4fb9-97a2-027ff6cffc29.png", "alt": "مرآتان دائريتان صغيرتان بإطار فضي"}]'::jsonb),
    (13479, 'clean', true, '[{"id": "fd99c078-6f0f-42ba-ac70-6f9996cf153d.png", "alt": "المكنسة مع الرأسين والفرشاة وسلك الشحن"}, {"id": "64371a46-79a4-4ef7-8856-7c6e9bee22c4.png", "alt": "مكنسة محمولة بيضاء بوعاء شفاف"}]'::jsonb),
    (14003, 'clean', false, '[{"id": "6c28eb3e-a090-4035-b726-1453e1ee5a19.png", "alt": "موقد غاز محمول أسود من الأمام"}, {"id": "30a74b39-1039-4b71-a778-d6da396d18d9.jpg", "alt": "موقد غاز محمول أسود من الأعلى"}]'::jsonb),
    (14009, 'overlay', false, '[{"id": "8d1e7a2f-cbe8-4fd7-888a-16f0938647f2.png", "alt": "لوحة ملاكمة وردية بأربعة أهداف مضيئة"}]'::jsonb),
    (14231, 'clean', false, '[{"id": "846625d7-d8ed-435c-88ce-8c8e80d359c8.jpg", "alt": "فرشاة شعر كهربائية سوداء بحواف ذهبية"}]'::jsonb),
    (16032, 'clean', false, '[{"id": "0972f2f4-c0a9-4d83-91a3-10cb6527cac7.png", "alt": "مفرش بيج بنقوش ملوّنة على أريكة"}, {"id": "bb1f7e1f-3aba-4f57-8781-67c1b54c5ab4.png", "alt": "طرف المفرش بنقوشه وشراشيبه الملوّنة"}, {"id": "4a1e276b-3f54-46b3-9b8e-d65e11b4b4d7.png", "alt": "المفرش مطويًا على طاولة خشبية"}]'::jsonb),
    (17495, 'clean', false, '[{"id": "86831e28-1faf-46a4-8afc-c9dfee5e0c72.jpg", "alt": "راديو كلاسيكي ذهبي وبني بمقبض أسود"}]'::jsonb),
    (17569, 'overlay', true, '[{"id": "30a48592-8eaa-4281-b0f8-7d8ce653dd50.png", "alt": "فرش أسود على المقاعد الأمامية والخلفية"}]'::jsonb),
    (18628, 'clean', false, '[{"id": "e69e4315-1ebe-40bd-b617-8dfc8f9db8e2.png", "alt": "ميكروسكوب رقمي أسود على قاعدة معدنية"}, {"id": "834ea83e-7a60-4037-8527-8a67b8aaf670.png", "alt": "الميكروسكوب من الأمام مع كابل USB"}]'::jsonb),
    (20055, 'clean', false, '[{"id": "92e26afa-fe03-47ab-99bb-a0e78d4ed97a.jpg", "alt": "غطاء مرتبة بيج مبطن على سرير خشبي"}]'::jsonb)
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

-- Session 20 (23 Dec 2026): pictures looked at in this session for the products published today.
-- Media are the approved photos only; hidden for the picture only until now.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (11049, 'clean', false, '[{"id": "f2264c32-fc57-4b88-88b1-b8706391fe20.jpeg", "alt": "كشاف يدوي بيج وأسود بمقبض علوي على خلفية بيضاء"}, {"id": "e40b207e-ac1a-406a-826c-e76d61d3980b.jpeg", "alt": "كشاف مضيء واقف داخل صندوق سيارة مظلم"}]'::jsonb),
    (11243, 'clean', false, '[{"id": "87e60e31-6c5b-47b9-a16e-fcbcfdd3bca1.jpg", "alt": "ترمس أحمر بغطاء ومقبض أسودين على خلفية بيضاء"}]'::jsonb),
    (12001, 'clean', false, '[{"id": "c1a08683-69d6-44b8-9f98-130f9dcc358f.png", "alt": "جهاز إزالة شعر أبيض بإطار أصفر على رف"}]'::jsonb),
    (13411, 'overlay', false, '[{"id": "af5fd41e-dd9b-42e3-8c6e-c46c5213c745.png", "alt": "روبوت ستائر أبيض معلّق على قضيب ستارة رمادية"}]'::jsonb),
    (14090, 'clean', false, '[{"id": "3ec4d7a5-36db-466c-beaf-62acb51b811a.jpg", "alt": "حافظ حرارة أبيض بشاشة رقمية وبداخله زجاجة رضاعة في سيارة"}]'::jsonb),
    (14141, 'overlay', false, '[{"id": "e4c432a0-6549-45db-8749-201407cd42e5.jpg", "alt": "مضخة رضاعة بيضاء وشفافة بشاشة سوداء على خلفية زرقاء"}]'::jsonb),
    (15696, 'overlay', false, '[{"id": "a7adcf19-4085-4df9-9fe1-90c635bbb93f.jpg", "alt": "طفل مستلقٍ على سجادة ألعاب بقوس ملوّن وبيانو أزرق"}]'::jsonb),
    (15962, 'clean', false, '[{"id": "1d2fcde5-d6c6-40f7-b7bc-0b057fe20110.png", "alt": "فواحة سفينة سوداء بإضاءة زرقاء يخرج منها البخار"}]'::jsonb),
    (16232, 'overlay', false, '[{"id": "0d4a8555-7096-4c44-b7e9-7eb3ec831e9b.jpg", "alt": "مسند يد أسود للسيارة بحامل كوبين وجيب جانبي"}]'::jsonb),
    (16653, 'clean', false, '[{"id": "c8677886-68e3-48b9-8b1a-6e1d7b491084.jpg", "alt": "باور بانك أسود بلوحة صفراء وشاشة رقمية"}]'::jsonb),
    (16888, 'clean', false, '[{"id": "6943cfba-b2b7-4270-bf1c-6ab393a17445.jpg", "alt": "حصالة حمراء وفضية بلوحة أرقام ومقبض وأوراق نقدية"}]'::jsonb),
    (17192, 'overlay', false, '[{"id": "b7451a73-bd33-4dbb-b981-bc9e05d5fdaf.jpg", "alt": "طفل على بطنه فوق وسادة ملوّنة بألعاب على شكل أسد"}]'::jsonb),
    (17840, 'clean', false, '[{"id": "5d050fdb-c2b6-4853-83b7-009d640a4ef0.webp", "alt": "جهاز تدليك رأس أبيض بأذرع رمادية منحنية"}, {"id": "d4fb2fe8-c06a-4128-adbd-687747fdec09.webp", "alt": "جهاز تدليك الرأس الأبيض من الأعلى"}, {"id": "e1d1e2fb-351e-4862-8dfe-ea97f6f55fde.webp", "alt": "امرأة تضع جهاز تدليك الرأس على شعرها"}]'::jsonb),
    (18574, 'clean', false, '[{"id": "b0aa4044-9ec3-43fa-9d2f-b02a7969d220.png", "alt": "هلال ذهبي بداخله جامع ونجوم وكرات على قاعدة ذهبية"}]'::jsonb),
    (9165, 'clean', false, '[{"id": "8a0f4d20-0fdf-48a7-91b2-75509457addc.jpg", "alt": "لحاف موف وأبيض مطوي"}]'::jsonb),
    (14906, 'clean', false, '[{"id": "9f0c04a0-fa4f-48d7-b9cf-b6dabe660e6c.jpg", "alt": "عبوة كريم أولي باراديس على طاولة خشبية"}, {"id": "9bad216a-af32-4b27-9c29-fe293ec23d50.jpg", "alt": "عبوة كريم خضراء مفتوحة وغطاؤها بجانبها"}]'::jsonb),
    (16276, 'clean', false, '[{"id": "e04a186f-ed9d-4e4a-a682-213581c03e39.jpg", "alt": "جهاز مساج أسود بأذرع مرنة"}]'::jsonb),
    (17567, 'clean', false, '[{"id": "5997d2aa-3abd-4f11-b647-cfdd2ac2aad3.png", "alt": "علبة حمراء مفتوحة بداخلها وردة وفيونكة ذهبية"}, {"id": "c75c8bd7-2641-4736-aea8-8a79a5bdd5ef.png", "alt": "علبة الوردة الحمراء وحولها أوراق خضراء"}, {"id": "aba1d228-51c8-440e-81e9-e24992030696.png", "alt": "العلبة الحمراء مفتوحة من الجانب"}, {"id": "ef63d51e-f737-47b4-bfd8-84edff7913d5.jpg", "alt": "علبة الوردة الحمراء على سطح خشبي"}]'::jsonb),
    (18001, 'overlay', true, '[{"id": "40f7800a-7e07-455c-89df-a2aa75c8ef70.jpg", "alt": "ماكينة الحلاقة وكابل الشحن والعلبة"}]'::jsonb),
    (18577, 'overlay', false, '[{"id": "e0009078-9333-487d-8775-5a89e225452e.jpg", "alt": "نخلة ذهبية مضيئة وسط طبق تمر"}]'::jsonb)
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

-- Session 20 (23 Dec 2026): pictures looked at in this session for the products published today.
-- Media are the approved photos only; hidden for the picture only until now.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (13003, 'clean', true, '[{"id": "94d1c854-2915-4451-9ee4-aa240b9606ca.jpeg", "alt": "خمسة حبال ملوّنة مع المقبضين والشريطين والحقيبة السوداء"}]'::jsonb),
    (14047, 'clean', true, '[{"id": "376f03e6-b9a0-4bff-a9c3-fc8e52846129.jpg", "alt": "قدر كهربائي فاتح اللون بمقبض طويل وغطاء"}]'::jsonb),
    (14858, 'clean', false, '[{"id": "b9b114f3-5a36-4f7b-b46f-322dbd35ab67.png", "alt": "عبوة كريم أساس EELHOE وغطاؤها على خلفية فاتحة"}]'::jsonb),
    (15273, 'clean', false, '[{"id": "58dd4db4-16c6-41ba-a649-dbefdcaff35a.jpg", "alt": "منشر جداري أبيض مفتوح بخمسة قضبان معدنية"}]'::jsonb),
    (15627, 'clean', false, '[{"id": "f31a5d56-4f13-464c-867a-81b38a9856db.png", "alt": "زجاجة ماء شفافة بغطاء أسود ومنظّم حبوب أسود"}]'::jsonb),
    (17369, 'clean', true, '[{"id": "27faa02d-519b-49b7-a2c8-9d843fd8e7ef.jpg", "alt": "خلاط يدوي مع وعاء خلط ومفرمة وخفّاقة"}]'::jsonb),
    (22243, 'overlay', false, '[{"id": "a77f888d-37bf-4ef0-b3bb-b8f8aebbbc3c.png", "alt": "مهد رمادي بعجلات وسلة سفلية في غرفة نوم"}]'::jsonb),
    (4176, 'clean', true, '[{"id": "0127c7be-f43f-4f22-83e0-98a1f70fbb3b.jpg", "alt": "القدر الأحمر وغطاؤه الزجاجي وقاعدة المحرك على سطح رخامي"}, {"id": "aa9020fd-cd8d-42af-95c3-d6700691bcc9.jpg", "alt": "واجهة القدر الدوّار بغطاء زجاجي ومقبضين أسودين"}]'::jsonb),
    (4923, 'clean', false, '[{"id": "f9ff30b6-0004-4961-bea2-7730df396629.jpg", "alt": "يد تمسك مقبضًا أبيض وأخضر على حافة الحوض"}]'::jsonb),
    (11052, 'clean', false, '[{"id": "7d19d52f-1215-4738-8e4c-4298746aeb43.jpg", "alt": "حامل ملابس أسود للزاوية برفين"}, {"id": "3085759a-b2c5-4329-8dac-db1f8eabfeba.jpg", "alt": "حامل ملابس أسود في الزاوية بجانب غسالة وسلة"}]'::jsonb),
    (11911, 'clean', false, '[{"id": "4e7f8546-85f7-4578-853a-0672f915cab1.jpg", "alt": "مكواة السفر البيضاء تشحن هاتفًا على الطاولة"}]'::jsonb),
    (13559, 'overlay', false, '[{"id": "064f67bf-ceb4-4ad7-857e-b8b9c22dea7d.png", "alt": "مصباح أظافر أبيض على حامله"}]'::jsonb),
    (15977, 'clean', false, '[{"id": "3c8b0661-7e97-4839-8c2b-10ecb52ba534.jpg", "alt": "مرتبة مائية وردية منفوخة"}]'::jsonb),
    (16250, 'clean', true, '[{"id": "fb6aaca5-e099-4dcc-832f-43f5bdba2b96.jpg", "alt": "خزانة بيضاء بأربعة أدراج وبجانبها العجلات"}, {"id": "6dc4cdf5-f0e8-45b0-838e-dea009a0a601.jpg", "alt": "خزانة بيضاء بأربع طبقات من الجانب"}]'::jsonb),
    (17848, 'overlay', false, '[{"id": "203ca035-de63-4603-ad89-500b597d1f54.jpg", "alt": "محضّر الطعام وحوله أطباق وقرص معدني"}]'::jsonb),
    (18397, 'overlay', true, '[{"id": "95d6eab0-8266-4e58-adba-2927fa3b5bb6.jpg", "alt": "كيسا سيليكون وردي وأزرق فيهما فواكه وخضار"}]'::jsonb),
    (18565, 'clean', false, '[{"id": "c9751076-6368-426e-8d17-90b0a5ce5528.jpg", "alt": "منشر عمودي عليه قمصان رمادية وجوارب بيضاء"}, {"id": "a5cb0f81-6aa7-452c-ac22-97e8cb48e476.jpg", "alt": "منشر الملابس مطويًا في شكل عمود"}]'::jsonb),
    (21403, 'clean', true, '[{"id": "4f542f9e-0faf-4130-a0b4-a0c66d90d24b.png", "alt": "طفل يلعب بلعبة كرة سلة على الطاولة"}, {"id": "2998126c-eded-4776-bee3-333718c8690d.png", "alt": "لعبة كرة سلة للطاولة مع كرات برتقالية"}]'::jsonb),
    (21673, 'overlay', true, '[{"id": "af41e1f9-7207-4708-bbec-d7f7cf7827c6.png", "alt": "شعلة غاز قائمة وحولها قطعها وحقيبتها"}]'::jsonb),
    (22361, 'clean', false, '[{"id": "3de17d2a-9e8d-4288-a9ec-9330c60f3a3f.png", "alt": "طاولة رسم حمراء وزرقاء بسبورة وكرسي وجهاز عرض"}]'::jsonb),
    (4703, 'overlay', false, '[{"id": "e221093b-ca50-4932-860a-737c51c1c666.jpg", "alt": "فرشاة تمليس حمراء وبجانبها قدرتها بالواط"}, {"id": "7abd1e90-722f-4d5f-8382-1a770235a862.jpg", "alt": "فرشاة تمليس حمراء أمام علب المنتج"}]'::jsonb),
    (4710, 'overlay', false, '[{"id": "d9d6c62c-8177-4de7-9db7-04140dda0b57.jpg", "alt": "رف أطباق أزرق بغطاء شفاف مع الأبعاد"}]'::jsonb),
    (7693, 'overlay', true, '[{"id": "e9b04041-ab77-4e50-9b0e-935573bd65e8.png", "alt": "لوح ضغط بمقبضين مع علبته ودليله"}]'::jsonb),
    (9857, 'clean', false, '[{"id": "3acda95c-2508-4d41-820b-5a8d7546cd5d.jpg", "alt": "عبوة بيضاء لبخاخ إزالة الشعر"}]'::jsonb),
    (17461, 'overlay', false, '[{"id": "a79f549a-fdac-4e39-8f43-07a510a55450.jpg", "alt": "وسادة بيضاء منحنية كاملة مع خطوط المقاسات"}]'::jsonb),
    (18556, 'clean', false, '[{"id": "e5acf426-e054-4852-a499-e88cdf21c797.jpg", "alt": "خزانة أحذية رمادية مفتوحة مليئة بالأحذية بجانب باب"}]'::jsonb),
    (18922, 'clean', true, '[{"id": "fc28b6b3-7ab3-4e94-b04a-baad8c120592.jpg", "alt": "موزّع خليط معدني بمقبض وذراع على حامله"}, {"id": "bc6dd196-2386-4dee-89bd-4a5cd413bfa0.jpg", "alt": "قمع معدني بمقبض على حامله من الأعلى"}]'::jsonb),
    (18813, 'overlay', false, '[{"id": "6f45d77a-142b-4790-b21b-c1348ab8070c.png", "alt": "لوح التمارين كاملًا بمقابضه وأعمدته وكتيّبه على الأرض"}]'::jsonb),
    (22339, 'clean', false, '[{"id": "fabbc77f-fd2f-4568-b981-0ed6064dc41f.png", "alt": "سيارة تأرجح زرقاء بمقود ومقعد رماديين"}, {"id": "01be78ef-83fa-45fd-a749-ca131495ad79.png", "alt": "سيارة تأرجح زرقاء من الجانب الآخر"}]'::jsonb),
    (19779, 'overlay', false, '[{"id": "aef2afc7-559f-4501-b2cd-afc1e2428b2e.png", "alt": "كشاف على حامل ثلاثي موصول بلوح شمسي في حديقة"}, {"id": "0ac3d570-0a03-4bd4-900e-a8aa39fbaa4d.jpg", "alt": "كشاف LED رمادي بجانب لوح شمسي"}]'::jsonb),
    (19030, 'clean', true, '[{"id": "01f8988d-b516-4505-8f83-13c123b0215b.jpg", "alt": "ثلاث عبوات سيروم ملونة على طاولة وامرأة خلفها"}, {"id": "c913515e-2789-4fd3-8b29-5ee974d145cc.jpg", "alt": "عبوة سيروم بنفسجية بغطاء وردي"}, {"id": "a5600c5b-3e59-425b-ba39-72cfb990cc2d.jpg", "alt": "عبوة سيروم زرقاء بقطارة"}, {"id": "78212d98-71ae-4d11-8c3f-75b4fe9b8d62.jpg", "alt": "عبوة سيروم صفراء بغطاء أحمر"}]'::jsonb),
    (21404, 'clean', false, '[{"id": "17e52ab3-9967-443b-855b-13d0f31a477d.png", "alt": "مرطّب هواء برجي أبيض بجانب علبته"}, {"id": "08915cc0-4c27-4ba7-bfe6-dd458a86af20.png", "alt": "مرطّب هواء برجي أبيض يطلق الرذاذ في غرفة جلوس"}, {"id": "b809f097-371f-4370-a246-d15ec672b61e.png", "alt": "مرطّب هواء برجي بجانب إناء ماء زجاجي"}]'::jsonb),
    (22739, 'overlay', false, '[{"id": "26deb1b8-e00d-4742-99f7-68b7238b8b0d.png", "alt": "فرشاة تصفيف وردية كاملة بسلكها وبجانبها علبتها"}]'::jsonb),
    (13284, 'clean', false, '[{"id": "020c0970-49c4-4d80-829e-f3d7f1da94d7.jpg", "alt": "قارورة شامبو &honey ذهبية شفافة بمضخة"}]'::jsonb),
    (13420, 'clean', false, '[{"id": "fb9bcdcd-9c30-4ba5-95e8-df35a1cb46a8.jpg", "alt": "عبوة صبغة سوداء برأس مشط وبجانبها علبتها"}]'::jsonb),
    (13528, 'clean', false, '[{"id": "3a56d45b-eaad-46e1-9cea-3a29be942f3e.jpg", "alt": "يد تأخذ زجاجة من رف مستدير أبيض"}]'::jsonb),
    (16717, 'clean', false, '[{"id": "71317984-93aa-4bcb-a9b6-92349675708e.jpg", "alt": "عربة تخزين بيضاء نحيفة بأربعة أدوار عليها علب"}]'::jsonb),
    (19400, 'overlay', false, '[{"id": "dcb7bc65-71a9-4d0e-bd0c-ea38d7a86816.png", "alt": "حامل ملابس أسود بقضيبين مع خطوط المقاسات"}]'::jsonb),
    (19586, 'clean', false, '[{"id": "135e1888-9abd-455e-bae7-3441e8a30702.jpg", "alt": "رف رمادي بخمسة أدوار عليه حذاء بني"}]'::jsonb),
    (20300, 'clean', true, '[{"id": "44f8b45d-2903-4dfb-b509-296bf228a757.jpg", "alt": "ساعة رقمية سوداء مع جهاز تحكم وسلك"}]'::jsonb),
    (20493, 'clean', true, '[{"id": "3b47c48b-2c61-4e96-92aa-0f136d95343b.jpg", "alt": "رف شفاف بقاعدتي شفط وأربعة خطافات"}, {"id": "d8fe42f8-bf2f-43ff-8a8f-fa851f253804.jpg", "alt": "رف شفاف وبجانبه قاعدتا شفط وأربعة خطافات"}]'::jsonb),
    (21547, 'clean', false, '[{"id": "18fbcf73-6277-4c7b-98b7-6a84e50a047f.png", "alt": "رف معدني أبيض قابل للتمدد بإطارين جانبيين"}]'::jsonb),
    (21938, 'clean', false, '[{"id": "6883d01d-7805-4600-8fa4-65cf9d282af7.png", "alt": "مبخرة سوداء محمولة برأس مرن"}, {"id": "bbfd0baf-fb3a-42a6-86d8-1313fee9f4b0.png", "alt": "المبخرة مع الكابل والملعقة والملقط والفرشاة والدليل"}]'::jsonb),
    (23272, 'clean', false, '[{"id": "eda8965b-d7d8-4590-89fd-29b6c1fd2dd3.png", "alt": "فانوس تخييم أسود مضاء على صخرة"}]'::jsonb),
    (23275, 'overlay', false, '[{"id": "74bc66af-0f21-4a8f-adcf-f72249fd1e1b.png", "alt": "شواية سوداء مفتوحة مع خطوط المقاسات"}]'::jsonb)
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

-- Session 20 (23 Dec 2026): pictures looked at in this session for the products published today.
-- Media are the approved photos only; hidden for the picture only until now.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (13675, 'clean', true, '[{"id": "42ef9af4-736b-4b87-814f-decfc5ee81a8.jpg", "alt": "منشار جنزيري ومقص تقليم باللونين الأزرق والأسود مع حقيبة سوداء"}]'::jsonb),
    (19031, 'clean', false, '[{"id": "4fecb31d-98cb-4f56-9591-63780fcbc434.jpg", "alt": "جرو لعبة بفراء وردي طويل ونظارة وردية"}]'::jsonb),
    (19830, 'clean', false, '[{"id": "46d4ecc0-846f-4199-916e-28cbbf0d468a.jpg", "alt": "عبوة منظف رغوي GETSUN حمراء بفرشاة في الغطاء"}, {"id": "5fa66b4f-c850-42b5-9cc9-2d32d232a8fc.jpg", "alt": "عبوة منظف GETSUN مفتوحة وبجانبها غطاء الفرشاة"}, {"id": "d185bfc1-6317-4201-ae4f-36b86fd43252.jpg", "alt": "عبوة منظف رغوي GETSUN وبجانبها غطاء بفرشاة وقليل من الرغوة"}]'::jsonb),
    (20175, 'overlay', false, '[{"id": "86edd3d9-d701-4770-8689-2ecf692be269.jpg", "alt": "ثلاجة بيضاء صغيرة مفتوحة الباب مع خطوط الأبعاد"}]'::jsonb),
    (20858, 'clean', false, '[{"id": "95c2b616-dc3c-45b8-8328-054dc17cb5d2.jpg", "alt": "شفاط هواء أنبوبي أبيض بمشابك معدنية وسلك كهرباء"}, {"id": "03c84193-1407-4f95-b38c-6d7a97032804.jpg", "alt": "شفاط أنبوبي أبيض مع علبته ومسامير وكتيب"}]'::jsonb),
    (22187, 'overlay', false, '[{"id": "525fb879-6965-42dd-a667-08c3a78984ba.png", "alt": "عبوة حبيبات بارليد بجانب رسم لماسورة مسدودة وأخرى نظيفة"}]'::jsonb),
    (22520, 'clean', true, '[{"id": "fa97a73d-942e-4feb-9510-9430316abf9e.png", "alt": "منشار جنزيري أسود مع حقيبة وبطاريتين وشاحن وجنزير ومفك وكتيب"}]'::jsonb)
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

select public.brain_daily_rerun_all(now() + interval '2 minutes');
