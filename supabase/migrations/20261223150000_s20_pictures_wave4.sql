-- Session 20 (23 Dec 2026), pictures wave 4: the products published in the last waves, and hidden products whose Taager photos pass today's rule.
-- Every photo was looked at full size. A product still missing from its order site is hidden again by the rerun, as usual.
-- pins sa
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (12912, 'clean', false, '[{"id": "dd681d01-2cd8-403f-ae67-f51d1de91877.jpg", "alt": "كيس نوم أزرق مفرود ببطانة رمادية"}, {"id": "e2d38ae8-a6a9-4a0a-9ad6-64d45e46e7fa.jpg", "alt": "كيس النوم مطويًّا داخل حقيبة الحمل الزرقاء"}]'::jsonb),
    (15154, 'overlay', true, '[{"id": "3b67c492-cdbf-4aea-8730-7e28ebc7f1ad.jpg", "alt": "خرطوم رذاذ أسود ملفوف وسط صور لأماكن خارجية"}, {"id": "b5014429-4716-4809-8602-8045f0325ec1.jpg", "alt": "فتحة رذاذ نحاسية اللون على خرطوم أسود"}, {"id": "428e3afa-6fc5-4158-a30e-e82e0cefd7b0.jpg", "alt": "فتحة رذاذ ترش الماء فوق أوراق النباتات"}]'::jsonb),
    (12506, 'clean', false, '[{"id": "1f82f512-6c31-4931-9821-e6a834317429.jpg", "alt": "حقيبة سوداء مفتوحة فيها مثقاب أصفر وأدوات يدوية مرتبة"}]'::jsonb),
    (17564, 'overlay', false, '[{"id": "bedb1887-09e4-46bc-a89b-8cc5f3377528.png", "alt": "منظار أسود بجانب علبته وجرابه الأسود"}]'::jsonb),
    (21082, 'clean', false, '[{"id": "6a3803e0-f010-4d0a-a7b9-1a0525cfa930.jpg", "alt": "لفة شريط لاصق عريض بلون ذهبي على خلفية بيضاء"}]'::jsonb),
    (22024, 'clean', true, '[{"id": "153c1c6a-c0ff-492f-b605-5abae56fc7fc.png", "alt": "المحول ومحول Type-C والدليل والعلبة على خلفية رمادية"}, {"id": "2aec80a4-8a4c-4e0a-a651-613174a3cf4e.png", "alt": "محول أسود صغير على مسند ذراع داخل سيارة"}]'::jsonb),
    (23173, 'overlay', false, '[{"id": "0fbfda08-9f95-4bc9-aa1f-bc8778c7af62.jpg", "alt": "شبكة شواء مفتوحة فيها لحم وخضار على طاولة خشبية"}]'::jsonb),
    (13558, 'overlay', false, '[{"id": "750c24ab-62c9-43a4-8f5a-3c9e15fd3812.jpg", "alt": "مفرمة DLC خضراء فاتحة بمقبض وغطاء شفاف"}]'::jsonb),
    (21617, 'overlay', false, '[{"id": "7689017a-4940-4d49-b018-cf54d26b556e.jpg", "alt": "ماكينة حلاقة سوداء مائلة وأمامها كابل شحن"}]'::jsonb),
    (23164, 'overlay', false, '[{"id": "02d5e8aa-f932-4116-bfce-8629eda01f0f.jpg", "alt": "سلسلة لمبات مضيئة تحت مظلة خشبية في حديقة"}]'::jsonb),
    (23172, 'overlay', true, '[{"id": "6710d750-404d-47de-881a-d9bd16db49ee.jpg", "alt": "شريط إضاءة أبيض مع قطعتي تثبيت وكابل شحن"}]'::jsonb),
    (12576, 'overlay', false, '[{"id": "c504988a-1502-4393-a5fa-932e905780c5.jpg", "alt": "ماوس عمودي رمادي وبجانبه مستقبل USB"}]'::jsonb),
    (7059, 'clean', false, '[{"id": "080d7560-e040-4651-818d-4ab732d0a374.png", "alt": "مغرفة ستانلس ستيل بمقبض طويل"}]'::jsonb),
    (10170, 'clean', false, '[{"id": "e3979d79-e77c-4414-b144-13b38acfd8e6.jpg", "alt": "خرطوم حديقة أزرق قابل للتمدد مع مسدس رش"}, {"id": "b6b5940f-0b67-4836-b5ca-381d216b45e1.jpg", "alt": "خرطوم أزرق ملفوف مع مسدس رش ووصلات"}]'::jsonb),
    (13352, 'overlay', false, '[{"id": "e29b2c0a-8eb6-4c4d-8ad9-f944f399a0e7.png", "alt": "علبة أكياس غسول فم بالنعناع مع أكياس بجانبها"}]'::jsonb),
    (18845, 'overlay', false, '[{"id": "fbe6525e-b5b7-42b4-873c-26003ed292ed.jpg", "alt": "أنبوب كريم مزيل لرائحة الجسم مع علبته"}]'::jsonb),
    (20219, 'clean', false, '[{"id": "c66e4ee7-8fef-4513-8d51-98a0622b5659.jpg", "alt": "مفتاح ربط حوض أحمر مع رؤوسه ومفتاح التصريف"}, {"id": "73045a97-62ec-45ee-950d-1aa802a2fade.jpg", "alt": "مفتاح ربط حوض أحمر في عبوته"}]'::jsonb),
    (20389, 'clean', false, '[{"id": "d477636c-fd86-4895-a047-1cb7fb2e7393.jpg", "alt": "عربة أطفال سوداء من الأمام"}, {"id": "a3c88000-c42d-4fe9-af4e-d533502dc968.jpg", "alt": "أم تدفع عربة أطفال سوداء في حديقة"}]'::jsonb),
    (20598, 'clean', false, '[{"id": "15dbd51e-78ab-4814-9bfe-e5fa938d56d3.jpg", "alt": "فرشاة هواء ساخن سوداء مع 4 ملحقات"}, {"id": "8fa44e32-d1c7-4924-bdc4-90b17f7602db.jpg", "alt": "فرشاة هواء ساخن سوداء مع السلك"}]'::jsonb),
    (21432, 'overlay', false, '[{"id": "7dadf2cb-d265-40dc-b159-c0dcd3bf47b3.png", "alt": "يد تنظف سطح المطبخ بمقبض أبيض ومنشفة"}]'::jsonb),
    (21643, 'clean', false, '[{"id": "9dd5d83c-9ea3-4c5d-8fe4-67e36014eeaf.png", "alt": "كشاف عمل LED أخضر وأسود"}]'::jsonb),
    (21649, 'clean', false, '[{"id": "593a3af8-4d01-411d-bc1e-ce9463931bb8.png", "alt": "منفاخ إطارات أسود مع الخرطوم والوصلة والحقيبة وعلبته"}]'::jsonb),
    (21892, 'overlay', false, '[{"id": "2d29baf8-ef33-4a85-8d44-cb694632e713.png", "alt": "طاولة رحلات مع كرسيين بلون بيج في الصحراء"}]'::jsonb),
    (21922, 'overlay', false, '[{"id": "78dc95fa-36dc-48f8-8fae-e04377bc2a39.png", "alt": "علبة شمع سيارات مع إسفنجة وقطعة قماش"}]'::jsonb),
    (21953, 'overlay', false, '[{"id": "1d89de90-79fd-4e5b-8745-0f2f4949c2bd.png", "alt": "عبوة عازل مائي شفاف وفوقها فرشاة"}]'::jsonb),
    (22397, 'overlay', false, '[{"id": "b8247881-367d-4e73-84bf-2597f0e997d6.png", "alt": "كشاف فانوس شمسي مزدوج مضاء في حديقة"}]'::jsonb),
    (15608, 'overlay', false, '[{"id": "90633a5e-5dd1-4537-a8f4-41768cb6c519.png", "alt": "خزانة قماشية رمادية مفتوحة فيها ملابس معلّقة ودرجان"}]'::jsonb),
    (15855, 'overlay', false, '[{"id": "dab0c923-367f-4af8-83be-4fcb7857c867.jpg", "alt": "رفوف قماشية معلّقة بجانب الملابس وصورة لها فارغة"}]'::jsonb),
    (21952, 'overlay', true, '[{"id": "060c1a91-a257-47f6-933d-e9f912e90206.png", "alt": "أربعة مشابك زاوية وأربعة شرائط بيضاء"}]'::jsonb),
    (22432, 'overlay', false, '[{"id": "7a8aa260-b261-443d-9a55-704623b01b17.png", "alt": "غطاء مكيف مزخرف مطوي بجانب عبوته"}]'::jsonb),
    (18814, 'clean', true, '[{"id": "d8e6305c-01c5-4120-bfe0-e3a7ffa6b828.jpg", "alt": "جهازا ووكي توكي للأطفال بشاشة، أحدهما أزرق والآخر وردي"}]'::jsonb),
    (18843, 'clean', false, '[{"id": "ad6f545a-0068-403f-b707-fc7c74726bc8.jpg", "alt": "محول كهرباء أسود للسيارة موصول بكابلات فوق حقيبة داخل السيارة"}]'::jsonb),
    (20021, 'overlay', true, '[{"id": "9a82cf1f-2128-409b-ba46-8819029c3937.jpg", "alt": "ساعة رقمية سوداء من الأمام والخلف مع جهاز تحكم وعلبة"}]'::jsonb),
    (22938, 'overlay', true, '[{"id": "c013f0d1-e039-435c-93f6-19fb6f058f0e.jpg", "alt": "جهاز تدليك وردي صغير مع أربعة رؤوس وكابل ودليل"}]'::jsonb),
    (15789, 'clean', false, '[{"id": "d7d20000-dce1-4214-a0ee-f6799c73ea7f.jpg", "alt": "ماكينة قص شعر سوداء مع أمشاط وكابل وزيت وعلبتها"}]'::jsonb),
    (15817, 'clean', false, '[{"id": "a2926cb7-13bf-4c3a-b597-7e9d77576180.jpg", "alt": "مكيف صحراوي أبيض ورمادي بجانب نبتة"}, {"id": "c4a81be7-e2af-424a-bba9-8cc1da42bd1f.jpg", "alt": "المكيف من الجانب ويظهر فلتره الخلفي"}, {"id": "418095bb-c186-46b9-a304-ce2f2090387d.jpg", "alt": "الجهة الخلفية للمكيف وفلتر الهواء"}]'::jsonb),
    (18946, 'clean', false, '[{"id": "f3fa4173-bb5d-4806-8a62-39386abed29f.jpg", "alt": "جهاز إير ووكر الفضي على خلفية بيضاء"}, {"id": "2da54e13-1eca-416f-baf8-d68c68b46a85.jpg", "alt": "امرأة تتمرن على جهاز إير ووكر في غرفة"}, {"id": "f2587d4b-9f58-4af4-8e1d-b8433217a115.jpg", "alt": "الجهاز مطويًا من زاويتين"}]'::jsonb),
    (15638, 'overlay', false, '[{"id": "e09e678d-6a0a-49b4-9bb9-866d9bf3189a.jpg", "alt": "باور بانك أسود بزر ومؤشرات ضوئية على خلفية بيضاء"}]'::jsonb)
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

-- pins ae
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (8328, 'overlay', false, '[{"id": "988ab878-80f8-41d7-9c31-cae145e54bb1.jpg", "alt": "مبرد هواء مكتبي أبيض بخزان ماء شفاف ومقبض جلدي"}]'::jsonb),
    (14258, 'overlay', false, '[{"id": "59f4404f-a8bc-4e54-8294-3ab07c1c933a.jpg", "alt": "قفازات سبا وردية للعناية باليدين مع أزهار"}]'::jsonb),
    (18157, 'overlay', false, '[{"id": "0c259234-5220-4468-b740-f7a6d97e61d4.jpg", "alt": "جهاز تدليك أخضر للرقبة والكتفين مع كابل الشحن"}]'::jsonb),
    (21590, 'clean', false, '[{"id": "7c25c2fa-5c14-4ba9-a65b-6da1737b2145.webp", "alt": "يدان تمسكان لفة مناديل مايكروفايبر خضراء"}]'::jsonb),
    (11857, 'overlay', false, '[{"id": "ede78b03-7cca-4dba-b0fe-b34c614656f3.jpg", "alt": "وسادة رقبة بيضاء بجزء رمادي مع أسماء مناطق النوم بالإنجليزية"}]'::jsonb),
    (19486, 'overlay', false, '[{"id": "6092119c-382a-4b3a-9cf8-e9dcf2e124d5.png", "alt": "سرير هوائي رمادي منفوخ في غرفة نوم وعليه امرأة مستلقية"}]'::jsonb),
    (22760, 'overlay', true, '[{"id": "c2354e04-b3d2-4818-a8cf-30591f5089f1.jpg", "alt": "طقم تصوير بحامل ثلاثي وميكروفون ومصباح ومشبك هاتف وجهاز تحكم"}, {"id": "dcb907cb-c053-4c8a-9221-2e55504d5847.jpg", "alt": "طقم تصوير مثبت عليه هاتف أمام أفق المدينة وقت الغروب"}]'::jsonb),
    (22815, 'clean', false, '[{"id": "42ca82ba-96c4-4100-a8e1-5d1d1ac7fc70.jpg", "alt": "محطة شحن بيضاء على مكتب تحمل هاتفا وساعة وسماعات"}]'::jsonb),
    (22828, 'clean', false, '[{"id": "86188afe-a194-4a3f-bf5e-628c51c6389c.jpg", "alt": "علبة غداء كهربائية بنية وبيضاء بجانبها ثلاثة أوعية معدنية فيها طعام"}]'::jsonb)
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

-- pins om
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (15712, 'clean', false, '[{"id": "4f8aae92-f49d-46fa-95cf-f8e043163de9.jpg", "alt": "قدر كهربائي أبيض مربع مفتوح الغطاء وبداخله مأكولات بحرية"}]'::jsonb),
    (16176, 'overlay', false, '[{"id": "bf199f39-5bbe-4527-a402-ad6461bedd87.png", "alt": "عربة نقل سوداء قابلة للطي محملة بالفواكه وكرة في حديقة"}]'::jsonb),
    (21155, 'overlay', false, '[{"id": "5b19a813-6181-4aec-b577-4164acfc82ec.webp", "alt": "جهاز تنظيف بالبخار أبيض مع يد البخار والفرش وأنبوب التمديد"}, {"id": "58f1d9c5-d227-4778-ae18-e0ccde3772ee.webp", "alt": "ملحقات جهاز البخار مع الكابل والفرش ومكشطة الزجاج والدليل"}]'::jsonb)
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

-- pins eg
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (11610, 'clean', false, '[{"id": "37fa469a-3228-4025-ba50-b1e4ba036ebb.jpg", "alt": "أباجورة LED بيضاء وهاتف يشحن على قاعدتها"}, {"id": "299fc41e-95a3-4bbb-a497-7499ecd6313d.jpg", "alt": "أباجورة LED بيضاء على طاولة"}]'::jsonb),
    (13605, 'clean', false, '[{"id": "b1f683d5-6342-456f-a008-b57fe451dee8.jpg", "alt": "سرير بملاءة أوف وايت وكيسي وسادة"}]'::jsonb),
    (17851, 'clean', false, '[{"id": "2790dcab-26c4-4e72-bc92-a71c3875eda0.jpg", "alt": "قدمان على جهاز تدليك أسود مع المحول"}]'::jsonb),
    (20710, 'overlay', false, '[{"id": "50969555-3e46-415e-adfb-e33cd6734b04.png", "alt": "جهاز خيط أسنان مائي أبيض"}]'::jsonb),
    (13497, 'clean', true, '[{"id": "7c0241a5-703b-4d10-9e6e-dd7ea3f5be71.jpg", "alt": "فرشاة شعر بالهواء الساخن مع مشبكين وأداة تدليك وكيس قماشي"}]'::jsonb),
    (19278, 'overlay', false, '[{"id": "281246c0-7d8b-4b77-9f0b-e7cceb777314.jpg", "alt": "حقيبة زجاجة مياه سوداء مغناطيسية بجوار عمود معدني في ناد رياضي"}]'::jsonb),
    (19920, 'overlay', false, '[{"id": "175b82e9-0dce-429d-bb53-e123eff20a12.png", "alt": "مسدس ماء كهربائي أبيض وأصفر أمام علبته على سطح مبلل"}]'::jsonb),
    (21374, 'overlay', false, '[{"id": "09ded5ae-d9d8-4ccd-b203-af3d9358d28a.png", "alt": "طفل يرسم على طاولة سفر سوداء مثبتة على مقعد السيارة"}]'::jsonb),
    (14056, 'clean', false, '[{"id": "536fd802-1e96-45f6-bdf4-0f65ce34c7f0.jpg", "alt": "ماكينة آيس كريم فضية وسوداء"}, {"id": "757d23f0-c245-4230-bd25-63e05e166b0a.jpg", "alt": "أجزاء ماكينة الآيس كريم مفككة"}]'::jsonb),
    (17347, 'clean', false, '[{"id": "88c94cca-bba5-4752-a05b-a8bcc61ea4fa.jpg", "alt": "زرادية حمراء وسوداء وحولها الرؤوس على خلفية داكنة"}, {"id": "b2bd25f8-68f3-4648-8ddc-3a366bce8641.png", "alt": "زرادية تقص سلكًا معدنيًا سميكًا"}, {"id": "b8d99662-c5c9-4722-a571-92bf5a54d523.png", "alt": "تركيب رأس قابل للتبديل في مقبض الزرادية"}]'::jsonb),
    (19663, 'overlay', false, '[{"id": "a8bc986c-ccad-4ded-9e0e-0e4f19215388.jpg", "alt": "قناع النوم الأسود وامرأة نائمة ترتديه"}, {"id": "f1fa1aa5-4a9e-4af7-af07-87e8cbe50fb1.jpg", "alt": "أزرار التحكم في القناع عن قرب"}]'::jsonb)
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

-- pins iq
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (12424, 'overlay', false, '[{"id": "c995a37a-7e31-4f6d-9ecd-e3841a9b9fcf.png", "alt": "مكنسة يدوية لاسلكية سوداء وبنفسجية لتنظيف الأسرّة"}]'::jsonb),
    (14556, 'clean', false, '[{"id": "2ab66958-1049-408d-a983-a34578b21b38.jpg", "alt": "قدر كهربائي أبيض مفتوح فيه مأكولات بحرية وخضار"}]'::jsonb),
    (13859, 'clean', false, '[{"id": "855df2f8-2fe5-479a-a1ce-2f92dfdc47a8.jpg", "alt": "صاروخ كهربائي لاسلكي مع بطارية وشاحن وقرصي قطع"}]'::jsonb),
    (12137, 'overlay', true, '[{"id": "4a3220cf-be92-46a7-8c3a-fc39c6804257.jpg", "alt": "فرشاتان باللونين الأبيض والأزرق، إحداهما أطول، مع لقطتي استخدام"}, {"id": "206e7a05-0697-439f-b0ab-a8200663f89b.png", "alt": "يدان تمسكان فرشاة بذراع طويلة لتنظيف جدار الحمّام"}]'::jsonb),
    (10145, 'clean', false, '[{"id": "1c6ab6ea-df23-41a6-ac8b-fdf943e2f5be.png", "alt": "عبوة عازل مائي شفاف بيضاء"}]'::jsonb),
    (10713, 'overlay', false, '[{"id": "ee3a5b20-cca3-4fe8-ace2-6a7799897dfd.png", "alt": "جهاز مساج للرأس أبيض مع سلك USB"}, {"id": "8d8ecbf2-3d3a-4501-a19a-8b07a911f332.png", "alt": "يد تستخدم جهاز المساج على فروة الرأس"}]'::jsonb),
    (10806, 'clean', false, '[{"id": "3a19d5d7-0924-4057-9bdd-71aaf125dba7.png", "alt": "حامل هاتف أسود مثبّت على مرآة السيارة"}, {"id": "ac704d1f-8448-458a-a39a-2afb3c725371.png", "alt": "هاتف مثبّت في الحامل على مرآة السيارة"}]'::jsonb),
    (11938, 'clean', false, '[{"id": "fa8a854c-5868-47a9-a2e8-8d65014ebd14.jpg", "alt": "قطّاعة بطاطا معدنية وفيها حبة بطاطا"}, {"id": "13f2fdd7-c653-4599-a5fd-95a2a686ffb5.jpg", "alt": "قطّاعة بطاطا معدنية مع أصابع بطاطا وخيار"}]'::jsonb),
    (14216, 'overlay', false, '[{"id": "03574a4f-93a9-4776-b602-2ca2dd094ba7.png", "alt": "روبوت كلب مع جهاز التحكم والبطارية والكابل"}]'::jsonb),
    (14409, 'overlay', false, '[{"id": "7bd5fd55-dfa1-4992-a6fc-c6e027dbf223.jpeg", "alt": "قاعدة القفز الكهربائية الصفراء مع الحبل"}, {"id": "c7508f00-bb66-4ead-b27b-9caf093d5991.jpeg", "alt": "قاعدة القفز الصفراء ويد تمسك جهاز التحكم"}]'::jsonb),
    (18799, 'overlay', false, '[{"id": "cde4771e-c7a6-4708-ad0d-dd03f65deb2e.png", "alt": "علبة معجون التنظيف The Pink Stuff"}]'::jsonb),
    (22378, 'clean', false, '[{"id": "123030e3-fd48-4945-a6ca-fd0026221c71.png", "alt": "كشاف بـ12 عين LED مع لوح شمسي على العشب"}, {"id": "2d2581a0-5656-47ca-87e5-f7fe81677696.jpg", "alt": "الكشاف واللوح الشمسي مع جهاز التحكم"}]'::jsonb),
    (23149, 'overlay', false, '[{"id": "a7480442-ca21-45bf-8b89-a35d3e9e6ad6.jpg", "alt": "فرشاتا شعر بنفسجيتان بالرذاذ المائي"}]'::jsonb),
    (10315, 'overlay', false, '[{"id": "7f5f0fe9-82fc-4689-9b59-6e3f285257c1.png", "alt": "كاميرا أطفال زرقاء من الأمام والخلف على خلفية مرسومة"}]'::jsonb),
    (19069, 'overlay', true, '[{"id": "934f9cf4-cb4a-43eb-8849-657495b8dda3.png", "alt": "محضرة طعام سوداء مع خلاط ومطحنة وشفرات وأقراص تقطيع"}]'::jsonb)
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

-- Pairs held as possible look-alikes in these waves, compared picture by picture: different products.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select p.s, least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 23 Dec 2026 (session 20): different products', now()
  from (values ('sa',20175,20877), ('sa',22187,21699), ('sa',19830,19812), ('sa',21643,18372), ('sa',22397,16222), ('sa',21892,22269),
               ('sa',23164,12747), ('sa',20598,20599), ('sa',21953,22893), ('sa',12506,19612), ('sa',20219,21630), ('sa',22024,18843),
               ('sa',21617,21188), ('sa',21082,22015), ('sa',15855,23150), ('sa',21952,22652), ('iq',12424,16327), ('iq',22378,22379),
               ('iq',10806,10696), ('eg',20710,20961), ('eg',17347,21163), ('sa',15817,20332)) as p(s, x, y)
  join public.brain_listings a on a.store_code = p.s and a.taager_product_id = p.x
  join public.brain_listings b on b.store_code = p.s and b.taager_product_id = p.y
on conflict do nothing;

select public.brain_daily_rerun_all(now() + interval '2 minutes');
