-- Rollback-only test for 20261229060000_s22_not_featured_and_prepared_publish.sql.
-- Prepared products go on the store with their flag, the catalogue says which are not featured, no offer is proposed for
-- those, and every item that breaks a money or picture rule is refused.
begin;
do $$
declare res jsonb; img text := '11111111-2222-3333-4444-555555555555.jpg'; st text := 'studio-aaaaaaaa-2222-3333-4444-555555555555.jpg'; a uuid; b uuid; c uuid;
  fin jsonb := '{"price":60,"originalPrice":40,"profit":20}'; fin0 jsonb := '{"price":60,"originalPrice":60,"profit":0,"pricingRange":{"max":100}}';
  page text := '{"title":"%s","subtitle":"","description":"وصف المنتج.","bullets":["نقطة"],"specs":[],"faq":[],"seo":{"slug":"%s"}}';
  cat jsonb; w text;
begin
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
 select 'ae', 'S22T000' || n, 900000910 + n, 0, 'product', nm, jsonb_build_object('financials', f), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/' || p))), f
   from (values (1, 'steel ladle', fin, img), (2, 'garden hose', fin0, '21111111-2222-3333-4444-555555555555.jpg'), (3, 'desk clock', fin, '31111111-2222-3333-4444-555555555555.jpg'),
                (4, 'bath mat', fin0, '41111111-2222-3333-4444-555555555555.jpg'), (5, 'wall hook', fin, '51111111-2222-3333-4444-555555555555.jpg')) v(n, nm, f, p);
 res := public.brain_publish_prepared('ae', jsonb_build_array(
   jsonb_build_object('product_id', 900000911, 'variation_id', 0, 'price_minor', 7900, 'category', 'kitchen', 'content', format(page, 'مغرفة ستيل', 'steel-ladle')::jsonb, 'pictures', jsonb_build_array(jsonb_build_object('id', img, 'alt', 'مغرفة'))),
   jsonb_build_object('product_id', 900000912, 'variation_id', 0, 'price_minor', 9500, 'not_featured', true, 'why', jsonb_build_array('profit_0_at_minimum'), 'category', 'home', 'content', format(page, 'خرطوم حديقة', 'garden-hose')::jsonb, 'pictures', jsonb_build_array(jsonb_build_object('id', st, 'alt', 'خرطوم'))),
   jsonb_build_object('product_id', 900000913, 'variation_id', 0, 'price_minor', 9500, 'category', 'home', 'content', format(page, 'ساعة مكتب', 'desk-clock')::jsonb, 'pictures', jsonb_build_array(jsonb_build_object('id', st, 'alt', 'ساعة'))),
   jsonb_build_object('product_id', 900000914, 'variation_id', 0, 'price_minor', 6900, 'not_featured', true, 'category', 'home', 'content', format(page, 'سجادة حمام', 'bath-mat')::jsonb, 'pictures', jsonb_build_array(jsonb_build_object('id', st, 'alt', 'سجادة'))),
   jsonb_build_object('product_id', 900000915, 'variation_id', 0, 'price_minor', 7900, 'category', 'home', 'content', format(page, 'خطاف جدار', 'wall-hook')::jsonb, 'pictures', jsonb_build_array(jsonb_build_object('id', 'another-shop.jpg', 'alt', 'خطاف')))), 'test');
 if (res->>'on_store')::int <> 2 then raise exception 'on store: %', res; end if;
 select string_agg(x->>'reason', ',' order by (x->>'product_id')::bigint) into w from jsonb_array_elements(res->'left_out') x;
 if w <> 'over_40_percent_and_featured,under_profit_floor,picture_not_ours_or_taagers' then raise exception 'left out: %', res; end if;
 select listing_id into a from public.brain_listings where store_code = 'ae' and sku = 'S22T0001';
 select listing_id into b from public.brain_listings where store_code = 'ae' and sku = 'S22T0002';
 if (select not_featured from public.brain_listings where listing_id = a) or not (select not_featured from public.brain_listings where listing_id = b) then raise exception 'flag'; end if;
 if (select media->0->>'id' from public.brain_listings where listing_id = b) <> st or (select extras->>'main_picture_ok' from public.brain_listings where listing_id = b) <> st
   or exists (select 1 from public.brain_listings where listing_id in (a, b) and paused is not null) then raise exception 'picture or hidden: %', (select jsonb_agg(to_jsonb(l)) from public.brain_listings l where listing_id in (a, b)); end if;

 -- The catalogue emits the key, from the prepared copy and live.
 update public.stores set catalog_release_enabled = true where code = 'ae';
 if (select jsonb_object_agg(listing_id, not_featured) from public.public_catalog_live('ae') where listing_id in (a, b)) <> jsonb_build_object(a, false, b, true) then raise exception 'live catalogue'; end if;
 perform public.public_snapshot_refresh('ae');
 if (select jsonb_object_agg(listing_id, not_featured) from public.public_catalog('ae', 100, 0) where listing_id in (a, b)) <> jsonb_build_object(a, false, b, true) then raise exception 'prepared catalogue'; end if;

 -- Offers are proposed for the featured one only; the audit, the store check and the nightly re-price know the flag.
 if (select count(*) from jsonb_array_elements(public.brain_daily_offer_inputs('ae')->'listings') l where (l->>'listing_id')::uuid in (a, b)) <> 1
   or (select count(*) from jsonb_array_elements(public.brain_daily_offer_inputs_day('ae', public.store_day('ae'))->'listings') l where (l->>'listing_id')::uuid = b) <> 0
   or (select count(*) from jsonb_array_elements(public.brain_offer_inputs_core('ae')->'listings') l where (l->>'listing_id')::uuid in (a, b)) <> 1 then raise exception 'offer inputs'; end if;
 if (select (l->>'not_featured')::boolean from jsonb_array_elements(public.brain_daily_listings('ae')) l where (l->>'listing_id')::uuid = b) is not true
   or (select (l->>'not_featured')::boolean from jsonb_array_elements(public.price_audit_input_core('ae')->'listings') l where (l->>'listing_id')::uuid = b) is not true then raise exception 'flag not passed on'; end if;
 if exists (select 1 from jsonb_array_elements(public.store_check_core('ae')->'products') p where (p->>'listing_id')::uuid = b and p->'problems' ?| array['margin_below_band', 'margin_above_band']) then raise exception 'store check'; end if;
 insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, quantity, price_minor, position, status, meta) values ('ae', public.store_day('ae'), 'free_delivery', b, 1, 9500, 1, 'approved', '{}');
 if exists (select 1 from jsonb_array_elements(coalesce(public.public_daily_offers_live('ae')->'offers', '[]'::jsonb)) o where (o->>'listing_id')::uuid = b) then raise exception 'daily offer shown'; end if;

 -- Only the service may call it, and a second time refuses what is already shown.
 if has_function_privilege('anon', 'public.brain_publish_prepared(text,jsonb,text)', 'execute') or has_function_privilege('authenticated', 'public.brain_publish_prepared(text,jsonb,text)', 'execute')
   or not has_function_privilege('anon', 'public.public_catalog(text,integer,integer)', 'execute') then raise exception 'rights'; end if;
 res := public.brain_publish_prepared('ae', jsonb_build_array(jsonb_build_object('product_id', 900000911, 'variation_id', 0, 'price_minor', 7900, 'category', 'kitchen', 'content', format(page, 'مغرفة ستيل', 'steel-ladle')::jsonb, 'pictures', jsonb_build_array(jsonb_build_object('id', img)))));
 if res->'left_out'->0->>'reason' <> 'already_on_store' then raise exception 'twice: %', res; end if;
end $$;
rollback;
