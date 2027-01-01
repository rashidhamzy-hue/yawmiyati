-- Rollback-only test of 20270129130000_texts_of_session_j.sql and its undo, on made-up products that carry the old sentences. Practice copy only (it reads the two files).
begin;
create temp table seen(store text, listing uuid, sku text, page jsonb, extras jsonb);
do $$
declare p record; r jsonb; v_page jsonb; m text; g text := 'c15cdc88-0517-4c03-a6c8-90b07d23ac91.jpg';
begin
  for p in select * from (values ('eg', 900000961, 'EGTESTCREAM1', 'beauty'), ('om', 900000962, 'OMTESTDOOR1', 'home'), ('eg', 900000963, 'EG030501LLLD99', 'kitchen')) v(store, id, sku, section) loop
    m := '11111111-2222-3333-4444-' || lpad(p.id::text, 12, '0') || '.jpg';
    insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
      values (p.store, p.sku, p.id, 0, 'product', 'made up', '{}', jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/' || m, 'https://media.taager.com/' || g)) || case p.section when 'kitchen' then '{"bundleItems":[{"sku":"A1","quantity":1,"productId":1,"thumbnail":"https://media.taager.com/e60b4d66-27a9-485e-8a0d-23ee16842d07.png"},{"sku":"A2","quantity":1,"productId":2,"thumbnail":"https://media.taager.com/328e923a-d7db-4bb9-8af6-f5298c951744.jpg"}]}'::jsonb else '{}' end), case p.store when 'om' then '{"price":6,"originalPrice":5,"profit":1}'::jsonb else '{"price":600,"originalPrice":500,"profit":100}' end);
    v_page := jsonb_build_object('title', 'طقم أطباق ستانلس 8 قطع', 'subtitle', '', 'description', 'رف من الاستيل المقاوم للصدأ.', 'benefit_line', 'يرتّب أطباقك.', 'bullets', '["نقطة"]'::jsonb, 'specs', '[{"label":"المادة","value":"استيل مقاوم للصدأ مع إطار خشبي"}]'::jsonb,
      'in_box', '["طقم أطباق ستانلس"]'::jsonb, 'how_to_use', '["اغسلها قبل الاستخدام."]'::jsonb, 'faq', '[{"q":"ما هو؟","a":"نقدّمه هنا كريمًا للترطيب، ولا نعد بأكثر."}]'::jsonb, 'tags', '["ستانلس"]'::jsonb, 'issues', '[]'::jsonb, 'set_pieces', '[{"sku":"A1","name":"رف","what":"رف من الاستيل.","quantity":1},{"sku":"A2","name":"طقم أطباق ستانلس","what":"أطباق من الستانلس.","quantity":1}]'::jsonb,
      'seo', jsonb_build_object('slug', 'made-up-' || p.id, 'title', 'عنوان بحث لمنتج من الاستيل', 'meta_description', 'وصف قصير للمنتج. اطلبه من سوق هنا في سلطنة عمان.', 'keywords', '["مطبقية استيل"]'::jsonb));
    r := public.brain_publish_prepared(p.store, jsonb_build_array(jsonb_build_object('product_id', p.id, 'variation_id', 0, 'price_minor', case p.store when 'om' then 7900 else 79900 end, 'category', p.section, 'content', v_page,
      'pictures', jsonb_build_array(jsonb_build_object('id', m, 'alt', 'صورة المنتج'), jsonb_build_object('id', g, 'alt', 'صورة ثانية')))), 'test');
    if not exists (select 1 from public.brain_listings where sku = p.sku and store_code = p.store) then raise exception 'not on the store: %', r; end if;
  end loop;
  update public.brain_listings set media = media || '[{"id":"studio-9fbd7fef-89d7-5aee-82f0-a5fc5a053198.jpg","alt":"أطباق"}]' where sku = 'EG030501LLLD99';
  -- Moved to another section after it was built, as the real door closer was.
  update public.brain_listings set category = 'tools' where sku = 'OMTESTDOOR1';
  insert into seen select store_code, listing_id, sku, page, extras from public.brain_listings where taager_product_id between 900000961 and 900000963;
end $$;
\ir ../supabase/migrations/20270129130000_texts_of_session_j.sql
do $$
declare p jsonb; e jsonb; b jsonb;
begin
  select page into p from public.brain_listings where sku = 'EGTESTCREAM1'; if p::text like '%نقدّمه هنا%' or p::text not like '%نقدّمه كريمًا للترطيب%' then raise exception 'cream: %', p; end if;
  select page into p from public.brain_listings where sku = 'OMTESTDOOR1'; if p->'seo'->>'description' not like '%سلطنة عُمان.' then raise exception 'oman: %', p->'seo'; end if;
  if (select category from public.brain_listings where sku = 'OMTESTDOOR1') <> 'tools' then raise exception 'the page went back to its old section'; end if;
  select l.page, l.extras, a.content into p, e, b from public.brain_listings l join public.brain_product_analysis a on a.run_id = l.run_id and a.product_id = l.taager_product_id where l.sku = 'EG030501LLLD99';
  if p::text ~ 'استيل' or p::text ~ 'ستانلس(?! ستيل)' or p->'in_box' <> '[]' or b->'seo'->>'slug' <> 'made-up-900000963' or b->'seo'->'keywords' <> '["مطبقية استيل"]' then raise exception 'kitchen set: %', p; end if;
  if p->'specs'->0->>'value' <> 'ستانلس ستيل مع إطار خشبي' or p->>'description' <> 'رف من الستانلس ستيل.' then raise exception 'kitchen words: %', p; end if;
  if e->'bundle'->1->>'name' <> 'طقم أطباق ستانلس ستيل' then raise exception 'piece names: %', e->'bundle'; end if;
  if e->'bundle'->0->>'image' <> 'c15cdc88-0517-4c03-a6c8-90b07d23ac91.jpg' or e->'bundle'->1->>'image' <> 'studio-9fbd7fef-89d7-5aee-82f0-a5fc5a053198.jpg' then raise exception 'piece pictures: %', e->'bundle'; end if;
end $$;
\ir ../docs/handoff/undo/texts-of-session-j-undo.sql
do $$ begin if exists (select 1 from seen s join public.brain_listings b on b.listing_id = s.listing where b.page <> s.page or b.extras <> s.extras) then raise exception 'the undo does not give the same pages'; end if; end $$;
rollback;
