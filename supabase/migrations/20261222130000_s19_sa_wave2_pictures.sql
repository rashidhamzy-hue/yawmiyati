-- Session 19 (22 Dec 2026), Saudi step 3, wave 2: the lead picture of each new product, approved at full size by a helper and
-- again by the session (docs/handoff/JUDGE-BRIEF.md). The gallery keeps only the photo that was looked at.

do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (10480, '32b41dd0-715a-4477-82f0-a3d691602d0a.png', 'overlay', false, 'مروحة مكتب بيضاء بمشبك على طاولة خشبية'::text),
    (12394, '405b2398-9da9-49f4-976f-5cdef8d84e77.jpg', 'overlay', true, 'عمودان مضيئان بألوان متعددة مع علبة وأجهزة تحكم'::text),
    (13269, 'c8433e94-4c4a-48db-b9ba-8db79ab4f64d.png', 'overlay', false, 'عبوة سيروم بقطارة وسط شرائح الحمضيات'::text),
    (13967, '1aad7f84-407c-48ea-aa89-b53200639245.jpg', 'overlay', false, 'لعبة XO صفراء محمولة وبجانبها علبتها'::text),
    (15966, '06b91397-c92f-47fe-8db0-8cfc2b74c26b.jpg', 'clean', false, 'ميزان أسود بجانبه هاتف يعرض التطبيق'::text),
    (19948, '3ee3abce-1c31-4b32-b7b5-aa39a8229e06.jpg', 'clean', true, 'خمسة سكاكين سوداء منقطة وقشارة'::text),
    (21430, '033b1d93-afc8-4d28-82ed-7dd50da3e54c.png', 'overlay', false, 'مطحنة فضية مع سلك وغطاء وحولها حبوب ومكسرات'::text),
    (21733, '02ca66bc-e9e3-4cc4-9d67-a38cbbd51890.png', 'overlay', false, 'موزع صابون جداري بخزانين وسائل أزرق وأخضر'::text),
    (23089, 'e62bf347-a134-431e-8fd8-1dd113007142.jpg', 'overlay', false, 'مدفأة كوارتز بيضاء على عجلات'::text),
    (11197, '2ee66b5f-8f08-44cd-b729-616106f61f9a.png', 'overlay', true, 'كماشة بمقبض أحمر وأسود وأربعة رؤوس منفصلة'::text),
    (12440, 'd149bd66-a5be-450f-8e78-c19e03de82b8.jpg', 'overlay', true, 'ماسكتان صفراوان على شكل بطة على الرخام'::text),
    (13305, '9acce11c-ba18-4317-8cdb-dea813f96bb9.jpg', 'clean', false, 'حامل ملابس أسود برفوف وعلّاقات جانبية مليء بالأغراض'::text),
    (14096, '675892ea-6f04-4d13-97d8-de5a662cb37c.jpg', 'clean', false, 'مضرب صاعق أبيض واقف على قاعدة شحن'::text),
    (14549, 'c25455d6-1fe3-4995-bf46-9615d8fdcb41.jpg', 'clean', false, 'فرشاة شعر فيروزية على طاولة في الحمام'::text),
    (16144, 'edd495f6-2edb-4585-9203-6d576c6faa6a.png', 'overlay', false, 'مروحة خضراء صغيرة بمشبك وسط أغراض يومية'::text),
    (18125, 'd7d516be-bd98-451a-8545-17694f4b2849.jpg', 'clean', false, 'مدفأة خشبية على شكل طاولة بعجلات'::text),
    (19428, 'bb6a916c-1618-40b7-93ac-7fa9eca84c70.jpg', 'overlay', false, 'سماعة أذن سوداء بذراع ميكروفون وصورة استخدامها'::text),
    (20277, 'aea5d517-cb86-4a62-ae5b-c75e65d95bb4.png', 'overlay', false, 'عبوة زيت اختراق مع غطاء وأنبوب رش أحمر'::text),
    (21806, 'f28af5b6-190a-4b84-affc-54ffd972d749.png', 'overlay', false, 'ستة مشابك أسلاك مغناطيسية بيضاء مع لاصقات'::text),
    (22581, '2004b1b3-aab9-4bf9-95f4-fc96462f40d9.png', 'overlay', false, 'علبة وسائد امتصاص العرق بجانبها وسادتان'::text),
    (6277, '9228fa07-0c37-433e-9642-b9560af4d984.png', 'overlay', false, 'بخاخ برتقالي لتقشير القدمين مع نص دعائي'::text),
    (11233, '7c053c52-ace6-4528-9601-c118cbc2b4e7.png', 'overlay', false, 'جهاز تنظيف بالبخار أصفر وأسود بفوهة طويلة أمام أريكة'::text),
    (12676, '7895e256-490a-49e0-88e3-99a067f02acc.jpg', 'overlay', false, 'منظم مغناطيسي أبيض على ثلاجة مع أجزائه المنفصلة'::text),
    (13331, 'e850d5ce-4b24-4be6-81d7-f63c945a4bef.jpg', 'overlay', false, 'كيس تجفيف معلق موصول بجهاز هواء ساخن وسلك'::text),
    (14104, 'b13a5616-46bd-4d5b-8c38-35d7ff7fdf7e.jpg', 'overlay', false, 'مكواة بخار يدوية كحلية وبيضاء على طاولة كي'::text),
    (14562, 'd85afc5f-80be-4a63-b723-0429be1d33fb.png', 'overlay', false, 'دمية جرو بنية ناعمة بأسهم توضح حركتها'::text),
    (17037, '24d2cefb-dbc5-4d21-b4c1-0cbbeac0493f.png', 'overlay', false, 'مجفف أحذية أبيض بذراعين مع علبته وكتيب'::text),
    (18266, '41c48156-29aa-4b76-bb66-2b7484a62033.png', 'overlay', false, 'لعبة موزع ماء وردية مع قارورة وكوب وورقة تعليمات'::text),
    (19429, 'fbf543b9-ce6a-4738-a7ca-16a867a25121.jpg', 'overlay', false, 'سلك شحن مضفر أسود بموصل USB-C وحامل هاتف'::text),
    (20370, '464b3d09-b223-476d-8463-ed84023b9e39.jpg', 'clean', false, 'مروحة برجية بيضاء على قاعدة دائرية مع سلك وكتيب'::text),
    (21510, '31c4d839-a14d-4997-9db7-1e9f5747f495.png', 'overlay', false, 'موجه هواء أبيض للمكيف بذراعي تعليق ومقاساته'::text),
    (22655, '2934e031-4a32-48a6-b8bf-4b17aef8c3ef.png', 'overlay', false, 'علبة 10 لصقات للجبهة ولصقة صفراء منحنية في غلافها'::text),
    (23140, '47f2e3f7-96c3-4e55-90c0-fcec60f60c58.jpg', 'overlay', false, 'مصباح سماعة أبيض مع جهاز تحكم وقاعدتين وعلبته'::text),
    (6854, 'b0f26fe5-5404-427e-ae0d-0a9b1e679143.PNG', 'clean', false, 'مقشرة فاكهة خضراء بذراع تقشر تفاحة على قاعدتها'::text),
    (11254, 'd499bb6c-9aac-4044-b3f8-461119c7e64a.jpg', 'overlay', true, 'طاولة رمادية قابلة للطي مع 4 مقاعد ملحقة'::text),
    (12764, 'd974a1a6-f6ab-4170-91ed-93cc0c95716c.jpg', 'clean', false, 'منظم خشبي بني على طاولة يحمل هاتفًا وساعة ونظارة'::text),
    (13392, 'ba6ed528-0525-4395-b323-4292acb1c0f0.jpg', 'overlay', false, 'فرشاة تدليك كهربائية بنفسجية برؤوس معدنية'::text),
    (14123, '4246df1a-c9ca-4d60-86ce-702bc1c5b3fe.jpg', 'overlay', false, 'مجفف شعر أسود بلمسات ذهبية مع رأس تركيز'::text),
    (14578, '5c48ee56-9fde-495e-9818-9bf1a5fe7802.png', 'overlay', false, 'مكيف صحراوي أبيض بعجلات مع عبوتي تبريد زرقاوين'::text),
    (17250, '70e9fd89-d35c-4c93-8d77-7a9a513e52f4.png', 'overlay', false, 'عبوة مزيل بقع بأسطوانة دوارة سعة 50 مل'::text),
    (18611, '67d39c98-d881-444f-b280-797fabee2cc5.jpg', 'overlay', false, 'حامل معدني رمادي قابل للطي بأذرع متقاطعة وقرص دائري'::text),
    (20657, '2cfeb6e0-caf6-4ace-84f0-109f4abc6904.jpg', 'clean', false, 'كرة نطاطة برتقالية بتجاويف سوداء'::text),
    (21626, 'cadcd5bc-1204-4517-bb5a-1d306ad78151.png', 'overlay', false, 'موقد غاز قابل للطي مفتوح وعليه قدر فوق لهب'::text),
    (21997, '5a46bf4e-4f74-441d-ac5b-248d83723e04.jpg', 'overlay', true, 'حاجز زيت حول مقلاة وعلبة مناشف وعبوتا أغطية طعام'::text),
    (22741, '0dccbd0f-830e-4f6a-87bc-4cb091a94fc2.png', 'overlay', false, 'موقد غاز أسود بأربع أرجل معدنية وشعلة واحدة'::text),
    (23150, 'aa9842e3-c0cb-4fdc-8551-a0f18089eb23.jpg', 'overlay', false, 'خزانة أحذية قماشية رمادية بأرفف وغطاء أمامي مرفوع'::text),
    (6856, '38c8a367-960d-4611-a8ab-dcf14131bcf8.png', 'overlay', false, 'قارورة زيت أرجان بنية بغطاء ذهبي مع علبتها'::text),
    (12203, '90abded7-c8b7-418b-9052-3a55274146e7.jpg', 'overlay', false, 'محاكي شاشة HDMI أسود بأطراف ذهبية وكتابة 4K.'::text),
    (12783, '337e2c5a-8013-4d36-acc8-38ec13043919.jpg', 'overlay', false, 'مرحاض تخييم أسود مفتوح الغطاء مع حامل مناديل جانبي.'::text),
    (13482, '4f4e875d-3ed6-4dd8-ae8b-d10addc8fc53.jpg', 'overlay', false, 'مكنسة سوداء بعجلات مع خرطوم وأنبوب ورأس للأرضيات.'::text),
    (14316, '2e9784ea-48d4-4c0b-a252-b5bf423e98ad.jpg', 'overlay', false, 'حامل مغناطيسي أسود بشاحن مع حلقتين وأشرطة وسلك.'::text),
    (14805, 'ebbd85aa-d1dc-4247-9d57-bcba1a55e44a.jpg', 'overlay', true, 'طقم شبكة ومضربين أخضر وبرتقالي وريشات وكرات وحقيبة.'::text),
    (17706, 'e64963d0-72af-44b7-82bd-2dea0fa3379d.jpg', 'overlay', false, 'حامل هاتف آلي أسود يحمل هاتفًا أثناء التصوير.'::text),
    (18694, 'd5928690-9949-4e9c-bbc9-19e0945538de.png', 'overlay', false, 'كرة زهرية مغلقة ونفسها مفتوحة كطبق طائر.'::text),
    (20708, 'f9c53de6-a13d-402a-9312-51c3c8ecff61.jpg', 'overlay', false, 'خزانة من 10 أدوار بأبواب بنية مفتوحة وعجلات.'::text),
    (21644, '5a985bc7-734d-4f58-b043-308a9866742c.png', 'overlay', false, 'مقبس حائط أبيض يخرج منه سلك شحن يشحن هاتفًا.'::text),
    (22908, '0e78111e-644a-4ecf-91ce-d7314689d619.png', 'overlay', false, 'حامل هاتف معدني قابل للطي برأس مغناطيسي دائري.'::text),
    (23151, 'fa362e7a-3344-4554-9fe8-c61744a6f8fc.jpg', 'overlay', false, 'وعاء تقطيع شفاف بغطاء وذراع تدوير وشفرة بجانبه.'::text),
    (6977, '459fb095-6c94-4c5c-acf7-b4eea3b7e6c9.png', 'overlay', false, 'مكنسة روبوت سوداء من كراون من الأعلى.'::text),
    (12317, '1b55ca68-b2f2-41d4-bbf7-9c934a89adcb.jpg', 'clean', true, 'منظمان معلقان بجيوب شفافة فيهما حقائب داخل خزانة.'::text),
    (12837, 'd5224cb5-1d7b-45b1-b95b-fd659b6f89a0.png', 'overlay', false, 'جهاز أبيض برأس أحمر في يد أمام مرآة.'::text),
    (14325, 'fb877248-93ea-4a88-a575-ca1318f525a0.jpg', 'overlay', false, 'حامل تلفاز أسود بأذرع وقضبان ومسامير ومفتاح ربط.'::text),
    (15303, '39b02bca-ca0a-4c8d-8284-c0b7d7f7cb19.jpg', 'overlay', false, 'رف حمام شفاف بكأسي شفط.'::text),
    (17791, '52872518-933a-49a6-a43c-e34a9f686a62.jpg', 'clean', true, 'علبة وعبوات شامبو وبلسم وزيت وماسك الباتانا.'::text),
    (18987, '6f471c41-713a-4131-89d5-6a18b0ef99fb.jpg', 'clean', true, 'ست عبوات وعلب ذهبية بيضاء من منتجات الكولاجين.'::text),
    (20815, 'cebbaf6a-8fda-4377-93d2-690f1d8e28e2.jpg', 'overlay', false, 'محتويات المجموعة: مضخة ومحول وخراطيم وفوهات رذاذ.'::text),
    (21710, 'fe31d6a8-ef03-400a-9a61-d1fb9f7aca18.png', 'overlay', true, 'ثلاثة منظمات أسلاك سوداء تحمل أسلاكًا وقابسًا مع العلبة.'::text),
    (22313, '97b5d8b2-d340-45a8-bc40-07f6416407f5.png', 'overlay', false, 'مجفف طعام أبيض بخمس صوانٍ مملوءة بالطعام.'::text),
    (23154, 'ff94145e-8124-4231-9d90-2b2361af7cb5.jpg', 'overlay', false, 'كرسي قابل للطي بقماش سدو أسود على الأرض في مخيم.'::text),
    (7962, '695fd545-6e3f-49ea-b8ab-aa0844941449.jpg', 'overlay', false, 'مروحة بيضاء بخزان ماء وسلك USB ورذاذ.'::text),
    (12334, '7b427fa8-499a-4898-8c5f-76a9db3e724f.png', 'overlay', false, 'أنبوب مصحح لون الأسنان البنفسجي مع غطائه وعلبته'::text),
    (13009, 'b4667ea3-d667-49f2-af85-139fdeb54200.jpg', 'clean', false, 'حافظة حاسوب فاتحة مفتوحة مع قاعدة شحن عليها ثلاثة أجهزة'::text),
    (13565, '80a6e9d6-e15b-4dbf-8404-4d6a730bd9a0.png', 'overlay', false, 'فرشاة حمراء بإسفنجة لتنظيف زجاج السيارة'::text),
    (14332, 'b533f6ae-6673-40cb-aec9-68c25d56972f.jpg', 'clean', false, 'حامل ملابس أسود للزاوية برفين وملابس معلقة'::text),
    (15420, '07d21dec-7aad-43f7-88be-761dff680aee.jpg', 'overlay', false, 'لوحة رسم مغناطيسية حمراء بقلم وكرات ملونة'::text),
    (17871, '3d67f86c-d182-4f3c-aa85-20c3b44025f0.jpg', 'overlay', false, 'كرسي رحلات بيج قابل للطي بهيكل معدني أسود'::text),
    (19105, '9bd4248b-6e63-4ecd-9003-ea0cb68eab02.jpg', 'overlay', false, 'أنبوب كريم العين برأس كروي بجانب شخص يضع الكريم'::text),
    (19839, '763de395-4aec-47c3-9145-66f489ee3f2a.jpg', 'clean', false, 'طاولة كي مطوية بحامل مكواة مع قطع التعليق'::text),
    (20894, '39afa101-ee6a-41b8-b6d5-1997777d0429.jpg', 'overlay', true, 'فرن مع صانعة قهوة وخلاط يدوي وملحقاته على طاولة المطبخ'::text),
    (21717, '48f8b37d-7234-4e6d-a5a0-66bbbb8c230a.png', 'overlay', false, 'ليفة سيليكون زرقاء طويلة بمقبضين على سطح داكن'::text),
    (22316, '965b941e-30c4-49ec-a49e-059d276aeb40.png', 'overlay', true, 'سبع أدوات سوداء لتصفيف الشعر وصبغه'::text),
    (22969, '656fc408-43b6-43ce-a0b4-96ee45f65ea8.jpg', 'overlay', false, 'ممسحة إسفنجية رمادية بيضاء بجانب علبتها'::text),
    (8898, 'a99945fb-0526-413e-9788-1f53550c14db.jpg', 'overlay', false, 'لوحة مفاتيح لاسلكية صغيرة بيضاء بأزرار فاتحة'::text),
    (12393, 'de818d8b-d754-4f6e-9187-944d96c0a5bd.png', 'overlay', true, 'مكبر صوت أبيض بشكل مشغل أسطوانات مع ميكروفون'::text),
    (13149, '77d8b1b3-1f55-408b-947d-bb85b83fc1a1.png', 'overlay', true, 'منظم بهارات أبيض بدرج وست علب شفافة'::text),
    (13875, '20507d43-91a9-4512-b947-383ca23b51ba.jpg', 'overlay', false, 'كتاب تعليمي إلكتروني ملون برسم طفلين ومسجد'::text),
    (14340, '9781c976-c92c-44aa-8e90-7e50b9badef8.jpg', 'overlay', false, 'مشط فرد شعر لاسلكي أبيض بشاشة في يد'::text),
    (15922, '114d2440-212b-4ff2-9370-3a93009751c8.jpg', 'clean', false, 'قارب أحمر وجهاز تحكم وبطارية وسلك وقطع غيار'::text),
    (19298, '1fb46794-eed8-4fe7-b0da-ef912c55c057.jpg', 'overlay', false, 'نظارة بعدسات منشورية وشخص مستلقٍ يقرأ بها'::text),
    (21382, '3354a0a4-b646-4c13-b17e-db7ef3ed796f.png', 'overlay', true, 'ثلاث علاقات ملابس بفتحات: زهرية وخضراء وزرقاء'::text),
    (21727, '9164d0ad-5a5f-49fe-9ad5-73ab2af47fd2.png', 'overlay', false, 'حاجز سيليكون أبيض بنقوش أشجار مع مقاساته'::text),
    (23081, 'c9871f68-0e13-4f14-8136-f511a5afe0cd.jpg', 'overlay', false, 'مدفأة كهربائية خضراء وسوداء بأربعة أنابيب كوارتز'::text),
    (23174, '9e118743-bc4f-4858-82c1-6a9c6f145a38.jpg', 'overlay', false, 'قفاز رمادي بحافة سوداء لإزالة الوبر على طاولة'::text),
    (9635, 'ae8ac58e-2ed6-49b0-8d5d-01709102484f.png', 'overlay', false, 'خلاط أزرق فاتح بإبريق شفاف ومطحنة وملعقة'::text)
  ) as t(pid, lead, kind, bundle, alt) loop
    update public.brain_listings b
       set media = jsonb_build_array(coalesce(
                     (select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1),
                     jsonb_build_object('id', r.lead, 'alt', r.alt))),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s19', jsonb_build_object('rule', 'fill-week rule 2 (owner, 20 Dec 2026), session 19',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.bundle then jsonb_build_object('bundle_picture_ok', r.lead) else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'sa' and b.taager_product_id = r.pid and coalesce(b.paused->>'kind','') <> 'retired'
       and (r.alt is not null or exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead));
    get diagnostics n = row_count;
    if n = 0 then raise notice 's19 sa: product % not updated', r.pid; end if;
    done := done + n;
  end loop;
  raise notice 's19 sa pictures: % listings', done;
end $$;

select public.brain_daily_rerun('sa');
