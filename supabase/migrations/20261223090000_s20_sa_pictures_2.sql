-- Session 20 (23 Dec 2026): the pictures a session looked at for Saudi Arabia's second pass, tools and car
-- (main picture, gallery and section; overlay leads come on sale here).
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (10493, 'clean', false, '[{"id": "272330aa-6f6a-428c-8b42-2d2c089fbd8c.png", "alt": "جهاز ليزر أسود وأزرق على قاعدة معدنية بخلفية بيضاء"}]'::jsonb),
    (13078, 'clean', false, '[{"id": "e6e7c0d6-246c-4b8d-8e09-2e3ad0f93b91.png", "alt": "منفاخ هواء أسود لاسلكي على طاولة داكنة"}, {"id": "4db2281f-5c03-4a65-b3ba-c59c4eaa2a2b.png", "alt": "يد تستخدم المنفاخ الأسود لإزالة الغبار داخل سيارة"}]'::jsonb),
    (13430, 'clean', false, '[{"id": "15e766d4-7f69-471c-9e5e-30bc9c9edf94.jpg", "alt": "آلة رش طلاء زرقاء مع أنبوب ومسدس ووعاء دهان"}]'::jsonb),
    (14017, 'clean', true, '[{"id": "26a037b1-bf53-492d-a8a5-835155643aaa.png", "alt": "مطرقة حفر حمراء مع مثاقب ومحوّل داخل حقيبة سوداء مفتوحة"}, {"id": "f41a2a77-cf22-4792-ae84-ba92f5bc552b.png", "alt": "مطرقة حفر حمراء وسوداء بمقبض جانبي على خلفية بيضاء"}]'::jsonb),
    (15311, 'clean', false, '[{"id": "84ad06ce-6596-4eff-b4ac-0b5597811eee.png", "alt": "مثقاب أزرق ورمادي بمقبض جانبي وفوقه أربع ريش"}]'::jsonb),
    (16162, 'overlay', true, '[{"id": "6f23759c-c1e1-4dc7-be7e-3e3fd12280bb.png", "alt": "جهاز التشغيل والمنفاخ والمشابك والكابل والشاحن والحقيبة"}]'::jsonb),
    (21083, 'clean', false, '[{"id": "d4fa843e-099b-4a2b-9788-2b24b6906a97.jpg", "alt": "كاميرا سيارة سوداء بشاشة وثلاث عدسات ظاهرة"}, {"id": "852dbef0-462f-4b21-be67-bdcd97759cc5.jpg", "alt": "واجهة كاميرا السيارة الفضية بعدستها الأمامية"}]'::jsonb),
    (22183, 'clean', true, '[{"id": "19018849-fd95-4f47-a7de-fdb6d5c76021.png", "alt": "مقص ومنشار تقليم لاسلكيان مع الشاحن وأدوات الصيانة"}]'::jsonb),
    (22324, 'clean', false, '[{"id": "66e6e5b3-af17-45da-8636-fb18d350028a.png", "alt": "حاجز موقف أصفر وأسود مع جهازي تحكم وبطاريات ومفاتيح"}]'::jsonb),
    (12748, 'clean', true, '[{"id": "d0e12940-1c20-48af-ac29-b75486481670.png", "alt": "علبة طلاء عازل للماء وبجانبها فرشاة خشبية."}, {"id": "5606025f-a63f-4af9-af86-77fcd6bb86cf.png", "alt": "شخص يدهن حافة أرضية رخامية بالفرشاة وبجانبه العلبة."}]'::jsonb),
    (13233, 'clean', true, '[{"id": "f19648fa-a3d7-401c-9ecb-21180b5312b3.png", "alt": "عبوة مزيل الصدأ وعلبتها ورأس البخاخ والإسفنجة والمنشفة والتعليمات."}]'::jsonb),
    (18110, 'clean', true, '[{"id": "b32f9b8b-595b-41ee-aa98-dfb8f5af7545.png", "alt": "جهاز فحص زيت ناقل الحركة مع علبته ودليله وبطاقاته."}]'::jsonb),
    (18287, 'clean', true, '[{"id": "dfddab77-5b13-4b73-b5b5-dfff0b63cfe7.jpg", "alt": "مسدس مسامير أزرق مع كابل ودليل وعلبتي مسامير."}, {"id": "dd7ae1c7-112c-4302-8d04-4212feb92ac9.jpg", "alt": "مسدس مسامير لاسلكي أزرق على خلفية فاتحة."}, {"id": "208d11ac-f4d2-4344-aa1a-bcf3879d94d7.jpg", "alt": "مسدس مسامير أزرق ومخزن المسامير مفتوح."}]'::jsonb),
    (19612, 'clean', false, '[{"id": "53b868cd-b716-418d-b874-6c8d950f7c15.jpg", "alt": "حقيبة مفتوحة فيها مثقاب وبطاريتان ومفكات ومطرقة ومنشار."}]'::jsonb),
    (19771, 'clean', true, '[{"id": "be7fe937-d3d1-4e6e-8c0f-7652c406ddc2.jpg", "alt": "مسدس هواء ساخن أسود مع أربع فوهات وعلبة ودليل."}, {"id": "aead403e-d3de-452d-b991-0e9df2b0c068.jpg", "alt": "مسدس هواء ساخن بفوهة مركبة وثلاث فوهات وعلبة."}]'::jsonb),
    (20877, 'clean', true, '[{"id": "476aa190-07a7-45ab-93c0-186fa7e4dd17.jpg", "alt": "ثلاجة سيارة صغيرة مع علبتها والسلك والحزام والدليل."}]'::jsonb),
    (22006, 'clean', false, '[{"id": "58d8d45b-5fc4-4f38-a83f-f31540127167.png", "alt": "منشار سلسلة لاسلكي مع شاحن ومفك ودليل."}]'::jsonb),
    (4526, 'overlay', true, '[{"id": "dc7954af-503d-4e0f-a053-ae98f1f3a3ff.jpg", "alt": "مفك أحمر وكل الرؤوس والملحقات داخل حقيبة مفتوحة."}]'::jsonb),
    (9320, 'overlay', false, '[{"id": "d088e9c1-9ed5-4a5d-9fa4-aee085ed9c58.jpg", "alt": "يد تنفخ الغبار عن رفوف كتب بمنفاخ أسود."}]'::jsonb),
    (13648, 'overlay', true, '[{"id": "fe2a4767-dfcb-4237-921e-5219c4fb255a.jpg", "alt": "كاميرا سيارة مع كاميرا خلفية وشاحن وقاعدة ودليل وعلبة"}, {"id": "f923e80c-c9ed-4e83-afdb-48320076177e.jpg", "alt": "واجهة كاميرا سيارة سوداء على سطح فاتح"}]'::jsonb),
    (20430, 'overlay', false, '[{"id": "6f2fdc60-7fe0-469b-ab8c-1ad91bf40900.png", "alt": "عبوة سيليكون سجقية بيضاء على قاعدة رمادية"}]'::jsonb),
    (21284, 'overlay', false, '[{"id": "5cbbaed3-4158-4647-b013-3ce2e9e6b2b1.png", "alt": "واقي شمس دائري فضي بإطار أسود على خلفية فاتحة"}]'::jsonb),
    (21660, 'clean', true, '[{"id": "e656307a-b37f-4e2e-a2a1-731f986ac8f4.png", "alt": "خوذة لحام سوداء مع علبتها ودليلها وبرغي التثبيت"}]'::jsonb),
    (21677, 'clean', true, '[{"id": "2efde339-cff3-4584-a17b-f879e5cc78a0.png", "alt": "منفاخ أسود مع حقيبة صلبة وكابل وعلبة المنتج"}]'::jsonb),
    (22115, 'clean', true, '[{"id": "b564da0d-fa4a-49ee-a38e-c0e4cf2aa72b.jpg", "alt": "مقص تقليم أزرق مع حقيبة وبطاريتين وشاحن وأدوات صيانة"}]'::jsonb),
    (4927, 'clean', false, '[{"id": "d746ae9c-c8f7-4917-b8af-3744e2d50e42.jpg", "alt": "مرآة بشاشة تعرض الطريق داخل سيارة عند الغروب"}]'::jsonb),
    (6684, 'overlay', true, '[{"id": "8157fc7a-7ad8-4020-a3c6-244878193884.png", "alt": "قلم لحام مع حامل وسلك لحام وكابل وإسفنجة ودليل"}]'::jsonb),
    (9915, 'overlay', true, '[{"id": "0af1fce9-1ef7-449c-bd10-0111a4423b18.png", "alt": "رأس تحويل أزرق وأسود ومقبض وثلاث شفرات سوداء"}]'::jsonb),
    (12292, 'clean', false, '[{"id": "0d3d607b-cec6-4830-8bcb-dc1fa091cf80.jpg", "alt": "منشار سيفي رمادي وأسود مع بطارية مركبة وشفرة"}]'::jsonb),
    (13216, 'clean', false, '[{"id": "f2d96fc6-3ddc-460a-82a5-cc46bb0e2379.jpg", "alt": "آلة رش طلاء حمراء وسوداء بوعاء معدني"}, {"id": "aa7c6cef-b328-43a8-9973-a4947459e2dc.jpg", "alt": "آلة رش الطلاء من الجهة الأخرى"}]'::jsonb),
    (17120, 'clean', false, '[{"id": "d7ccc458-8f62-439e-83d4-a217b9882202.jpg", "alt": "منفاخ هواء أزرق مخضر بأنبوب أسود"}]'::jsonb),
    (20385, 'clean', true, '[{"id": "159c851d-b64e-42b3-abb6-e91fcebe4338.jpg", "alt": "لقمة ربط معدنية وبجانبها محول بحلقة حمراء"}, {"id": "642f1d85-a23a-4de3-a7d6-c18583bbb15c.jpg", "alt": "لقمة الربط والمحول مركب في أعلاها"}, {"id": "5db0c754-426b-4c19-a39a-2817faecbbcc.jpg", "alt": "لقمة الربط مع المحول ممددة على سطح أبيض"}, {"id": "aa2e8ed4-c38d-4104-94bf-2f8fd4da9561.jpg", "alt": "لقمة الربط والمحول منفصلان على سطح أبيض"}]'::jsonb),
    (8448, 'clean', false, '[{"id": "c94b9827-d954-4620-a08d-6e014b7593f3.jpg", "alt": "جهاز تلميع أسود مع سلك ومقبس ولاعة السيارة"}, {"id": "c40a3b6d-390e-4ead-8902-3b0e572e7ac6.jpg", "alt": "يد تمسك جهاز تلميع أسود برأس إسفنجي"}, {"id": "62a57625-f3ed-41bc-a161-b9c8740b9e2f.jpg", "alt": "الرأس الإسفنجي لجهاز التلميع من الأسفل"}]'::jsonb),
    (9190, 'clean', false, '[{"id": "2f7b9b3e-f7e1-4ca1-b845-f525f89eae2b.jpg", "alt": "دريل لاسلكي مع بطاريتين وشاحن ووصلة مرنة وريش ولقم"}, {"id": "be04fec5-8194-4cbb-a827-6f8beaa25ee0.jpg", "alt": "دريل لاسلكي مع بطارية ثانية وشاحن"}, {"id": "e3734a19-27bb-4dbc-ad62-fd18f7248e1d.jpg", "alt": "الدريل والبطاريتان والشاحن والملحقات على سطح أبيض"}]'::jsonb)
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

select public.brain_daily_rerun('sa');
