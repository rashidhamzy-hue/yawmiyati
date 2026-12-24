-- Session 21 (24 Dec 2026): the open checks on products that came back from the order site this morning.
-- 1. Saudi 22510 (chrome spray): Taager replaced its photos. They now show a SAFI WAX can of 450 ml, while Taager's text and our page say
--    GETSUN, 330 ml. Nobody can say which one arrives, so it is hidden until Taager's photos and text agree.
update public.brain_listings b
   set paused = jsonb_build_object('kind', 'main_picture', 'by', 'session', 'at', now(),
         'seen', (select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m),
         'reason', 'Session 21: Taager''s new photos show another brand and size (SAFI WAX, 450 ml) than its text and our page (GETSUN, 330 ml). Returns when they agree.'),
       updated_at = now()
 where b.store_code = 'sa' and b.taager_product_id = 22510 and b.paused is null;

-- 2. Egypt: the main pictures of two sets show every piece (looked at full size): the dish rack with the 8 steel plates, the qatayef press with the roller.
update public.brain_listings b
   set extras = b.extras || jsonb_build_object('bundle_picture_ok', b.media->0->>'id'), updated_at = now()
 where b.store_code = 'eg'
   and (b.taager_product_id, b.media->0->>'id') in ((18278, '03353c9e-bdb6-45f4-bcde-00033f0563e0.jpg'), (18401, 'cd9ca1af-ad29-4a4d-b928-38e32f453177.jpg'))
   and b.extras->>'main_picture_ok' = b.media->0->>'id';

-- 3. Pairs the duplicate check names, compared picture by picture: different products.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select p.s, least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 24 Dec 2026 (session 21): different products', now()
  from (values ('sa',19784,18841), ('sa',4703,20586), ('sa',20598,20586), ('sa',16644,20586), ('sa',22627,20586),
               ('eg',11179,14685), ('eg',6677,19692)) as p(s, x, y)
  join public.brain_listings a on a.store_code = p.s and a.taager_product_id = p.x
  join public.brain_listings b on b.store_code = p.s and b.taager_product_id = p.y
on conflict do nothing;

-- 4. Saudi 18862 (salad spinner) and 12476 (mop): Taager now supplies another version (other colour, size, photos and text). The page and the
--    pictures follow the new data; claims the new text does not make (5 litres, dishwasher, BPA; bamboo fibre, 134 cm) are gone.
do $$
declare r record; v_l uuid; c jsonb; res jsonb;
begin
  for r in select * from (values
    (18862, $p${"title": "مجفف خضار وفواكه دوّار يدوي لغسلها وتجفيفها", "benefit_line": "اغسل الخضار والورقيات وجففها في وعاء واحد، دون ماء زائد في السلطة.", "subtitle": "وعاء شفاف وسلة تصفية وغطاء بمقبض تدوير وزر إيقاف", "bullets": ["مقبض تدوير يدوي يجفف الورقيات بمجهود بسيط", "زر إيقاف يوقف دوران السلة", "فتحة جانبية لسكب الماء دون فتح الغطاء", "وعاء شفاف يصلح لتقديم السلطة", "سلة مثقبة لغسل الخضار والفواكه وتصفيتها"], "specs": [{"label": "نوع المنتج", "value": "مجفف خضار وسلطات يدوي"}, {"label": "القطر", "value": "22 سم تقريبًا"}, {"label": "الارتفاع", "value": "15 سم تقريبًا"}, {"label": "التشغيل", "value": "مقبض تدوير يدوي وزر إيقاف"}, {"label": "اللون", "value": "أخضر فاتح وشفاف"}], "in_box": ["وعاء خارجي شفاف", "سلة تصفية داخلية مثقبة", "غطاء بمقبض تدوير وزر إيقاف"], "how_to_use": ["ضع الخضار أو الفواكه في السلة واشطفها بالماء.", "ركّب الغطاء وأدر المقبض حتى تجف.", "اضغط زر الإيقاف وانتظر حتى تتوقف السلة.", "اسكب الماء من الفتحة الجانبية، ثم قدّم السلطة في الوعاء."], "description": "مجفف خضار وفواكه يدوي بلون أخضر فاتح، يجمع الغسل والتصفية والتجفيف في وعاء واحد. اشطف الخضار في السلة، ثم أدر المقبض فيخرج الماء الزائد منها.\n\nيُسكب الماء من فتحة جانبية دون فتح الغطاء، ويصلح الوعاء الشفاف لتقديم السلطة. تُفك القطع لتنظيفها بسهولة، والقاعدة ثابتة على سطح المطبخ.", "faq": [{"q": "ما مقاس مجفف الخضار؟", "a": "قطره 22 سم وارتفاعه 15 سم تقريبًا."}, {"q": "هل يعمل بالكهرباء؟", "a": "لا، يعمل يدويًّا بمقبض تدوير في الغطاء."}, {"q": "كيف أتخلص من الماء بعد التجفيف؟", "a": "يُسكب من الفتحة الجانبية دون فتح الغطاء."}, {"q": "ما لون المجفف؟", "a": "أخضر فاتح مع وعاء شفاف."}, {"q": "هل تُفك قطعه للتنظيف؟", "a": "نعم، قطعه قابلة للفك لسهولة التنظيف والغسل."}], "seo": {"title": "مجفف خضار وفواكه دوّار يدوي بوعاء شفاف", "description": "مجفف خضار وفواكه يدوي بقطر 22 سم، بسلة تصفية ومقبض تدوير وزر إيقاف وفتحة جانبية لسكب الماء، ووعاء شفاف للتقديم."}, "tags": ["المطبخ", "السلطة", "أدوات التحضير", "تجفيف الخضار"]}$p$::jsonb, $m$[{"id": "80ec17f0-1b04-4da6-a565-41f9beb008de.jpg", "alt": "مجفف خضار أخضر فاتح على سطح المطبخ بجانب الخس"}, {"id": "cbd53ee9-136f-493a-871d-227d3b3f00cc.jpg", "alt": "وعاء شفاف فيه خس وبجانبه الغطاء الأخضر"}, {"id": "900ae3df-6f79-4927-b1e1-cae2265721c4.jpg", "alt": "السلة والوعاء الشفاف والغطاء منفصلة"}]$m$::jsonb),
    (12476, $p${"title": "ممسحة أرضيات دائرية بعصر ذاتي بالتدوير", "benefit_line": "امسح أرضياتك واعصر الممسحة بلفّ العصا، دون أن تلمس الماء بيديك.", "subtitle": "خيوط سميكة ماصة وعصا طويلة بفتحة تعليق", "bullets": ["تُعصر بلفّ العصا دون لمس الماء أو الأوساخ", "خيوط سميكة وناعمة تمتص السوائل وتلتقط الغبار", "رأس مرن يصل إلى الزوايا وتحت الأثاث", "مناسبة للسيراميك والرخام والباركيه", "لا تحتاج إلى دلو مخصص"], "specs": [{"label": "نوع المنتج", "value": "ممسحة أرضيات دائرية"}, {"label": "طريقة العصر", "value": "يدوي بالتدوير"}, {"label": "الطول", "value": "115 سم تقريبًا"}, {"label": "اللون", "value": "بنفسجي وأخضر"}], "in_box": ["ممسحة أرضيات دائرية واحدة"], "how_to_use": ["بلّل رأس الممسحة في السطل.", "لفّ العصا لعصر الخيوط من الماء الزائد.", "امسح الأرضية، ثم اشطف الرأس واعصره مرة أخرى.", "علّق الممسحة من فتحة المقبض حتى تجف."], "description": "ممسحة أرضيات دائرية بعصر ذاتي يدوي، تعصرها بلفّ العصا دون أن تلمس الماء بيديك. خيوطها السميكة الناعمة تمتص السوائل وتلتقط الغبار.\n\nالرأس مرن يصل إلى الزوايا الضيقة وتحت الأثاث، والعصا الطويلة تقلل الحاجة إلى الانحناء. تناسب السيراميك والرخام والباركيه، وتُعلَّق بعد الاستخدام من فتحة المقبض.", "faq": [{"q": "كيف تُعصر الممسحة؟", "a": "تُعصر يدويًّا بلفّ العصا، دون لمس الخيوط المبللة."}, {"q": "هل تحتاج إلى دلو خاص؟", "a": "لا، تناسب مختلف السطول والأحواض المنزلية."}, {"q": "على أي أرضيات أستخدمها؟", "a": "تناسب السيراميك والرخام والباركيه."}, {"q": "ما طول الممسحة؟", "a": "طولها الكلي 115 سم تقريبًا."}, {"q": "ما لون الممسحة؟", "a": "بنفسجي وأخضر."}], "seo": {"title": "ممسحة أرضيات دائرية بعصر ذاتي بالتدوير", "description": "ممسحة أرضيات دائرية تُعصر بلفّ العصا، بخيوط سميكة ماصة ورأس مرن يصل إلى الزوايا، بطول 115 سم تقريبًا."}, "tags": ["تنظيف المنزل", "ممسحة", "أرضيات", "أدوات تنظيف"]}$p$::jsonb, $m$[{"id": "22284962-0cc3-44ed-acaa-4f8f0dad801a.jpg", "alt": "ممسحة دائرية بنفسجية وخضراء مسندة إلى الجدار"}, {"id": "31aefa7f-2d27-4989-8f4e-4117fb9dfd00.jpg", "alt": "يدان تلفّان العصا لعصر خيوط الممسحة"}, {"id": "f176d5cc-e8f5-473e-b0a1-e1f98d09a85a.jpg", "alt": "لقطة قريبة لخيوط الممسحة البنفسجية"}]$m$::jsonb)
  ) as t(pid, page, pics) loop
    select b.listing_id, a.content into v_l, c from public.brain_listings b
      join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id)
     where b.store_code = 'sa' and b.taager_product_id = r.pid
       and b.media->0->>'id' in ('d96dc7a6-b345-414d-a7c3-33dcbb8c9398.jpg', 'a683e28b-56bf-4ddc-afcd-2b82d1698c8e.jpg');
    if v_l is null then raise notice 's21 %: not as expected, left alone', r.pid; continue; end if;
    res := public.brain_revise_page_core('sa', v_l, c || r.page);
    raise notice 's21 %: %', r.pid, res;
    update public.brain_listings b
       set media = r.pics, updated_at = now(),
           extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.pics->0->>'id',
             'gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(r.pics) m), 'section_ok', b.category,
             'main_picture_s21', jsonb_build_object('kind', 'overlay', 'was', b.media, 'at', now()))
     where b.listing_id = v_l;
  end loop;
end $$;
