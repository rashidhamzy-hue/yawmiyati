-- Session 14 (13 Dec 2026), facts check of a random sample of 100 live products and the follow-up sweeps.
--  1. The picture hides of 20261216110000 kept the old approval (extras.main_picture_ok = the failing picture), so a
--     later un-pause would have passed the un-pause guard with that picture. The approval of every product hidden for
--     its main picture is removed when it is still the hidden first picture.
--  2. A bundle's main picture must show the whole bundle (the right count). store_picture_check now counts a shown
--     bundle of 2+ pieces whose first picture no session approved for the count (extras.bundle_picture_ok) as
--     unapproved. Five shown bundles fail: one piece shown for two or three (knee massager x2, hair cream x2,
--     foundation stick x2, Al Mashat oil x3) or a set whose second item is missing (lice comb without its shampoo,
--     folding washer without its peeler). No supplier photo shows the whole bundle on a plain background: hidden.
--     Four bundles pass by eye: the 7-drawer cabinet (two stacked units shown), 10 packs of wall panels (the stack
--     shown) and two stylers sold with a gift box (the box is packaging).
--  3. Oman's hand cream x2 (57e31099) came on the store when its single twin was hidden today; its first picture is a
--     hand around the tube. Hidden. Oman's frozen-fruit ice-cream maker shows two machines for one: the single-machine
--     supplier photo 18bdba9b becomes its main picture.
--  4. Never sold (CLAUDE.md section 3), retired: three Dyson Airwrap look-alike stylers (grey and fuchsia barrel and
--     attachments; sa, iq, eg), a cervical-spine traction pillow (a medical device), an intimate wash sold as
--     anti-fungal and anti-itching, and an oil sold for skin lightening and melasma.
--  5. Facts on three pages: the UAE «ماكينة كبة» is Taager's louqaimat maker («صانع اللقم», the same machine as Saudi's);
--     the Saudi DENX cooler claimed «3 في 1» and humidifying, which Taager's data does not say; Iraq's breath drops
--     claimed an antibacterial effect and freshness «طوال اليوم».
do $$
declare r record; c jsonb; n integer; hidden integer := 0; retired integer := 0; revised integer := 0; failed integer := 0;
begin
  -- 1. stale approvals on picture hides
  update public.brain_listings b set extras = b.extras - 'main_picture_ok', updated_at = now()
   where b.paused->>'kind' = 'main_picture' and b.extras->>'main_picture_ok' = b.media->0->>'id';

  -- 2 and 3. hidden for the main picture (count, or a hand in the picture)
  for r in select * from (values
      ('sa', '639a02ec-7e36-49fd-8357-31de4f75eba7', '721df34f-bcb6-4357-b5f4-66810cab2934.webp', 'count: the title sells two knee massagers, the picture shows one'),
      ('sa', '3899b178-d891-425d-a9c3-9b0b83141146', '27d6bda3-caf3-4dfb-b9b5-22382a103aea.webp', 'count: the set is a lice comb with a selenium shampoo, the picture shows the comb alone'),
      ('sa', '89bd03d2-5963-45ce-aafe-e0165bebb54d', 'c79d08cb-7690-477b-b382-ee7b0114d7c8.jpg', 'count: the title sells two foundation sticks, the picture shows one with its box'),
      ('sa', '9dc0ccaa-1834-4118-8d68-4d67657fc9d0', 'f11d00fa-e570-4a95-8e7b-57ea61a47829.jpg', 'count: the title sells three bottles of Al Mashat oil, the picture shows one'),
      ('iq', 'cbd659fa-97be-4b40-b75c-78c403a8d98a', 'e6329218-09ae-4eb3-b977-399f2593c672.jpg', 'count: the title sells two hair creams, the picture shows one box and one tube'),
      ('iq', 'c89be213-26cc-4f02-b3fa-6937cf4ffba1', 'aef58f10-4fd1-48e3-9054-4ade0a5aaa07.jpg', 'count: the offer is a folding washer with a peeler, the picture shows the washer alone'),
      ('om', '57e31099-dfd1-41b3-aa31-5f5613e9085d', '4782920f-216c-44b1-ba2f-a0ceb7c23606.jpg', 'hand: a hand around the tube, and one tube for a pack of two')
    ) as t(store, listing, first_id, note) loop
    update public.brain_listings b
       set paused = jsonb_build_object('by', 'brain', 'kind', 'main_picture', 'at', now(), 'rejudged', 'session-14',
             'reason', 'Session 14, main picture judged at full size: ' || r.note || '; no supplier photo shows the whole offer on a plain background. Returns when Taager adds one.',
             'seen', coalesce((select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m), '[]'::jsonb)
                     || coalesce((select jsonb_agg(regexp_replace(u, '^.*/', '')) from public.taager_catalog t,
                                    jsonb_array_elements_text(case when jsonb_typeof(t.detail->'variant'->'images') = 'array' then t.detail->'variant'->'images' else '[]'::jsonb end) u
                                   where (t.market, t.sku) = (b.store_code, b.sku)), '[]'::jsonb)),
           extras = coalesce(b.extras, '{}'::jsonb) - 'main_picture_ok' - 'bundle_picture_ok',
           updated_at = now()
     where b.store_code = r.store and b.listing_id = r.listing::uuid and b.paused is null and b.media->0->>'id' = r.first_id;
    get diagnostics n = row_count; hidden := hidden + n;
  end loop;

  -- bundles that pass by eye
  update public.brain_listings b set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('bundle_picture_ok', b.media->0->>'id'), updated_at = now()
   where (b.store_code, b.listing_id::text, b.media->0->>'id') in (
     ('sa', '820c1b70-e0e8-4289-a7c0-0d77bec626d3', '0368299c-a262-4f55-a5c4-aa123d50fe85.jpg'),
     ('sa', 'ebdba075-57e3-4cd5-a517-109be8b68a98', '7b5c2f8b-e442-4ecd-808c-5ae368de36ed.jpg'),
     ('sa', '2dcef444-453d-41b1-b6b2-8341bbe87667', '51802026-c670-4a77-a8f4-bd8da66937fa.jpg'),
     ('sa', '8f3e6ee1-2502-42ed-8522-0871ce34f1bf', '9958a396-86c6-4d9c-8c23-06f825aeaf3e.webp'));

  -- Oman ice-cream maker: the single-machine photo first
  update public.brain_listings b
     set media = (select jsonb_agg(m order by (m->>'id') <> '18bdba9b-4027-4ab8-94b7-d00ca0cee815.jpg', o) from jsonb_array_elements(b.media) with ordinality x(m, o)),
         extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', '18bdba9b-4027-4ab8-94b7-d00ca0cee815.jpg',
                    'main_picture_s14', 'two machines shown for one; the single-machine supplier photo is first'),
         updated_at = now()
   where b.store_code = 'om' and b.listing_id = '20b0acf0-6ccd-44de-9272-fcafc4a6776d' and b.paused is null
     and b.media->0->>'id' = '1d67ef2d-15c7-4450-82ca-31299b385c37.jpg' and b.media @> '[{"id":"18bdba9b-4027-4ab8-94b7-d00ca0cee815.jpg"}]';

  -- 4. never sold
  retired := retired + public.brain_retire_listing('sa', array['33f7ef95-859f-4c36-8bfe-121ad6408e92'::uuid],
    'Session 14: never sold - a Dyson Airwrap look-alike (grey and fuchsia barrel, the same five attachments).');
  retired := retired + public.brain_retire_listing('iq', array['f5dc9a2d-c3f0-43a4-bf7b-0677d6a135e8'::uuid],
    'Session 14: never sold - a Dyson Airwrap look-alike (grey and fuchsia barrel, the same five attachments).');
  retired := retired + public.brain_retire_listing('eg', array['dda20a54-4534-4131-94f2-25b18a945038'::uuid],
    'Session 14: never sold - a Dyson Airwrap look-alike (grey and fuchsia barrel), sold with a thermal cap.');
  retired := retired + public.brain_retire_listing('sa', array['f4aae80b-9e21-40ab-90b2-e883b54f1c65'::uuid],
    'Session 14: never sold - a cervical-spine traction pillow is a medical device.');
  retired := retired + public.brain_retire_listing('sa', array['82302f20-fadf-4842-8082-484573e526f0'::uuid],
    'Session 14: never sold - an intimate wash sold by Taager and on its label as anti-fungal, anti-itching and healing (a medicine claim).');
  retired := retired + public.brain_retire_listing('sa', array['8a79229f-c8f5-4b5a-b79c-117d82f793b0'::uuid],
    'Session 14: never sold - an oil sold by Taager and on its label for skin lightening, freckles and melasma (a medicine claim).');

  -- 5. page facts
  for r in select * from (values
      ('ae', '367270d4-89bd-4690-84c3-27d9e66bc6cb', '{
        "title": "صانعة اللقم الكهربائية من الستانلس ستيل بحجم صغير",
        "subtitle": "تصنع اللقم بحجم متساوٍ وبسرعة",
        "benefit_line": "لقم متساوية الحجم بسرعة، من جهاز صغير يناسب أي مطبخ.",
        "bullets": ["حجمها صغير وسهلة التخزين، فتناسب أي مطبخ", "تصنع اللقم بشكل متساوٍ وبسرعة دون جهد", "هيكلها من الستانلس ستيل المقاوم للصدأ وسهل التنظيف", "تأتي مع قاعدة وكوب وملعقة قياس وقابس"],
        "in_box": ["صانعة اللقم مع القاعدة", "كوب شفاف", "ملعقة قياس", "قابس"],
        "how_to_use": ["ركّب الكوب على القاعدة، ثم صل القابس بمصدر الكهرباء.", "ضع المزيج في الكوب باستخدام ملعقة القياس.", "شغّل الجهاز ليصنع اللقم، ثم أكمل تحضيرها كما تحب.", "لا تتركه يعمل دون مراقبة، وأبعده عن متناول الأطفال."],
        "faq": [{"q": "ما الذي يصنعه هذا الجهاز؟", "a": "يصنع اللقم بحجم متساوٍ وبسرعة، فيوفّر وقتك في المطبخ."}, {"q": "ماذا تتضمن العلبة؟", "a": "تتضمن صانعة اللقم مع القاعدة، وكوبًا شفافًا، وملعقة قياس، وقابسًا."}, {"q": "من أي خامة صُنع الجهاز؟", "a": "هيكله من الستانلس ستيل، وهو سهل التنظيف ولا يصدأ."}, {"q": "هل يناسب المطابخ الصغيرة؟", "a": "نعم، حجمه صغير وسهل التخزين، فيناسب أي مطبخ."}],
        "description": "صانعة اللقم الكهربائية تختصر عليك وقت تشكيل اللقم باليد، وتخرجها بحجم متساوٍ. حجمها الصغير يجعلها سهلة الحفظ في أي خزانة، وهيكلها من الستانلس ستيل يبقى نظيفًا ويدوم طويلًا دون صدأ.\n\nتأتي كاملة مع القاعدة والكوب وملعقة القياس والقابس، فلا تحتاج إلى أي شيء إضافي.",
        "seo": {"title": "صانعة اللقم الكهربائية من الستانلس ستيل", "description": "صانعة لقم كهربائية صغيرة من الستانلس ستيل تصنع اللقم بحجم متساوٍ وبسرعة، مع قاعدة وكوب وملعقة قياس وقابس."}}'),
      ('sa', '2a5d0261-ed89-4065-a19e-25cab51c53f1', '{
        "title": "مبرد هواء دينكس قابل للشحن بخزان 15 لتر و12 سرعة",
        "bullets": ["يبرّد الهواء بالماء وبلورات الثلج المرفقة", "بطارية مدمجة 12 فولت تتيح تشغيله دون سلك", "12 سرعة للمروحة ومؤقت من 1 إلى 24 ساعة", "خزان ماء 15 لتر مع عبوتين من بلورات الثلج", "لوحة لمس زجاجية وجهاز تحكم عن بعد وعجلات للتنقل"],
        "faq": [{"a": "نعم، فيه بطارية مدمجة بقدرة 12 فولت و6 أمبير ساعة تُشحن بمحول الطاقة المرفق، ويعمل أيضًا موصولًا بالكهرباء.", "q": "هل يعمل مبرد الهواء دون كهرباء؟"}, {"a": "سعة الخزان 15 لترًا من الماء، ويمكنك إضافة عبوات الثلج المرفقة لهواء أبرد.", "q": "ما سعة خزان الماء؟"}, {"a": "فيه 12 سرعة للمروحة، ومؤقت تضبطه من 1 إلى 24 ساعة.", "q": "كم سرعة في المبرد؟"}, {"a": "لا، هو مبرد هواء يبرّد بالماء وبلورات الثلج، وقدرته 30 واط.", "q": "هل المبرد مكيف هواء بضاغط؟"}, {"a": "يأتي معه محول طاقة، وجهاز تحكم عن بعد، و4 عجلات، وعبوتان من بلورات الثلج.", "q": "ماذا يأتي مع المبرد؟"}],
        "description": "مبرد هواء متنقل من دينكس، طراز DX2643، يبرّد الهواء بالماء وبلورات الثلج. يعمل بمحول الطاقة أو ببطاريته المدمجة القابلة للشحن، فيمكنك نقله على عجلاته إلى أي غرفة.\n\nسعة خزانه 15 لترًا، ويأتي مع عبوتين من بلورات الثلج لهواء أبرد. تتحكم فيه من لوحة لمس زجاجية أو جهاز التحكم عن بعد، مع 12 سرعة ومؤقت حتى 24 ساعة، ومستوى ضوضاء أقل من 62 ديسيبل.",
        "benefit_line": "هواء أبرد بالماء وبلورات الثلج من جهاز متنقل، يعمل بالكهرباء أو ببطاريته المدمجة.",
        "seo": {"title": "مبرد هواء دينكس قابل للشحن بخزان 15 لتر", "description": "مبرد هواء دينكس DX2643 قابل للشحن بخزان 15 لترًا و12 سرعة ومؤقت حتى 24 ساعة، مع جهاز تحكم عن بعد وعجلات."}}'),
      ('iq', '8a3ea05e-c197-421f-826b-fede490a7c8c', '{
        "bullets": ["ثلاث قطرات فقط في كل استخدام، فتدوم العبوة وقتًا أطول", "تركيبة نباتية وزيتية تحتوي على زيت النعناع الفلفلي وزيت القرنفل ومستخلص الليمون", "خالية من الكحول والسكر، وصديقة للأسنان", "تمنح فمك إحساسًا منعشًا بنكهة النعناع", "عبوة بقطارة تتحكم بها في الكمية، وصغيرة تناسب الحقيبة"],
        "benefit_line": "ثلاث قطرات تمنحك نفسًا منعشًا، بتركيبة خالية من الكحول والسكر."}')
    ) as t(store, listing, patch) loop
    select a.content into c from public.brain_listings b
      join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id)
     where b.store_code = r.store and b.listing_id = r.listing::uuid and b.paused is null;
    if c is null then raise notice 's14 page % %: no approved page', r.store, r.listing; failed := failed + 1; continue; end if;
    begin
      perform public.brain_revise_page_core(r.store, r.listing::uuid, (c - 'issues') || r.patch::jsonb);
      revised := revised + 1;
    exception when others then
      failed := failed + 1; raise notice 's14 page % %: %', r.store, r.listing, sqlerrm;
    end;
  end loop;
  raise notice 's14 facts: hidden %, retired %, pages revised %, failed %', hidden, retired, revised, failed;
end $$;

-- 2. The nightly picture check counts a shown bundle (2+ pieces) whose first picture no session approved for the count.
create or replace function public.store_picture_check(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with shown as (
    select b.listing_id, b.page->>'title' as title, b.media->0->>'id' as first_id, b.extras->>'main_picture_ok' as ok_id,
           b.extras->>'bundle_picture_ok' as bundle_ok,
           coalesce((select sum(case when (e->>'quantity') ~ '^[0-9]+$' then (e->>'quantity')::int else 1 end)
                       from jsonb_array_elements(case when jsonb_typeof(b.extras->'bundle') = 'array' then b.extras->'bundle' else '[]'::jsonb end) e), 0) as pieces
      from public.brain_listings b
      join public.public_snapshot_pages p on (p.store_code, p.listing_id) = (b.store_code, b.listing_id)
     where b.store_code = p_store and b.paused is null),
  judged as (select *, (ok_id is distinct from first_id) as main_new, (pieces >= 2 and bundle_ok is distinct from first_id) as count_new from shown),
  hidden as (
    select b.listing_id, b.page->>'title' as title,
           (select count(*) from jsonb_array_elements_text(case when jsonb_typeof(t.detail->'variant'->'images') = 'array' then t.detail->'variant'->'images' else '[]'::jsonb end) u
             where not (b.paused->'seen') ? regexp_replace(u, '^.*/', '')) as new_photos
      from public.brain_listings b
      left join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
     where b.store_code = p_store and b.paused->>'kind' = 'main_picture')
  select jsonb_build_object(
    'shown', (select count(*) from judged),
    'unapproved', (select count(*) from judged where main_new or count_new),
    'bundle_unapproved', (select count(*) from judged where count_new),
    'unapproved_examples', coalesce((select jsonb_agg(x) from (select jsonb_build_object('listing_id', listing_id, 'title', left(title, 70), 'bundle', count_new) x
                                       from judged where main_new or count_new order by listing_id limit 5) q), '[]'::jsonb),
    'hidden_for_picture', (select count(*) from hidden),
    'hidden_with_new_photo', coalesce((select jsonb_agg(jsonb_build_object('listing_id', listing_id, 'title', left(title, 70), 'new_photos', new_photos))
                                         from hidden where new_photos > 0), '[]'::jsonb));
$$;
revoke all on function public.store_picture_check(text) from public, anon, authenticated;
grant execute on function public.store_picture_check(text) to service_role;
