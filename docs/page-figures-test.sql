-- Rollback-only test of 20270112130000_page_figures.sql: a page kept before a correction comes back exactly, and only a page nobody changed since.
begin;
do $$
declare a uuid; before jsonb; after_ jsonb; r jsonb; n integer; ok boolean; t text;
  m text := '11111111-2222-3333-4444-555555555555.jpg'; g1 text := '21111111-2222-3333-4444-555555555555.png';
  page jsonb := '{"title":"مغرفة ستيل","subtitle":"","description":"وصف المنتج.","benefit_line":"تغرف بسهولة.","bullets":["نقطة"],"specs":[{"label":"اللون","value":"فضي"}],"in_box":["مغرفة"],"how_to_use":["اغسلها قبل الاستخدام."],"faq":[{"q":"ما لونها؟","a":"فضي."}],"tags":["مطبخ"],"issues":[],"language_notes":[],"seo":{"slug":"kept-ladle","title":"مغرفة","meta_description":"مغرفة ستيل للمطبخ.","keywords":["مغرفة"]}}';
begin
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
  values ('ae', 'KEPT0001', 900000951, 0, 'product', 'steel ladle', '{}', jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/' || m, 'https://media.taager.com/' || g1))), '{"price":60,"originalPrice":40,"profit":20}');
  r := public.brain_publish_prepared('ae', jsonb_build_array(jsonb_build_object('product_id', 900000951, 'variation_id', 0, 'price_minor', 7900, 'category', 'kitchen', 'content', page, 'pictures', jsonb_build_array(jsonb_build_object('id', m, 'alt', 'مغرفة')))), 'test');
  select listing_id into a from public.brain_listings where store_code = 'ae' and sku = 'KEPT0001';
  if a is null then raise exception 'the test product is not on the store: %', r; end if;
  update public.listing_variants set stock_state = 'unavailable' where listing_id = a;
  select jsonb_build_object('b', to_jsonb(b) - array['updated_at', 'page_changed_at'], 'title', c.title, 'status', c.status, 'stock', v.stock_state, 'price', v.price_minor) into before
    from public.brain_listings b join public.country_listings c on c.id = b.listing_id join public.listing_variants v on v.listing_id = b.listing_id where b.listing_id = a;

  if public.page_copy_keep('t', array[a]) <> 1 or public.page_copy_keep('t', array[a]) <> 0 then raise exception 'kept once, never overwritten'; end if;
  r := public.brain_apply_corrections('ae', (select jsonb_build_array(jsonb_build_object('listing_id', a, 'product_id', 900000951, 'was_page', md5(b.page::text), 'was_main', m,
      'was_build', (select md5(x.content::text) from public.brain_product_analysis x where (x.run_id, x.product_id) = (b.run_id, b.taager_product_id)),
      'content', '{"title":"مغرفة زرقاء","specs":[{"label":"اللون","value":"أزرق"}]}'::jsonb, 'pictures', jsonb_build_array(jsonb_build_object('id', g1, 'alt', 'مغرفة زرقاء')))) from public.brain_listings b where b.listing_id = a));
  if (r->>'products')::integer <> 1 then raise exception 'not corrected: %', r; end if;

  -- Somebody changed the page long after: it stays, unless it is forced.
  update public.page_copies set copied_at = now() - interval '2 days' where copied_for = 't';
  r := public.page_copy_back('t');
  if (r->>'back')::integer <> 0 or r->'left_out'->0->>'reason' <> 'changed_since' then raise exception 'a later change was lost: %', r; end if;
  update public.page_copies set copied_at = now() where copied_for = 't';
  r := public.page_copy_back('t');
  if (r->>'back')::integer <> 1 then raise exception 'not put back: %', r; end if;
  select jsonb_build_object('b', to_jsonb(b) - array['updated_at', 'page_changed_at'], 'title', c.title, 'status', c.status, 'stock', v.stock_state, 'price', v.price_minor) into after_
    from public.brain_listings b join public.country_listings c on c.id = b.listing_id join public.listing_variants v on v.listing_id = b.listing_id where b.listing_id = a;
  if after_ is distinct from before then raise exception 'not the same: % / %', before, after_; end if;

  -- Closed to visitors.
  foreach t in array array['anon', 'authenticated'] loop
    if has_table_privilege(t, 'public.page_copies', 'select') or has_function_privilege(t, 'public.page_copy_keep(text, uuid[])', 'execute') or has_function_privilege(t, 'public.page_copy_back(text, boolean)', 'execute') then raise exception 'open to %', t; end if;
  end loop;
  raise notice 'page-figures-test passed';
end $$;
rollback;
