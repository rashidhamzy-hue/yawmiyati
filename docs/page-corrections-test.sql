-- Rollback-only test for docs/handoff/corrections/1-function.sql (page corrections, prepared 27 Dec 2026, not applied yet).
begin;
\ir handoff/corrections/1-function.sql
do $$
declare res jsonb; page jsonb := '{"title":"مغرفة ستيل","subtitle":"","description":"وصف المنتج.","benefit_line":"تغرف بسهولة.","bullets":["نقطة"],"specs":[{"label":"اللون","value":"أحمر"}],"in_box":["مغرفة"],"how_to_use":[],"tags":[],"faq":[],"seo":{"slug":"steel-ladle","title":"مغرفة","meta_description":"مغرفة ستيل"}}';
  m text := '11111111-2222-3333-4444-555555555555.jpg'; g1 text := '21111111-2222-3333-4444-555555555555.png'; g2 text := '31111111-2222-3333-4444-555555555555.jpg';
  st text := 'studio-aaaaaaaa-2222-3333-4444-555555555555.jpg'; gone text := '41111111-2222-3333-4444-555555555555.jpg'; a uuid; o uuid; before jsonb; other jsonb; item jsonb; bad jsonb; r text; ok boolean; now_ jsonb; status_ text; stock jsonb;
begin
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
  select 'ae', s, n, 0, 'product', 'steel ladle', '{}', jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/' || m, 'https://media.taager.com/' || g1, 'https://media.taager.com/' || g2))), '{"price":60,"originalPrice":40,"profit":20}'
    from (values ('CORT0001', 900000941), ('CORT0002', 900000942)) t(s, n);
  res := public.brain_publish_prepared('ae', (select jsonb_agg(jsonb_build_object('product_id', n, 'variation_id', 0, 'price_minor', 7900, 'category', 'kitchen', 'content', jsonb_set(page, '{seo,slug}', to_jsonb('steel-ladle-' || n)), 'pictures', jsonb_build_array(jsonb_build_object('id', m, 'alt', 'مغرفة')))) from (values (900000941), (900000942)) t(n)), 'test');
  select listing_id into a from public.brain_listings where store_code = 'ae' and sku = 'CORT0001';
  select listing_id into o from public.brain_listings where store_code = 'ae' and sku = 'CORT0002';
  if a is null or o is null then raise exception 'the test products are not on the store: %', res; end if;
  -- Since publication: another price, a hand-made offer, a confirmed figure, and out of stock.
  update public.brain_listings set price_minor = 8800, extras = extras || '{"figures_ok":[7],"quantity_offers":[{"quantity":2,"price_minor":15000}],"bundle_picture_ok":"x"}' where listing_id = a;
  update public.listing_variants set price_minor = 8800, stock_state = 'unavailable' where listing_id = a;
  -- The live page was edited after the build: its own subtitle must stay.
  update public.brain_listings l set page = l.page || '{"subtitle":"سطر كُتب بعد البناء"}' where l.listing_id = a;
  select to_jsonb(l) into before from public.brain_listings l where listing_id = a;
  select to_jsonb(l) into other from public.brain_listings l where listing_id = o;
  select status into status_ from public.country_listings where id = a; select to_jsonb(v) into stock from public.listing_variants v where listing_id = a;
  select jsonb_build_object('listing_id', a, 'product_id', 900000941, 'was_page', md5(l.page::text), 'was_build', md5(c.content::text), 'was_main', m,
      'content', '{"specs":[{"label":"اللون","value":"أزرق"}],"title":"مغرفة ستيل زرقاء"}'::jsonb, 'figures', '[12]'::jsonb,
      'pictures', jsonb_build_array(jsonb_build_object('id', g1, 'alt', 'مغرفة زرقاء'), jsonb_build_object('id', st, 'alt', 'المغرفة على خلفية بيضاء')))
    into item from public.brain_listings l join public.brain_product_analysis c on (c.run_id, c.product_id) = (l.run_id, l.taager_product_id) where l.listing_id = a;

  if now() < timestamptz '2026-12-29 00:00+00' then
    ok := false; begin perform public.brain_apply_corrections('ae', jsonb_build_array(item)); exception when others then ok := sqlerrm = 'not_before_29_december'; end;
    if not ok then raise exception 'ran before 29 December'; end if;
  end if;
  perform set_config('yawmiyati.corrections_test', 'on', true);

  -- Left out, and nothing changes.
  foreach r in array array['cleaned_picture_not_stored', 'page_changed', 'build_changed', 'main_picture_changed', 'pictures_changed', 'repeated_picture', 'no_description', 'one_to_twelve_pictures', 'invalid_content', 'not_on_the_store', 'wrong store'] loop
    bad := case r when 'cleaned_picture_not_stored' then item when 'page_changed' then jsonb_set(item, '{was_page}', '"x"') when 'build_changed' then jsonb_set(item, '{was_build}', '"x"')
      when 'main_picture_changed' then jsonb_set(item, '{was_main}', to_jsonb(g2)) when 'pictures_changed' then item || jsonb_build_object('was_pictures', jsonb_build_array(m, g2)) when 'repeated_picture' then jsonb_set(item, '{pictures,1,id}', to_jsonb(g1)) when 'no_description' then jsonb_set(item, '{pictures,0,alt}', '""')
      when 'one_to_twelve_pictures' then jsonb_set(item, '{pictures}', '[]') when 'invalid_content' then jsonb_set(item, '{content}', '{"issues":["x"]}') when 'not_on_the_store' then jsonb_set(item, '{product_id}', '900000999') else item end;
    res := public.brain_apply_corrections(case when r = 'wrong store' then 'sa' else 'ae' end, jsonb_build_array(bad));
    if res->'left_out'->0->>'reason' is distinct from (case when r = 'wrong store' then 'not_on_the_store' else r end) or (res->>'products')::int <> 0 then raise exception 'expected %, got %', r, res; end if;
  end loop;
  insert into storage.objects(bucket_id, name) values ('product-media', 'studio/' || substr(st, 8)), ('product-media', 'studio/360/' || substr(st, 8));
  res := public.brain_apply_corrections('ae', jsonb_build_array(jsonb_set(item, '{pictures,0,id}', '"91111111-2222-3333-4444-555555555555.jpg"')));
  if res->'left_out'->0->>'reason' <> 'not_taagers_photo' then raise exception 'foreign photo: %', res; end if;
  -- A page the publish rules refuse is undone, and the product after it still goes through.
  res := public.brain_apply_corrections('ae', jsonb_build_array(jsonb_set(item, '{content}', '{"description":""}')));
  if res->'left_out'->0->>'reason' not like 'not_republished%' then raise exception 'refused page: %', res; end if;
  if before is distinct from (select to_jsonb(l) from public.brain_listings l where listing_id = a) then raise exception 'a refused item changed the product'; end if;

  -- It works: the page, the pictures and their approval change; price, offers, stock, state and the other product do not.
  res := public.brain_apply_corrections('ae', jsonb_build_array(jsonb_set(item, '{content}', '{"description":""}'), item));
  if (res->>'products')::int <> 1 or jsonb_array_length(res->'left_out') <> 1 then raise exception 'not corrected: %', res; end if;
  select to_jsonb(l) into now_ from public.brain_listings l where listing_id = a;
  if now_->'page'->>'title' <> 'مغرفة ستيل زرقاء' or now_->'page'->'specs'->0->>'value' <> 'أزرق' or (now_->'page') - 'title' - 'specs' is distinct from (before->'page') - 'title' - 'specs' then raise exception 'page: %', now_->'page'; end if;
  if (select title from public.country_listings where id = a) <> 'مغرفة ستيل زرقاء' then raise exception 'listing title'; end if;
  if now_->'media' <> item->'pictures' or now_->'extras'->>'main_picture_ok' <> g1 or now_->'extras'->'gallery_ok' <> jsonb_build_array(g1, st) or now_->'extras'->>'bundle_picture_ok' <> g1 or now_->'extras'->'figures_ok' <> '[7, 12]' then raise exception 'pictures: %', now_->'extras'; end if;
  if (before - array['page', 'media', 'extras', 'updated_at', 'page_changed_at']) is distinct from (now_ - array['page', 'media', 'extras', 'updated_at', 'page_changed_at'])
    or (before->'extras') - array['main_picture_ok', 'gallery_ok', 'bundle_picture_ok', 'pictures_pinned', 'figures_ok'] is distinct from (now_->'extras') - array['main_picture_ok', 'gallery_ok', 'bundle_picture_ok', 'pictures_pinned', 'figures_ok']
    or status_ is distinct from (select status from public.country_listings where id = a) or stock - 'updated_at' is distinct from (select to_jsonb(v) - 'updated_at' from public.listing_variants v where listing_id = a) then raise exception 'something else changed'; end if;
  if other is distinct from (select to_jsonb(l) from public.brain_listings l where listing_id = o) then raise exception 'the other product changed'; end if;

  -- Twice changes nothing.
  res := public.brain_apply_corrections('ae', jsonb_build_array(item));
  if (res->>'already_done')::int <> 1 or (res->>'products')::int <> 0 or now_ is distinct from (select to_jsonb(l) from public.brain_listings l where listing_id = a) then raise exception 'twice: %', res; end if;
  -- Only the description of today's picture, on the other product; then a product off sale is left alone.
  bad := jsonb_build_object('listing_id', o, 'product_id', 900000942, 'was_page', md5((other->'page')::text), 'was_main', m, 'alt', 'مغرفة على طاولة');
  res := public.brain_apply_corrections('ae', jsonb_build_array(bad));
  if (res->>'products')::int <> 1 or (select media->0->>'alt' from public.brain_listings where listing_id = o) <> 'مغرفة على طاولة' then raise exception 'alt: %', res; end if;
  perform public.brain_retire_listing('ae', array[o], 'test: taken off sale');
  res := public.brain_apply_corrections('ae', jsonb_build_array(jsonb_set(bad, '{alt}', '"مغرفة على لوح"')));
  if res->'left_out'->0->>'reason' <> 'off_sale' then raise exception 'off sale: %', res; end if;
  -- Several pictures of one product (second session): one is dropped, one added, one gets another description; a kept picture needs no proof, even when
  -- Taager no longer lists it; the text stays; a gallery that changed since is left alone.
  update public.brain_listings set media = jsonb_build_array(jsonb_build_object('id', g1, 'alt', 'مغرفة زرقاء'), jsonb_build_object('id', gone, 'alt', 'مغرفة قديمة'), jsonb_build_object('id', m, 'alt', 'مغرفة')) where listing_id = a;
  select to_jsonb(l) into before from public.brain_listings l where listing_id = a;
  bad := jsonb_build_object('listing_id', a, 'product_id', 900000941, 'was_page', md5((before->'page')::text), 'was_main', g1, 'was_pictures', jsonb_build_array(g1, gone, m),
    'pictures', jsonb_build_array(jsonb_build_object('id', gone, 'alt', 'مغرفة على لوح خشبي'), jsonb_build_object('id', g1, 'alt', 'مغرفة زرقاء'), jsonb_build_object('id', g2, 'alt', 'يد المغرفة من قريب')));
  res := public.brain_apply_corrections('ae', jsonb_build_array(jsonb_set(bad, '{was_pictures}', jsonb_build_array(g1, m))));
  if res->'left_out'->0->>'reason' <> 'pictures_changed' then raise exception 'changed gallery: %', res; end if;
  res := public.brain_apply_corrections('ae', jsonb_build_array(bad));
  select to_jsonb(l) into now_ from public.brain_listings l where listing_id = a;
  if (res->>'products')::int <> 1 or now_->'media' <> bad->'pictures' or now_->'extras'->>'main_picture_ok' <> gone or now_->'extras'->'gallery_ok' <> jsonb_build_array(gone, g1, g2) or now_->'page' <> before->'page'
    or (before - array['media', 'extras', 'updated_at', 'page_changed_at']) is distinct from (now_ - array['media', 'extras', 'updated_at', 'page_changed_at']) then raise exception 'several pictures: % %', res, now_; end if;
  res := public.brain_apply_corrections('ae', jsonb_build_array(bad));
  if (res->>'already_done')::int <> 1 or now_ is distinct from (select to_jsonb(l) from public.brain_listings l where listing_id = a) then raise exception 'several pictures twice: %', res; end if;
  if has_function_privilege('anon', 'public.brain_apply_corrections(text,jsonb)', 'execute') or has_function_privilege('authenticated', 'public.brain_apply_corrections(text,jsonb)', 'execute') then raise exception 'rights'; end if;
end $$;
rollback;
