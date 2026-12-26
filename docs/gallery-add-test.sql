-- Rollback-only test for docs/handoff/pictures-gallery/1-function.sql (extra gallery pictures, prepared 26 Dec 2026, not applied yet).
begin;
\ir handoff/pictures-gallery/1-function.sql
do $$
declare res jsonb; page jsonb := '{"title":"مغرفة ستيل","subtitle":"","description":"وصف المنتج.","bullets":["نقطة"],"specs":[],"faq":[],"seo":{"slug":"steel-ladle"}}';
  m text := '11111111-2222-3333-4444-555555555555.jpg'; g1 text := '21111111-2222-3333-4444-555555555555.png'; g2 text := '31111111-2222-3333-4444-555555555555.jpg';
  st text := 'studio-aaaaaaaa-2222-3333-4444-555555555555.jpg'; a uuid; before jsonb; items jsonb; r text; ok boolean;
begin
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
  values ('ae', 'GALT0001', 900000931, 0, 'product', 'steel ladle', '{}', jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/' || m, 'https://media.taager.com/' || g1, 'https://media.taager.com/' || g2))), '{"price":60,"originalPrice":40,"profit":20}');
  res := public.brain_publish_prepared('ae', jsonb_build_array(jsonb_build_object('product_id', 900000931, 'variation_id', 0, 'price_minor', 7900, 'category', 'kitchen', 'content', page, 'pictures', jsonb_build_array(jsonb_build_object('id', m, 'alt', 'مغرفة')))), 'test');
  select listing_id into a from public.brain_listings where store_code = 'ae' and sku = 'GALT0001';
  if a is null then raise exception 'the test product is not on the store: %', res; end if;
  items := jsonb_build_array(jsonb_build_object('listing_id', a, 'product_id', 900000931, 'main', m, 'add', jsonb_build_array(jsonb_build_object('id', g1, 'alt', 'يد المغرفة عن قرب'), jsonb_build_object('id', st, 'alt', 'المغرفة على خلفية بيضاء'))));

  -- Before 29 December it refuses (when the clock is already past it, there is nothing to refuse).
  if now() < timestamptz '2026-12-29 00:00+00' then
    ok := false; begin perform public.brain_add_gallery('ae', items); exception when others then ok := sqlerrm = 'not_before_29_december'; end;
    if not ok then raise exception 'ran before 29 December'; end if;
  end if;
  perform set_config('yawmiyati.gallery_test', 'on', true);

  select to_jsonb(l) into before from public.brain_listings l where listing_id = a;
  -- A cleaned picture that is not stored, a photo of another product, another main picture, a repeat, no description, an unknown product: left out, nothing changes.
  foreach r in array array['cleaned_picture_not_stored', 'main_picture_changed', 'repeated_picture', 'no_description', 'one_to_four_pictures', 'not_on_the_store'] loop
    res := public.brain_add_gallery('ae', case r
      when 'cleaned_picture_not_stored' then items
      when 'main_picture_changed' then jsonb_set(items, '{0,main}', to_jsonb(g2))
      when 'repeated_picture' then jsonb_set(items, '{0,add,1,id}', to_jsonb(m))
      when 'no_description' then jsonb_set(items, '{0,add,0,alt}', '""')
      when 'one_to_four_pictures' then jsonb_set(items, '{0,add}', '[]')
      else jsonb_set(items, '{0,product_id}', '900000999') end);
    if res->'left_out'->0->>'reason' is distinct from r or (res->>'products')::int <> 0 then raise exception 'expected %, got %', r, res; end if;
  end loop;
  if before is distinct from (select to_jsonb(l) from public.brain_listings l where listing_id = a) then raise exception 'a refused item changed the product'; end if;
  insert into storage.objects(bucket_id, name) values ('product-media', 'studio/' || substr(st, 8)), ('product-media', 'studio/360/' || substr(st, 8));
  res := public.brain_add_gallery('ae', jsonb_set(items, '{0,add,0,id}', '"91111111-2222-3333-4444-555555555555.jpg"'));
  if res->'left_out'->0->>'reason' <> 'not_taagers_photo' then raise exception 'foreign photo: %', res; end if;

  -- It works: the main picture stays first and approved, the new ones follow, the gallery is recorded as looked at; price, page and state stay.
  res := public.brain_add_gallery('ae', items);
  if (res->>'products')::int <> 1 or (res->>'pictures')::int <> 2 then raise exception 'not added: %', res; end if;
  if (select media->0 from public.brain_listings where listing_id = a) is distinct from before->'media'->0
    or (select extras->>'main_picture_ok' from public.brain_listings where listing_id = a) <> m
    or (select extras->'gallery_ok' from public.brain_listings where listing_id = a) <> jsonb_build_array(m, g1, st)
    or (select jsonb_agg(x->>'id') from public.brain_listings l, jsonb_array_elements(l.media) x where l.listing_id = a) <> jsonb_build_array(m, g1, st) then raise exception 'gallery'; end if;
  if (before - 'media' - 'extras' - 'updated_at' - 'page_changed_at') is distinct from (select to_jsonb(l) - 'media' - 'extras' - 'updated_at' - 'page_changed_at' from public.brain_listings l where listing_id = a)
    or (before->'extras') - 'gallery_ok' - 'pictures_pinned' is distinct from (select l.extras - 'gallery_ok' - 'pictures_pinned' from public.brain_listings l where listing_id = a) then raise exception 'something else changed'; end if;

  -- The nightly checks are satisfied, and a second run changes nothing.
  update public.stores set catalog_release_enabled = true where code = 'ae';
  perform public.public_snapshot_refresh('ae');
  res := public.store_integrity_check('ae');
  if (res->>'galleries_unreviewed')::int <> 0 or (res->>'gallery_repeats')::int <> 0 then raise exception 'integrity: %', res; end if;
  res := public.brain_add_gallery('ae', items);
  if res->'left_out'->0->>'reason' <> 'already_added' then raise exception 'twice: %', res; end if;
  if has_function_privilege('anon', 'public.brain_add_gallery(text,jsonb)', 'execute') or has_function_privilege('authenticated', 'public.brain_add_gallery(text,jsonb)', 'execute') then raise exception 'rights'; end if;
end $$;
rollback;
