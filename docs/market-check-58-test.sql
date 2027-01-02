-- Rollback-only test for 20270102091000_market_check_58.sql: the owner's market check of 28 December 2026.
-- Proves: 58 products are kept; a product found too dear goes last in the list and gets no offer place; within 15% of it, delivery counted, it comes
-- back by itself (session M2); a flag somebody else set stays; a delivery the shop does not state counts as nothing, the strict
-- side; a similar store changes neither a pass nor a fail; an unreferenced verdict stays. The products themselves are made up.
begin;
do $$
declare u uuid; r uuid; res jsonb; file jsonb; d uuid; g uuid; k uuid; fin jsonb := '{"price":60,"originalPrice":30,"profit":30}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"home","seo":{"slug":"%s"},"issues":[]}';
begin
 if (select jsonb_object_agg(s, n) from (select store_code as s, count(*) as n from public.store_market_verdicts group by 1) x) <> '{"sa":37,"iq":21}'::jsonb then raise exception 'rows'; end if;
 if (select count(*) from public.store_market_verdicts where verdict = 'too_dear') <> 35 then raise exception 'too dear'; end if;
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 insert into public.brain_runs(store_code, stage, status) values ('sa', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
  select 'sa', v.s, v.p, 0, 'product', v.s, jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin from (values ('MCD', 960001), ('MCG', 960002), ('MCK', 960003)) v(s, p);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision)
  select r, 'sa', v.p, 0, v.t, 'single', 'selected', v.score, '{"state":"priced","price_minor":14900}', format(tpl, v.t, v.slug)::jsonb, 'approved' from (values (960001, 'خلاط', 'mc-a', 9), (960002, 'رف', 'mc-b', 5), (960003, 'مصباح', 'mc-c', 4)) v(p, t, slug, score);
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('sa', r);
 if (res->>'published')::int <> 3 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('sa', true);
 select listing_id into d from public.brain_listings where store_code = 'sa' and sku = 'MCD';
 select listing_id into g from public.brain_listings where store_code = 'sa' and sku = 'MCG';
 select listing_id into k from public.brain_listings where store_code = 'sa' and sku = 'MCK';
 if (select rank from public.public_catalog('sa') where listing_id = d) >= (select rank from public.public_catalog('sa') where listing_id = g) then raise exception 'setup: the best one first'; end if;

 -- 149 and our delivery against 110 with no delivery stated: too dear.
 insert into public.market_price_evidence(store_code, sku, url, retailer, price_minor, delivery_minor, match, confidence, credible, source) values
  ('sa', 'MCD', 'https://shop.example/d', 'Shop', 11000, null, 'exact', 0.9, true, 'owner');
 insert into public.store_market_verdicts(store_code, product_id, verdict, match, checked_on) values ('sa', 960003, 'too_dear', 'similar', current_date);
 update public.brain_listings set not_featured = true where listing_id = g; -- somebody else's flag
 res := public.store_market_apply('sa');
 if (res->>'newly_marked')::int <> 2 or not (select not_featured from public.brain_listings where listing_id = d) then raise exception 'marked %', res; end if;
 if (select rank from public.public_catalog_live('sa') where listing_id = d) <= (select rank from public.public_catalog_live('sa') where listing_id = g) then raise exception 'a dear product must stand last'; end if;
 -- The same step again changes nothing.
 res := public.store_market_apply('sa');
 if (res->>'newly_marked')::int <> 0 or (res->>'back_to_normal')::int <> 0 then raise exception 'second run %', res; end if;
 -- 98 and 28 delivery are within 15% of 110: an ordinary product again. The one without a reference stays marked.
 update public.brain_listings set price_minor = 9800 where listing_id = d;
 res := public.store_market_apply('sa');
 if (res->>'back_to_normal')::int <> 1 or (select not_featured from public.brain_listings where listing_id = d) or not (select not_featured from public.brain_listings where listing_id = k) or not (select not_featured from public.brain_listings where listing_id = g) then raise exception 'back %', res; end if;
 if has_table_privilege('anon', 'public.store_market_verdicts', 'select') or has_function_privilege('authenticated', 'public.store_market_apply(text)', 'execute') then raise exception 'open'; end if;

 -- Similar stores: nothing without the store's own rule; with it the product goes last, and the real shop's pass stays a pass.
 insert into public.similar_store_prices(store_code, sku, url, shop, price_minor, delivery_minor, checked_on) values ('sa', 'MCD', 'https://souqwaffar.com/x', 'Souq Waffar', 7000, 0, current_date), ('ae', 'MCD', 'https://souqwaffar.com/y', 'Souq Waffar', 1, 0, current_date);
 res := public.store_market_apply('sa');
 if (res->>'pass')::int <> 1 or (res->>'similar_above')::int <> 0 or (select not_featured from public.brain_listings where listing_id = d) then raise exception 'a store without a rule follows nobody: %', res; end if;
 update public.price_rules set similar_store_above_bps = 1000 where store_code = 'sa';
 res := public.store_market_apply('sa');
 if (select (real_shop, similar_store, last)::text from public.product_standing where listing_id = d) <> '(pass,above,t)' or not (select not_featured from public.brain_listings where listing_id = d) then raise exception 'above a similar store: %', res; end if;
 -- Older than 30 days: both count no more.
 update public.similar_store_prices set checked_on = current_date - 31 where store_code = 'sa'; update public.market_price_evidence set seen_at = now() - interval '31 days' where store_code = 'sa' and sku = 'MCD';
 res := public.store_market_apply('sa');
 if (select (real_shop is null, similar_store is null, last)::text from public.product_standing where listing_id = d) <> '(t,t,f)' or (select not_featured from public.brain_listings where listing_id = d) then raise exception 'an old comparison counts: %', res; end if;

 -- The owner's file: counted first, saved only on the second word; one broken row stops all of it.
 update public.brain_listings set price_minor = 10000 where listing_id in (d, g);
 file := jsonb_build_object('rules', '{"sa":{"similar_above_percent":8}}'::jsonb, 'real', jsonb_build_array(
    jsonb_build_object('store', 'sa', 'sku', 'MCD', 'shop', 'Shop', 'url', 'https://shop.example/d', 'price', 100, 'delivery', 12, 'sure', 'high', 'date', current_date),
    jsonb_build_object('store', 'sa', 'sku', 'MCG', 'shop', 'Shop', 'url', 'https://shop.example/g', 'price', 100, 'sure', 'low', 'date', current_date),
    jsonb_build_object('store', 'sa', 'sku', 'NOBODY', 'shop', 'Shop', 'url', 'https://shop.example/n', 'price', 100, 'sure', 'high', 'date', current_date)), 'similar', jsonb_build_array(
    jsonb_build_object('store', 'sa', 'sku', 'MCG', 'shop', 'Hayak', 'url', 'https://hayak.store/g', 'price', 110, 'delivery', 0, 'same', 'yes', 'date', current_date),
    jsonb_build_object('store', 'sa', 'sku', 'MCG', 'shop', 'Hayak', 'url', 'https://hayak.store/g2', 'price', 90, 'same', 'yes', 'date', current_date),
    jsonb_build_object('store', 'sa', 'sku', 'MCG', 'shop', 'Hayak', 'url', 'https://hayak.store/g3', 'price', 90, 'delivery', 0, 'same', 'maybe', 'date', current_date),
    jsonb_build_object('store', 'sa', 'sku', 'MCG', 'shop', 'Hayak', 'url', 'https://hayak.store/g4', 'price', 9, 'delivery', 0, 'same', 'yes', 'date', current_date),
    jsonb_build_object('store', 'sa', 'sku', 'MCG', 'shop', 'Hayak', 'url', 'https://hayak.store/g5', 'price', 90, 'delivery', 0, 'same', 'yes', 'date', current_date - 40)));
 res := public.owner_comparisons_import(file, false);
 if res <> '{"saved":false,"real":1,"similar":1,"looked":0,"rules":1,"left_out":{"not_in_the_store":1,"not_sure":2,"delivery_not_stated":1,"typing_error":1,"too_old":1}}'::jsonb then raise exception 'count %', res; end if;
 if exists (select 1 from public.similar_store_prices where sku = 'MCG') then raise exception 'counting saved something'; end if;
 perform public.owner_comparisons_import(file, true);
 if (select (real_shop, similar_store)::text from public.product_standing where listing_id = d) <> '(pass,)' or (select similar_store from public.product_standing where listing_id = g) <> 'above' or (select similar_store_above_bps from public.price_rules where store_code = 'sa') <> 800 then raise exception 'saved wrongly'; end if;
 begin perform public.owner_comparisons_import(jsonb_set(file, '{real,0,url}', '"https://www.hayak.store/d"'), true); raise exception 'a similar store among the real shops'; exception when sqlstate '22023' then null; end;
 begin perform public.owner_comparisons_import(jsonb_set(file, '{similar,0,price}', '"free"'), true); raise exception 'a broken row'; exception when sqlstate '22023' then null; end;
 perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
 begin perform public.owner_comparisons_import(file, false); raise exception 'anyone may import'; exception when sqlstate '42501' then null; end;
 if has_table_privilege('authenticated', 'public.similar_store_prices', 'select') or has_table_privilege('anon', 'public.price_rules', 'select') or has_table_privilege('anon', 'public.product_standing', 'select') then raise exception 'open'; end if;
end $$;
rollback;
