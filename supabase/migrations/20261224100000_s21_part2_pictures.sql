-- Session 21 (24 Dec 2026): pictures and pages of the products published from Duet's part 2 and the new Egypt products,
-- each photo looked at (Taager's own photos, all 600 px).
-- 1. The steering-wheel cover: an older page said it is made of carbon fibre; the photos show a carbon look.
do $$
declare v_l uuid; c jsonb; r jsonb;
begin
  select b.listing_id, a.content into v_l, c
    from public.brain_listings b
    join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id)
   where b.store_code = 'eg' and b.taager_product_id = 5272;
  if v_l is not null then
    r := public.brain_revise_page_core('eg', v_l, c || $p${"title": "غطاء مقود السيارة بمظهر الكاربون من قطعتين", "benefit_line": "قبضة مريحة لا تنزلق، وحماية للمقود من التقشر والخدوش.", "subtitle": "قطعتان تُركّبان على جانبي المقود", "bullets": ["يحمي المقود من التقشر والخدوش وتغير اللون", "سطح مانع للانزلاق عند تعرق اليدين", "ملمس مريح في المسافات الطويلة", "سهل التركيب والفك للتنظيف"], "specs": [{"label": "العدد", "value": "قطعتان"}, {"label": "الأبعاد", "value": "33 × 6 سم"}, {"label": "المظهر", "value": "كاربون"}, {"label": "اللون", "value": "أسود"}], "in_box": ["قطعتان لغطاء المقود"], "how_to_use": ["نظّف المقود وجففه.", "ركّب كل قطعة على جانب من المقود واضغط عليها حتى تثبت.", "تأكّد من ثبات القطعتين قبل القيادة."], "description": "غطاء من قطعتين يغطي جانبي المقود حيث تمسك يداك أثناء القيادة، بمظهر كاربون أسود.\n\nيقلل أثر الحر والعرق على القبضة، وتفكه بسهولة عندما تريد تنظيفه.", "faq": [{"q": "كم قطعة في غطاء المقود؟", "a": "يتكون الغطاء من قطعتين، واحدة لكل جانب من المقود."}, {"q": "ما مقاس القطعة؟", "a": "مقاس القطعة 33 × 6 سم."}, {"q": "هل يمكن فكه وتنظيفه؟", "a": "نعم، تُفك القطعتان بسهولة للتنظيف ثم تعادان إلى مكانهما."}, {"q": "هل يغطي المقود كله؟", "a": "لا، يغطي الغطاء جانبي المقود فقط."}], "seo": {"title": "غطاء مقود السيارة بمظهر الكاربون من قطعتين", "meta_description": "غطاء مقود السيارة بمظهر الكاربون من قطعتين بمقاس 33 × 6 سم، مانع للانزلاق ويحمي المقود من التقشر والخدوش.", "keywords": ["غطاء مقود السيارة", "غطاء دركسيون", "غطاء مقود كاربون", "حماية المقود", "إكسسوارات السيارة", "غطاء مقود مانع للانزلاق", "steering wheel cover", "carbon steering wheel cover"], "slug": "carbon-look-steering-wheel-cover"}, "category": "car", "tags": ["السيارة", "مقود", "إكسسوارات السيارة"], "upsell_angle": "قطع حماية لأبواب السيارة"}$p$::jsonb);
    raise notice 's21 5272: %', r;
  end if;
end $$;

-- 2. Pictures. A product still missing from its order site is hidden by the nightly check, as usual.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('eg', 5184, 'clean', true, '[{"id": "16938a62-51f3-446e-b773-b7e716d685f9.jpg", "alt": "قطعتان بيضاوان طويلتان بمظهر الكاربون على سطح رمادي"}]'::jsonb),
    ('eg', 5272, 'clean', true, '[{"id": "cacfbaef-e782-460e-a6be-34f14de2000b.jpg", "alt": "قطعتا غطاء مقود سوداوان على خلفية داكنة"}, {"id": "b9e37961-0525-4bc5-9c7e-6c3b894aeb8a.jpg", "alt": "مقود سيارة عليه غطاء أسود بمظهر الكاربون"}, {"id": "bd25422d-2c3c-4243-9ee2-9081f142524a.jpg", "alt": "مقود أسود مغطى الجانبين داخل سيارة"}, {"id": "179af0e6-7a86-4c16-8ce1-02333ae445b1.jpg", "alt": "يد تركّب قطعة الغطاء على جانب المقود"}]'::jsonb),
    ('eg', 7040, 'clean', false, '[{"id": "2db521fb-e288-4b3b-b2d8-2b309ecfe76f.jpg", "alt": "مكبس قهوة على طاولة مع فناجين وكعك"}, {"id": "9592f635-75b2-4b0f-9047-594b216eb71b.jpg", "alt": "مكبس قهوة أسود بجانب حبوب البن"}]'::jsonb),
    ('eg', 7239, 'overlay', true, '[{"id": "06ab635a-1062-4142-839f-602b241d6c90.png", "alt": "جهاز غلق الأكياس وآلة اللف جنبًا إلى جنب"}, {"id": "33a8f7be-19bc-4b65-8ad8-4ad36f436e2c.png", "alt": "جهاز غلق أكياس أسود مع لحم في كيس"}]'::jsonb),
    ('eg', 7330, 'overlay', false, '[{"id": "a17596b1-1695-4fce-81a4-60a2c0e28022.jpg", "alt": "مصباح كروي أبيض بجانب علبته الخضراء"}]'::jsonb),
    ('eg', 7702, 'clean', false, '[{"id": "c90543f3-01a1-4566-90a2-d095181afab4.jpg", "alt": "أكياس شفافة مرصوصة وكيس فيه فواكه مجففة"}, {"id": "740fce81-14ac-4b43-9cf2-81eacefbcc89.jpg", "alt": "كيس شفاف مغلق فيه طماطم صغيرة"}, {"id": "374489cc-6030-4d2e-acac-acebc4867037.jpg", "alt": "صورة مقربة لنسيج كيس شفاف"}]'::jsonb),
    ('eg', 8151, 'clean', false, '[{"id": "fce995ad-1dee-481b-a1ce-fb85272814f9.jpg", "alt": "أنابيب حرارية ملونة وأسلاك مغلفة بها"}]'::jsonb),
    ('eg', 8776, 'overlay', false, '[{"id": "9059e917-9028-434d-98b6-68fc45877f55.png", "alt": "كشاف جداري مضيء إلى أعلى وأسفل مع عنوان"}]'::jsonb),
    ('eg', 9904, 'overlay', true, '[{"id": "6475c8da-dad8-4564-a243-579841ee3df8.png", "alt": "دعامتا ركبة زرقاوان وأخرى ملفوفة حول الركبة"}]'::jsonb),
    ('eg', 10224, 'overlay', false, '[{"id": "440fb5d2-5e38-4f78-975b-4c6a518077a9.jpg", "alt": "جهاز صعق الناموس رمادي ووردي على طاولة بيضاء"}]'::jsonb),
    ('eg', 10514, 'clean', false, '[{"id": "d62d3626-1329-4c15-8f19-8b522165445c.jpg", "alt": "جهاز أبيض بشريط ذهبي داخل ثلاجة"}, {"id": "33a855e9-b129-4d8c-b580-f5fc9084187a.jpg", "alt": "جهاز أبيض معلق داخل ثلاجة مليئة بالطعام"}, {"id": "fd1e099d-04b1-4ee0-bf96-fd603b8e7e6b.png", "alt": "جهاز أبيض في الثلاجة فوق البيض والخضراوات"}]'::jsonb),
    ('eg', 10517, 'overlay', false, '[{"id": "3f5edf97-d277-4df7-ac76-b5feca6c6535.jpg", "alt": "لعبة بط بدرج أزرق ومسار أصفر مع علبتها"}]'::jsonb),
    ('eg', 10601, 'clean', false, '[{"id": "9c2630df-d24a-4d59-941a-a5fc7bb6f614.jpg", "alt": "كشاف طولي أبيض بمصابيح LED بجانب علبته"}]'::jsonb),
    ('eg', 10676, 'overlay', false, '[{"id": "de2a1413-85c4-4792-9f44-aa757787a3ff.png", "alt": "كشاف أصفر بمقبض أسود مع صور صغيرة له"}]'::jsonb),
    ('eg', 12942, 'clean', true, '[{"id": "2d7ee023-ffbc-466b-b9d3-a7da6d3ce97c.png", "alt": "أربع شموع عاجية طويلة على شمعدانات سوداء"}]'::jsonb),
    ('eg', 9030, 'clean', false, '[{"id": "39808dd1-7b1a-4f77-97d4-87caa756ed80.jpg", "alt": "دفاية بيضاء دائرية بجانب علبتها الحمراء"}, {"id": "668148db-1d5a-44bd-af57-074a3f2ecbd2.jpg", "alt": "دفاية بيضاء دائرية بجانب علبتها"}]'::jsonb),
    ('eg', 9616, 'clean', false, '[{"id": "91054f1a-d3d8-4800-aabd-9d5c178b7817.jpg", "alt": "منشار كهربائي أسود صغير ببطارية على خلفية فاتحة"}]'::jsonb),
    ('eg', 12233, 'clean', false, '[{"id": "34279224-d05b-43fd-a73a-101c4c37ec24.jpg", "alt": "ستاند ملابس أسود فارغ بقضيبين ورف سفلي"}, {"id": "75faa725-1d13-4094-a64c-a00ea737235a.jpg", "alt": "ستاند أسود عليه جواكت وأحذية وسلال"}, {"id": "e17bdd8c-2e74-4fd3-a37e-0053e85be747.jpg", "alt": "ستاند أسود عليه قمصان وصناديق على الرف"}, {"id": "98b83d52-3233-4bb6-8df6-792678541fba.jpg", "alt": "ستاند ملابس بجانب أريكة في غرفة"}]'::jsonb),
    ('eg', 12829, 'clean', false, '[{"id": "604b922e-ea81-441b-9ef3-756147eab57b.png", "alt": "صانعة كريب سوداء بمقبض وبجانبها طبق صغير"}]'::jsonb),
    ('eg', 18790, 'clean', false, '[{"id": "9b63db57-c1bd-4b6a-8fd6-3810066e1fa9.jpg", "alt": "ماكينة حلاقة برتقالية صغيرة برأسين على خلفية بيضاء"}, {"id": "50f90768-68b5-489d-aba2-38295c9a9d10.jpg", "alt": "ماكينة حلاقة صغيرة بجانب عجلة حقيبة سفر"}, {"id": "d66efc0c-3813-4011-9bdd-518e26174aaa.jpg", "alt": "ماكينة حلاقة برتقالية وسط رذاذ الماء"}]'::jsonb),
    ('eg', 18857, 'overlay', true, '[{"id": "12218525-d0cf-4122-9b84-de2112d29fce.jpg", "alt": "مسدس الغسيل وملحقاته بجانب المكنسة المحمولة"}, {"id": "b22eac50-132c-43a7-ba82-d34fa138bfc0.png", "alt": "مسدس غسيل أسود مع حقيبته وملحقاته"}, {"id": "ac5ce097-d2e4-403a-a3cf-3bb732c37f9d.jpg", "alt": "مكنسة يدوية فضية على خلفية بيضاء"}]'::jsonb),
    ('eg', 19382, 'overlay', false, '[{"id": "154b010e-91fa-4942-b397-e0846d77efe3.jpg", "alt": "ستاند أسود بأربعة أدوار عليه أجهزة وأوانٍ"}]'::jsonb),
    ('eg', 1091, 'clean', false, '[{"id": "01MSSS99%203.png", "alt": "سماعة رقبة سوداء بسلك قصير وأزرار تحكم على خلفية بيضاء"}]'::jsonb),
    ('om', 11665, 'clean', false, '[{"id": "7310a62d-2f45-4798-9b3c-f589c14bdbf3.PNG", "alt": "ماكينة تلميع سوداء بمقبض وسلك ولاعة السيارة"}, {"id": "eb1bc6de-1dee-4a5a-ac5c-e672ef309f2f.PNG", "alt": "قرص التلميع الإسفنجي من الأسفل"}]'::jsonb)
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

-- 3. The black and the pink musical boxing pad are one product in two colours (Taager's own text says so): the black one,
--    which costs the customer more, is retired.
do $$
declare v_l uuid;
begin
  select listing_id into v_l from public.brain_listings
   where store_code = 'eg' and taager_product_id = 14135 and coalesce(paused->>'kind', '') <> 'retired';
  if v_l is not null then
    perform public.brain_retire_listing('eg', array[v_l], 'duplicate: the same musical boxing pad as product 14009 (pink) in another colour');
  end if;
end $$;

-- 4. Pairs the duplicate check names, compared picture by picture: different products.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select p.s, least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 24 Dec 2026 (session 21): different products', now()
  from (values ('eg',11178,10873), ('eg',10873,14685), ('eg',10875,19681), ('eg',7239,1200), ('eg',7702,1200), ('eg',12829,10667), ('eg',18857,16814)) as p(s, x, y)
  join public.brain_listings a on a.store_code = p.s and a.taager_product_id = p.x
  join public.brain_listings b on b.store_code = p.s and b.taager_product_id = p.y
on conflict do nothing;
