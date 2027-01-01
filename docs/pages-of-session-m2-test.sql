-- Rollback-only test of 20270201120000_pages_of_session_m2.sql and its undo, on made-up products that carry the old sentences. Practice copy only (it reads the two files).
begin;
create temp table seen(store text, listing uuid, id bigint, page jsonb, extras jsonb, price integer);
do $$
declare p record; r jsonb; v_page jsonb; m text;
begin
  for p in select * from (values ('sa', 20708, 'SATESTCABINET', 'organize', ''), ('sa', 21586, 'SATESTSPRAY', 'car', ''), ('iq', 900000971, 'IQTESTSTEAM', 'cleaning', ' | يوميّاتي')) v(store, id, sku, section, tail) loop
    m := '11111111-2222-3333-4444-' || lpad(p.id::text, 12, '0') || '.jpg';
    insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
      values (p.store, p.sku, p.id, 0, 'product', 'made up', '{}', jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/' || m))), case p.store when 'iq' then '{"price":60000,"originalPrice":45000,"profit":15000}'::jsonb else '{"price":600,"originalPrice":500,"profit":100}' end);
    v_page := jsonb_build_object('title', 'منتج للتجربة في البيت', 'subtitle', '', 'description', 'خزانة للبيت.' || E'\n\n' || 'كل دور له باب يُفتح بمقبض، وخامته شفافة.', 'benefit_line', 'يرتّب أغراضك.', 'bullets', '["نقطة"]'::jsonb,
      'specs', '[{"label":"عدد الأبواب","value":"10 أبواب"}]'::jsonb, 'in_box', '[]'::jsonb, 'how_to_use', '["اغسله قبل الاستخدام."]'::jsonb,
      'faq', '[{"q":"كم منشفة تصلني؟","a":"تصلك 4 مناشف، واحدة مع كل عبوة، وتظهر واحدة منها فقط في الصورة. ومع كل عبوة رأس بخاخ."}]'::jsonb, 'tags', '["بيت"]'::jsonb, 'issues', '[]'::jsonb, 'image_alt', 'صورة المنتج', 'category', p.section,
      'seo', jsonb_build_object('slug', 'made-up-' || p.id, 'title', 'عنوان بحث لمنتج البيت', 'meta_description', 'وصف قصير للمنتج في البيت.', 'keywords', '["منتج بيت"]'::jsonb));
    r := public.brain_publish_prepared(p.store, jsonb_build_array(jsonb_build_object('product_id', p.id, 'variation_id', 0, 'price_minor', case p.store when 'iq' then 69000000 else 79900 end, 'category', p.section, 'content', v_page,
      'pictures', jsonb_build_array(jsonb_build_object('id', m, 'alt', 'صورة المنتج')))), 'test');
    if not exists (select 1 from public.brain_listings where sku = p.sku and store_code = p.store) then raise exception 'not on the store: %', r; end if;
    update public.brain_listings set page = jsonb_set(page, '{seo,title}', to_jsonb((page->'seo'->>'title') || p.tail)) where sku = p.sku and store_code = p.store and p.tail <> '';
  end loop;
  insert into seen select store_code, listing_id, taager_product_id, page, extras, price_minor from public.brain_listings where sku in ('SATESTCABINET', 'SATESTSPRAY', 'IQTESTSTEAM');
end $$;
\ir ../supabase/migrations/20270201120000_pages_of_session_m2.sql
do $$
declare p jsonb;
begin
  select page into p from public.brain_listings where sku = 'SATESTCABINET'; if p::text like '%10 أبواب%' or p->>'description' not like '%لكل دور باب من درفتين بمقبضين، وخامته شفافة.' then raise exception 'cabinet: %', p; end if;
  select page into p from public.brain_listings where sku = 'SATESTSPRAY'; if p->'faq'->0->>'a' <> 'تصلك 4 مناشف، واحدة مع كل عبوة، والصورة لا تعرضها كلها. ومع كل عبوة رأس بخاخ.' then raise exception 'spray: %', p; end if;
  select page into p from public.brain_listings where sku = 'IQTESTSTEAM'; if p->'seo'->>'title' <> 'عنوان بحث لمنتج البيت | سوق هنا' then raise exception 'name: %', p->'seo'; end if;
  if exists (select 1 from seen s join public.brain_listings b on b.listing_id = s.listing where b.price_minor <> s.price or b.extras <> s.extras) then raise exception 'a price or a picture changed'; end if;
end $$;
\ir ../docs/handoff/undo/pages-of-session-m2-undo.sql
do $$ begin if exists (select 1 from seen s join public.brain_listings b on b.listing_id = s.listing where b.page <> s.page or b.extras <> s.extras) then raise exception 'the undo does not give the same pages'; end if; end $$;
rollback;
