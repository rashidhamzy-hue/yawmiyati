-- Rollback-only test for docs/handoff/main-pictures/1-function.sql (main pictures, prepared 27 Dec 2026, not applied yet).
begin;
\ir handoff/main-pictures/1-function.sql
\ir handoff/pictures-gallery/1-function.sql
do $$
declare res jsonb; page jsonb := '{"title":"مغرفة ستيل","subtitle":"","description":"وصف المنتج.","benefit_line":"تغرف بسهولة.","bullets":["نقطة"],"specs":[],"in_box":["مغرفة"],"how_to_use":[],"tags":[],"faq":[],"seo":{"slug":"steel-ladle","title":"مغرفة","meta_description":"مغرفة ستيل"}}';
  m text := '11111111-2222-3333-4444-555555555555.jpg'; g1 text := '21111111-2222-3333-4444-555555555555.png'; g2 text := '31111111-2222-3333-4444-555555555555.jpg';
  st text := 'studio-aaaaaaaa-2222-3333-4444-555555555555.jpg'; a uuid; o uuid; z uuid; before jsonb; other jsonb; item jsonb; alt_ jsonb; last_ jsonb; bad jsonb; r text; ok boolean; now_ jsonb; ranks text;
  k_free text[] := array['media', 'extras', 'not_featured', 'updated_at', 'page_changed_at'];
begin
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
  select 'ae', s, n, 0, 'product', 'steel ladle', '{}', jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/' || m, 'https://media.taager.com/' || g1, 'https://media.taager.com/' || g2))), '{"price":60,"originalPrice":40,"profit":20}'
    from (values ('MAINT0001', 900000951), ('MAINT0002', 900000952), ('MAINT0003', 900000953)) t(s, n);
  res := public.brain_publish_prepared('ae', (select jsonb_agg(jsonb_build_object('product_id', n, 'variation_id', 0, 'price_minor', 7900, 'category', 'kitchen', 'content', jsonb_set(page, '{seo,slug}', to_jsonb('steel-ladle-' || n)), 'pictures', jsonb_build_array(jsonb_build_object('id', m, 'alt', 'مغرفة على خلفية بيضاء')))) from (values (900000951), (900000952), (900000953)) t(n)), 'test');
  select listing_id into a from public.brain_listings where store_code = 'ae' and sku = 'MAINT0001';
  select listing_id into o from public.brain_listings where store_code = 'ae' and sku = 'MAINT0002';
  select listing_id into z from public.brain_listings where store_code = 'ae' and sku = 'MAINT0003';
  update public.brain_listings set price_minor = 8800, extras = extras || '{"figures_ok":[7],"quantity_offers":[{"quantity":2,"price_minor":15000}],"bundle_picture_ok":"x"}' where listing_id = a;
  update public.listing_variants set price_minor = 8800, stock_state = 'unavailable' where listing_id = a;
  update public.brain_product_analysis set content = jsonb_set(content, '{pictures}', '{"main_ok":false,"kept":1}') where store_code = 'ae' and product_id = 900000951;
  select to_jsonb(l) into before from public.brain_listings l where listing_id = a; select to_jsonb(l) into other from public.brain_listings l where listing_id = o;
  item := jsonb_build_object('listing_id', a, 'product_id', 900000951, 'was_title', 'مغرفة ستيل', 'was_page', md5((before->'page')::text), 'was_pictures', jsonb_build_array(m),
    'pictures', jsonb_build_array(jsonb_build_object('id', st, 'alt', 'المغرفة على خلفية بيضاء'), jsonb_build_object('id', g1, 'alt', 'المغرفة في المطبخ')));
  alt_ := jsonb_build_object('listing_id', o, 'product_id', 900000952, 'was_title', 'مغرفة ستيل', 'was_pictures', jsonb_build_array(m), 'alt', 'مغرفة على طاولة خشبية');
  last_ := jsonb_build_object('listing_id', z, 'product_id', 900000953, 'was_title', 'مغرفة ستيل', 'was_pictures', jsonb_build_array(m), 'last', true);

  if now() < timestamptz '2026-12-29 00:00+00' then
    ok := false; begin perform public.brain_set_main_pictures('ae', jsonb_build_array(item)); exception when others then ok := sqlerrm = 'not_before_29_december'; end;
    if not ok then raise exception 'ran before 29 December'; end if;
  end if;
  perform set_config('yawmiyati.main_pictures_test', 'on', true); perform set_config('yawmiyati.gallery_test', 'on', true);

  -- Left out, and nothing changes.
  foreach r in array array['cleaned_picture_not_stored', 'page_changed', 'title', 'pictures_changed', 'main_picture_changed', 'repeated_picture', 'no_description', 'no alt', 'one_to_twelve_pictures', 'invalid_item', 'not_on_the_store', 'wrong store'] loop
    bad := case r when 'cleaned_picture_not_stored' then item when 'page_changed' then jsonb_set(item, '{was_page}', '"x"') when 'title' then jsonb_set(item, '{was_title}', '"x"')
      when 'pictures_changed' then jsonb_set(item, '{was_pictures}', jsonb_build_array(m, g2)) when 'main_picture_changed' then jsonb_set(alt_, '{was_pictures}', jsonb_build_array(g2))
      when 'repeated_picture' then jsonb_set(item, '{pictures,1,id}', to_jsonb(st)) when 'no_description' then jsonb_set(item, '{pictures,1,alt}', '""') when 'no alt' then jsonb_set(alt_, '{alt}', '" "')
      when 'one_to_twelve_pictures' then jsonb_set(item, '{pictures}', '[]') when 'invalid_item' then item - 'pictures' when 'not_on_the_store' then jsonb_set(item, '{product_id}', '900000999') else item end;
    res := public.brain_set_main_pictures(case when r = 'wrong store' then 'sa' else 'ae' end, jsonb_build_array(bad));
    if res->'left_out'->0->>'reason' is distinct from (case r when 'wrong store' then 'not_on_the_store' when 'title' then 'page_changed' when 'no alt' then 'no_description' else r end) then raise exception 'expected %, got %', r, res; end if;
  end loop;
  insert into storage.objects(bucket_id, name) values ('product-media', 'studio/' || substr(st, 8)), ('product-media', 'studio/360/' || substr(st, 8));
  res := public.brain_set_main_pictures('ae', jsonb_build_array(jsonb_set(item, '{pictures,1,id}', '"91111111-2222-3333-4444-555555555555.jpg"')));
  if res->'left_out'->0->>'reason' <> 'not_taagers_photo' then raise exception 'foreign photo: %', res; end if;
  if before is distinct from (select to_jsonb(l) from public.brain_listings l where listing_id = a) or other is distinct from (select to_jsonb(l) from public.brain_listings l where listing_id = o) then raise exception 'a refused item changed a product'; end if;

  -- It works, and only on what it should.
  res := public.brain_set_main_pictures('ae', jsonb_build_array(item, alt_, last_));
  if (res->>'new_main_pictures')::int <> 1 or (res->>'descriptions')::int <> 1 or (res->>'last_in_lists')::int <> 1 or jsonb_array_length(res->'left_out') <> 0 then raise exception 'not done: %', res; end if;
  select to_jsonb(l) into now_ from public.brain_listings l where listing_id = a;
  if now_->'media' <> item->'pictures' or now_->'extras'->>'main_picture_ok' <> st or now_->'extras'->'gallery_ok' <> jsonb_build_array(st, g1) or now_->'extras'->>'bundle_picture_ok' <> st or (now_->>'not_featured')::boolean then raise exception 'pictures: %', now_; end if;
  if (before - k_free) is distinct from (now_ - k_free) or (before->'extras') - array['main_picture_ok', 'gallery_ok', 'bundle_picture_ok', 'pictures_pinned'] is distinct from (now_->'extras') - array['main_picture_ok', 'gallery_ok', 'bundle_picture_ok', 'pictures_pinned']
    or (select stock_state || price_minor from public.listing_variants where listing_id = a) <> 'unavailable8800' then raise exception 'something else changed'; end if;
  if (select content->'pictures' from public.brain_product_analysis where store_code = 'ae' and product_id = 900000951) <> '{"main_ok":true,"kept":1}' then raise exception 'still last in lists'; end if;
  select to_jsonb(l) into now_ from public.brain_listings l where listing_id = o;
  if now_->'media' <> jsonb_build_array(jsonb_build_object('id', m, 'alt', 'مغرفة على طاولة خشبية')) or (now_ - array['media', 'updated_at', 'page_changed_at']) is distinct from (other - array['media', 'updated_at', 'page_changed_at']) then raise exception 'description: %', now_; end if;
  if not (select not_featured from public.brain_listings where listing_id = z) or (select content->'pictures'->>'main_ok' from public.brain_product_analysis where store_code = 'ae' and product_id = 900000953) <> 'false' then raise exception 'not last'; end if;

  -- The extra pictures come after it: a description stays, a product with a new gallery is skipped; then the second run of both changes nothing.
  res := public.brain_add_gallery('ae', jsonb_build_array(jsonb_build_object('listing_id', o, 'product_id', 900000952, 'main', m, 'add', jsonb_build_array(jsonb_build_object('id', g2, 'alt', 'يد المغرفة'))), jsonb_build_object('listing_id', a, 'product_id', 900000951, 'main', m, 'add', jsonb_build_array(jsonb_build_object('id', g1, 'alt', 'المغرفة في المطبخ')))));
  if (res->>'products')::int <> 1 or res->'left_out'->0->>'reason' <> 'main_picture_changed' or (select media->0->>'alt' from public.brain_listings where listing_id = o) <> 'مغرفة على طاولة خشبية' then raise exception 'extra pictures: %', res; end if;
  select jsonb_agg(to_jsonb(l) order by listing_id) into before from public.brain_listings l where listing_id in (a, o, z);
  res := public.brain_set_main_pictures('ae', jsonb_build_array(item, alt_, last_));
  if (res->>'already_done')::int <> 3 or before is distinct from (select jsonb_agg(to_jsonb(l) order by listing_id) from public.brain_listings l where listing_id in (a, o, z)) then raise exception 'twice: %', res; end if;
  -- A weak new picture: shown first, and the product goes last and out of the ads.
  bad := jsonb_build_object('listing_id', z, 'product_id', 900000953, 'was_title', 'مغرفة ستيل', 'was_pictures', jsonb_build_array(m), 'last', true, 'pictures', jsonb_build_array(jsonb_build_object('id', g2, 'alt', 'مغرفة على لوح')));
  update public.brain_listings set not_featured = false where listing_id = z;
  res := public.brain_set_main_pictures('ae', jsonb_build_array(bad));
  if (res->>'new_main_pictures')::int <> 1 or (res->>'last_in_lists')::int <> 1 or not (select not_featured and media->0->>'id' = g2 from public.brain_listings where listing_id = z) then raise exception 'weak: %', res; end if;
  if (public.brain_set_main_pictures('ae', jsonb_build_array(bad))->>'already_done')::int <> 1 then raise exception 'weak twice'; end if;
  perform public.brain_retire_listing('ae', array[o], 'test: taken off sale');
  res := public.brain_set_main_pictures('ae', jsonb_build_array(jsonb_set(alt_, '{alt}', '"مغرفة على لوح"')));
  if res->'left_out'->0->>'reason' <> 'off_sale' then raise exception 'off sale: %', res; end if;
  if has_function_privilege('anon', 'public.brain_set_main_pictures(text,jsonb)', 'execute') or has_function_privilege('authenticated', 'public.brain_set_main_pictures(text,jsonb)', 'execute') then raise exception 'rights'; end if;
end $$;
rollback;
