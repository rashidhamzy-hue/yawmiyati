-- Session 20 (23 Dec 2026): the pictures a session looked at for Saudi Arabia's first pass
-- (42 products: section, gallery and main picture; overlay leads come on sale here).
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (12704, 'clean', false, '[{"id": "edee4c03-8230-4155-9588-cb7f89b51261.png", "alt": "روبوت فضي وأسود بعجلات متعددة وعينين مضيئتين"}]'::jsonb),
    (12818, 'clean', false, '[{"id": "f1dbc158-ed54-4731-9c2f-973591633b5a.jpg", "alt": "لوح كهربائي بعجلتين ونقشة زرقاء وبرتقالية"}, {"id": "9aa00ab6-7dcb-48db-9440-eecd6bf5d52d.jpg", "alt": "اللوح الكهربائي من الجهة السفلية"}, {"id": "b164451e-87f1-43a7-b950-0cb5b9cdaf61.jpg", "alt": "اللوح الكهربائي من الجانب مع عجلة كبيرة"}]'::jsonb),
    (13491, 'clean', true, '[{"id": "427f0624-4edd-431f-8710-117d52df520a.png", "alt": "سيارة طرق وعرة سوداء مع جهاز تحكم وكابل شحن"}]'::jsonb),
    (14172, 'overlay', false, '[{"id": "877abd5e-f8ba-4764-b67e-41433757f3e8.jpg", "alt": "سماعة ألعاب سوداء وزرقاء بميكروفون طويل"}]'::jsonb),
    (14211, 'clean', true, '[{"id": "8936903a-17a2-496a-815d-c13834d53292.jpg", "alt": "مروحة عرض سوداء مع محول وجهاز تحكم ومسامير"}]'::jsonb),
    (14465, 'overlay', true, '[{"id": "7331bca1-d8f7-4ac5-8aab-9ae3be054805.png", "alt": "مصباح شعلة أسود مضيء بين الحصى والنباتات"}]'::jsonb),
    (19173, 'clean', false, '[{"id": "187e059a-008f-4189-b63c-6a927d57f4d0.jpg", "alt": "طابعة Epson سوداء على قاعدة فاتحة"}]'::jsonb),
    (21044, 'clean', true, '[{"id": "beea62b9-9409-4314-8734-1d9516aab8ef.jpg", "alt": "أربعة مصابيح صغيرة مع جهاز تحكم وكابل ولواصق وأربطة"}]'::jsonb),
    (22103, 'clean', true, '[{"id": "5c275e6a-f760-409a-bc76-8816d2d42a08.png", "alt": "رف أسود مع علبته وقاعدتين وغراء ومسامير وملصقات"}]'::jsonb),
    (22342, 'overlay', true, '[{"id": "87c2e975-75a6-46be-8268-a311fb1468b3.png", "alt": "ثماني قطع ملونة أمام علبة ألوان الشعر"}]'::jsonb),
    (22610, 'overlay', false, '[{"id": "be4740e3-0b8c-4d05-aa9c-d50a8911ff04.png", "alt": "جهاز أبيض لقص الأظافر مع غطاء وكابل ودليل"}]'::jsonb),
    (13684, 'clean', false, '[{"id": "26e97cab-f5dd-4780-a46d-ea6d2d053589.jpg", "alt": "عبوة صبغة سوداء يعلوها مشط بجانب علبتها"}]'::jsonb),
    (18890, 'clean', false, '[{"id": "a5c94c79-af67-464b-9af5-b51e9be4a8e6.jpg", "alt": "أنبوب كريم أبيض ووردي خلفه لمسة من الكريم"}]'::jsonb),
    (23067, 'overlay', true, '[{"id": "adc37c3b-16f3-4c31-bf59-7ba2ab3cacc5.png", "alt": "جهاز فضي لإزالة الشعر مع غطائه وملحقاته وعلبته"}]'::jsonb),
    (23210, 'overlay', false, '[{"id": "ef58e173-6f3a-4588-9c84-a1de07c3153e.jpg", "alt": "علاقة بيضاء مفتوحة على جدار أبيض"}]'::jsonb),
    (23256, 'overlay', false, '[{"id": "a5d16215-dd9b-4b6d-b04a-88e5d40cc288.jpg", "alt": "كشاف برتقالي مضاء فوق صندوق خشبي ليلًا"}]'::jsonb),
    (23257, 'overlay', true, '[{"id": "ca533c28-6e6b-41cf-b00f-abf2befc6e0b.jpg", "alt": "بخاخ إزالة الشعر يرش وبجانبه الأداة والغطاء"}]'::jsonb),
    (23261, 'clean', false, '[{"id": "4e907596-f999-4201-bb9b-644a3926e986.jpg", "alt": "فانوس تخييم مضاء بمقبض على طاولة خشبية"}]'::jsonb),
    (11051, 'clean', false, '[{"id": "b6a4825f-ef86-4d53-940a-e471c5e61e43.jpeg", "alt": "مروحة DENX البيضاء واقفة على طاولة مع سلكها"}]'::jsonb),
    (14477, 'clean', true, '[{"id": "42782c64-e893-4a4a-b59c-a5b07c7675c7.jpg", "alt": "جهاز التدليك الأسود مع رؤوسه وسلك الشحن داخل علبته"}]'::jsonb),
    (20834, 'clean', true, '[{"id": "123c2eeb-e0d5-4033-bb70-626061ac3b22.jpg", "alt": "محوّل طاقة أسود مع سلك الكهرباء ورؤوس التوصيل"}, {"id": "e8e6bf64-df4f-49ba-9281-2acc025394e4.jpg", "alt": "محوّل الطاقة وملحقاته أمام علبته الصفراء والسوداء"}]'::jsonb),
    (21896, 'clean', false, '[{"id": "b2a9a65f-ffff-4d2f-bb37-ff829bc8ecc2.jpg", "alt": "موزّع ماء أبيض وذهبي مع سلكه على خلفية رمادية"}]'::jsonb),
    (23208, 'overlay', true, '[{"id": "6a4d35d1-d26f-4807-835e-782f5dbb2b63.jpg", "alt": "وعاء شفاف بغطاء ومكبس أبيض بأربع فتحات"}]'::jsonb),
    (23237, 'overlay', false, '[{"id": "3682bee4-624e-48f4-9da1-0dbe272a7fb4.jpg", "alt": "جهاز أبيض بشاشة سوداء تعرض قراءات الهواء"}]'::jsonb),
    (9591, 'clean', false, '[{"id": "6aa6a147-aaad-4d01-b35c-9cc7446c25b0.jpg", "alt": "كرسي أخضر قابل للطي مع طاولة جانبية رمادية"}]'::jsonb),
    (10888, 'overlay', false, '[{"id": "8c06b23b-0cb7-4c80-826f-ff43ed1292e5.png", "alt": "مروحة رذاذ بيضاء بمروحتين مع خط يوضح ارتفاعها"}]'::jsonb),
    (13493, 'clean', false, '[{"id": "36a2c0aa-a14d-4d61-ac95-932bbae5674d.jpg", "alt": "مبخرة سوداء مع جهاز التحكم على خلفية رمادية"}]'::jsonb),
    (14239, 'clean', true, '[{"id": "2944cf8f-e99b-4571-8416-5e08dcb2aff8.jpg", "alt": "جهاز الإنذار الأحمر مع علبته وبراغي التثبيت"}]'::jsonb),
    (17625, 'clean', false, '[{"id": "3d815d9b-dfb4-4d8b-9223-496c510144e1.jpg", "alt": "كيس ماء بيج بمقبض أسود وصنبور سفلي"}, {"id": "3c28548d-6966-4550-8245-98107eb0e60b.jpg", "alt": "كيس الماء مطوي داخل غلافه الشفاف"}]'::jsonb),
    (18305, 'clean', false, '[{"id": "454e6754-0eac-493d-bf65-028dee7b3cf6.jpg", "alt": "غرفة تغيير ملابس زرقاء أسطوانية على خلفية بيضاء"}]'::jsonb),
    (20581, 'clean', false, '[{"id": "f72d48fe-4b43-4ce8-bfea-bdf9f1f1ea9c.jpg", "alt": "مكتب أسود على شكل حرف L مع رف علوي"}, {"id": "8ae756b0-c7ba-4428-a886-ab13dbfb5e8c.jpg", "alt": "المكتب الأسود من الجهة الأخرى على خلفية رمادية"}]'::jsonb),
    (21061, 'overlay', true, '[{"id": "782c00b5-4b99-4630-b85a-1c7a3d6e9608.jpg", "alt": "المروحة السوداء مع بطاريتين وشاحن وكتابة"}, {"id": "3a4dbe49-ae5f-412e-92fc-dc5140b84b19.jpg", "alt": "مروحة سوداء بشبك حماية على خلفية فاتحة"}]'::jsonb),
    (21833, 'overlay', false, '[{"id": "986349d4-2e4f-4602-a1a0-f823d97de8e7.png", "alt": "كرسي أخضر بحامل أكواب مع رسوم توضيحية"}]'::jsonb),
    (22240, 'clean', true, '[{"id": "1b831e41-a435-4ec5-b283-105b4d97cd03.png", "alt": "مصباح إسقاط أبيض مع لوحة فيها 12 شريحة"}]'::jsonb),
    (23085, 'overlay', false, '[{"id": "889d6b61-89ee-4067-82ad-a6b2d6d723e3.jpg", "alt": "كشاف سداسي مضيء وخلفه خيمة يزينها حبل إضاءة"}]'::jsonb),
    (15543, 'overlay', true, '[{"id": "f938d71e-0313-4203-ac77-736c465f04ef.jpg", "alt": "مشطان حراريان ذهبيان بمقبضين أسودين لفرد الشعر"}]'::jsonb),
    (15789, 'clean', true, '[{"id": "d7d20000-dce1-4214-a0ee-f6799c73ea7f.jpg", "alt": "ماكينة قص شعر كيمي سوداء مع أمشاط التوجيه والفرشاة والعلبة"}]'::jsonb),
    (19911, 'clean', false, '[{"id": "51cf9127-1cb0-4958-9c02-b85b823a009c.jpg", "alt": "ساعة أذان الحرمين الدائرية بشاشتين رقميتين"}]'::jsonb),
    (20000, 'clean', false, '[{"id": "57418267-b214-484c-9a8c-5a330c286b68.jpg", "alt": "صانعة ثلج DLC سوداء مع سلة الثلج والمغرفة والعلبة"}]'::jsonb),
    (20706, 'clean', true, '[{"id": "9b66d3e5-43eb-46fc-aff4-7ee76b9ba8a0.jpg", "alt": "خزانتا تخزين من 4 أدوار مركّبتان فوق بعضهما بثمانية أدوار"}]'::jsonb),
    (21434, 'overlay', true, '[{"id": "13407b33-0022-4f7e-a874-75f7d9cb7fa5.png", "alt": "عبوتان من كريم فيتامين سي للوجه ومحيط العين"}]'::jsonb),
    (22627, 'overlay', true, '[{"id": "9d8524a6-5fd2-4202-a35e-d14f7cd5b648.png", "alt": "فرشاة تصفيف كهربائية زهرية مع مشط قص الشعر وغطاءين شفافين"}]'::jsonb)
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
