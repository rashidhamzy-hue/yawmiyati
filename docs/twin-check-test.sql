begin;
-- Session 13: the duplicate check. The owner's own pair must meet; unrelated products must not.
do $$ declare a text[]; b text[]; n int; begin
  a := public.title_words('محضّرة فطور 3 في 1 بفرن تحميص وشواية وصانعة قهوة');
  b := public.title_words('جهاز إفطار 3 في 1: فرن كهربائي وقلاية وصانعة قهوة');
  select count(*) into n from unnest(a) u where u = any (b);
  assert n >= 4, 'the breakfast-maker titles share their words: ' || n;
  assert n::numeric / least(cardinality(a), cardinality(b)) >= 0.5, 'half of the shorter title';
  a := public.title_words('مكواة بخار يدوية محمولة للملابس');
  b := public.title_words('خلاط عصير محمول قابل للشحن');
  select count(*) into n from unnest(a) u where u = any (b);
  assert n < 3, 'unrelated titles do not meet';
  assert public.title_words(null) = '{}'::text[], 'null is empty';
end $$;
do $$ declare s text := 'om'; r uuid := gen_random_uuid(); x uuid := '00000000-0000-4000-8000-0000000000a1'; y uuid := '00000000-0000-4000-8000-0000000000a2';
  z uuid := '00000000-0000-4000-8000-0000000000a3'; n int; pr uuid; v uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid()]; begin
  insert into public.catalog_products default values returning id into pr;
  insert into public.country_listings(store_code, id, product_id, slug, title, status)
  values (s, x, pr, 't13-a', 'a', 'published'), (s, y, pr, 't13-b', 'b', 'published'), (s, z, pr, 't13-c', 'c', 'published');
  insert into public.listing_variants(store_code, id, listing_id, sku, price_minor)
  values (s, v[1], x, 'T13A', 21900), (s, v[2], y, 'T13B', 23900), (s, v[3], z, 'T13C', 9900);
  insert into public.brain_runs(id, store_code, stage, status, summary) values (r, s, 'content', 'awaiting_review', '{"build":{"target":2,"session":true}}');
  insert into public.brain_listings(store_code, listing_id, variant_id, sku, taager_product_id, taager_variant_id, run_id, price_minor, category, page, media)
  values (s, x, v[1], 'T13A', 91301, 91301, r, 21900, 'kitchen', '{"title":"جهاز إفطار 3 في 1: فرن كهربائي وقلاية وصانعة قهوة"}', '[{"id":"a.jpg"}]'),
         (s, y, v[2], 'T13B', 91302, 91302, r, 23900, 'kitchen', '{"title":"محضّرة فطور 3 في 1 بفرن تحميص وشواية وصانعة قهوة"}', '[{"id":"b.jpg"}]'),
         (s, z, v[3], 'T13C', 91303, 91303, r, 9900, 'kitchen', '{"title":"خلاط عصير محمول قابل للشحن بكوب 1500 مل"}', '[{"id":"c.jpg"}]');
  insert into public.taager_catalog(market, sku, product_id, listing, financials)
  values (s, 'T13A', 91301, '{}', '{"price": 195}'), (s, 'T13B', 91302, '{}', '{"price": 210}'), (s, 'T13C', 91303, '{}', '{"price": 80}'),
         (s, 'T13D', 91311, '{}', '{"price": 200}');
  update public.taager_catalog set variant_id = product_id where market = s and sku like 'T13_';
  insert into public.public_snapshot_pages(store_code, slug, listing_id, title, description, price_minor, currency, page)
  values (s, 't13-a', x, 'a', '', '21900', 'OMR', '{}'), (s, 't13-b', y, 'b', '', '23900', 'OMR', '{}'), (s, 't13-c', z, 'c', '', '9900', 'OMR', '{}');
  select count(*) into n from public.store_twin_candidates(s) c where (c.listing_a, c.listing_b) = (x, y);
  assert n = 1, 'the two breakfast makers are a candidate pair';
  select count(*) into n from public.store_twin_candidates(s) c where z in (c.listing_a, c.listing_b);
  assert n = 0, 'the blender is nobody''s twin';
  insert into public.store_duplicate_reviews(store_code, listing_a, listing_b, reason) values (s, x, y, 'test: looked at, different');
  select count(*) into n from public.store_twin_candidates(s) c where (c.listing_a, c.listing_b) = (x, y);
  assert n = 0, 'a reviewed pair is not reported again';
  -- a pick that looks like a live product is held; an unrelated pick is not
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, family_key, offer_kind, category, stage, score, decision, content)
  values (r, s, 91311, 91311, 'Breakfast maker', 'f1', 'single', 'kitchen', 'selected', 5, '{"price_minor": 22900}', '{"title":"محضّرة فطور 3 في 1: فرن كهربائي ومقلاة وصانعة قهوة"}'),
         (r, s, 91312, 91312, 'Kettle', 'f2', 'single', 'kitchen', 'selected', 4, '{"price_minor": 9900}', '{"title":"غلاية ماء كهربائية قابلة للطي للسفر بسعة 600 مل"}');
  n := public.brain_run_twin_hold(s, r);
  assert n = 1, 'one pick held: ' || n;
  assert (select decision->>'needs_owner_review' = 'true' and decision->>'possible_duplicate_of' is not null from public.brain_product_analysis where run_id = r and product_id = 91311), 'the look-alike is held';
  assert (select decision->>'possible_duplicate_of' is null from public.brain_product_analysis where run_id = r and product_id = 91312), 'the kettle is free';
end $$;
-- Session 16 (14 Dec 2026): colour twins. The colour word does not count, and the same supplier line catches the
-- UAE pair the check missed on 13 Dec (white 9582 / black 13957, SWEEPIN robot vacuum).
do $$ declare n int; begin
  assert public.title_words('مكنسة روبوت ذكية بيضاء') = public.title_words('مكنسة روبوت ذكية سوداء'), 'white and black reduce to one title';
  assert public.title_words('مفرش تخم بوهيمي 5 قطع 10 مقاعد لون رمادي فاتح') = public.title_words('مفرش تخم بوهيمي 5 قطع 10 مقاعد لون رمادي غامق'), 'light and dark grey too';
  assert public.title_words('Mini robot vacuum white') = public.title_words('Mini robot vacuum black'), 'English colours too';
  assert public.is_colour_word('الأسود') and public.is_colour_word('وردية') and not public.is_colour_word('أبسط'), 'colour words';
  assert public.title_head('مكنسة كهربائية ذكية صغيرة تكنس') = public.title_head('المكنسة الكهربائية الذكية البيضاء'), 'head without colour';
  assert public.same_supplier_line('UA030107HP0099', 'UA030107HPNW99') and not public.same_supplier_line('UA030107HP0099', 'UA030107KM0099'), 'supplier line';
end $$;
do $$ declare s text := 'ae'; r uuid := gen_random_uuid(); x uuid := '00000000-0000-4000-8000-0000000000b1'; y uuid := '00000000-0000-4000-8000-0000000000b2';
  z uuid := '00000000-0000-4000-8000-0000000000b3'; w uuid := '00000000-0000-4000-8000-0000000000b4'; n int; pr uuid;
  v uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid()]; begin
  insert into public.catalog_products default values returning id into pr;
  insert into public.country_listings(store_code, id, product_id, slug, title, status)
  values (s, x, pr, 't16-a', 'a', 'published'), (s, y, pr, 't16-b', 'b', 'published'), (s, z, pr, 't16-c', 'c', 'published'), (s, w, pr, 't16-d', 'd', 'published');
  insert into public.listing_variants(store_code, id, listing_id, sku, price_minor)
  values (s, v[1], x, 'UA030107HPNW99', 9900), (s, v[2], y, 'UA030107HP0099', 7900), (s, v[3], z, 'UA030107KM0011', 7900), (s, v[4], w, 'UA030109HP7701', 3900);
  insert into public.brain_runs(id, store_code, stage, status, summary) values (r, s, 'content', 'awaiting_review', '{"build":{"target":2,"session":true}}');
  insert into public.brain_listings(store_code, listing_id, variant_id, sku, taager_product_id, taager_variant_id, run_id, price_minor, category, page, media)
  values (s, x, v[1], 'UA030107HPNW99', 91601, 91601, r, 9900, 'appliances', '{"title":"مكنسة روبوت ذكية مستديرة لتنظيف الأرضيات والسجاد"}', '[{"id":"studio-x.jpg"}]'),
         (s, y, v[2], 'UA030107HP0099', 91602, 91602, r, 7900, 'appliances', '{"title":"مكنسة كهربائية ذكية صغيرة تكنس وتشفط وتمسح الأماكن الضيقة"}', '[{"id":"y.png"}]'),
         (s, z, v[3], 'UA030107KM0011', 91603, 91603, r, 7900, 'appliances', '{"title":"مكنسة كهربائية ذكية صغيرة للسيارة والمكتب"}', '[{"id":"z.png"}]'),
         (s, w, v[4], 'UA030109HP7701', 91604, 91604, r, 3900, 'kitchen', '{"title":"مكنسة يدوية ذكية للطاولة وفتات الخبز"}', '[{"id":"w.png"}]');
  insert into public.taager_catalog(market, sku, product_id, listing, financials)
  values (s, 'UA030107HPNW99', 91601, '{}', '{"price": 65}'), (s, 'UA030107HP0099', 91602, '{}', '{"price": 49}'),
         (s, 'UA030107KM0011', 91603, '{}', '{"price": 30}'), (s, 'UA030109HP7701', 91604, '{}', '{"price": 20}'),
         (s, 'UA030107HPWH99', 91611, '{}', '{"price": 52}');
  update public.taager_catalog set variant_id = product_id where market = s and product_id between 91601 and 91611;
  insert into public.public_snapshot_pages(store_code, slug, listing_id, title, description, price_minor, currency, page)
  values (s, 't16-a', x, 'a', '', '9900', 'AED', '{}'), (s, 't16-b', y, 'b', '', '7900', 'AED', '{}'),
         (s, 't16-c', z, 'c', '', '7900', 'AED', '{}'), (s, 't16-d', w, 'd', '', '3900', 'AED', '{}');
  select count(*) into n from public.store_twin_candidates(s) c where (c.listing_a, c.listing_b) = (x, y);
  assert n = 1, 'the white and the black robot of one supplier line are a candidate pair';
  select count(*) into n from public.store_twin_candidates(s) c where z in (c.listing_a, c.listing_b) or w in (c.listing_a, c.listing_b);
  assert n = 0, 'another supplier, or another section, is nobody''s twin: ' || n;
  -- a new pick: the same robot in white from the same supplier line is held before it publishes
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, family_key, offer_kind, category, stage, score, decision, content)
  values (r, s, 91611, 91611, 'Robot white', 'f16', 'single', 'appliances', 'selected', 5, '{"price_minor": 8900}', '{"title":"مكنسة روبوت صغيرة بيضاء تكنس وتمسح"}');
  n := public.brain_run_twin_hold(s, r);
  assert n = 1, 'the white pick is held: ' || n;
  assert (select decision->>'possible_duplicate_of' is not null from public.brain_product_analysis where run_id = r and product_id = 91611), 'held as a possible duplicate';
end $$;
rollback;
