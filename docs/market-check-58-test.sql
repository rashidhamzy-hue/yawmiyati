-- Rollback-only test for 20270102091000_market_check_58.sql: the owner's market check of 28 December 2026.
-- Proves: 58 products are kept; a product found too dear goes last in the list and gets no offer place; near the market it comes
-- back by itself; a flag somebody else set stays; an exact match with no stated delivery is compared item to item, never with a
-- delivery fee of ours; an unreferenced verdict stays. The products themselves are made up.
begin;
do $$
declare u uuid; r uuid; res jsonb; d uuid; g uuid; k uuid; fin jsonb := '{"price":60,"originalPrice":30,"profit":30}';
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

 -- 149 against 100 with no delivery stated: too dear, item against item (with a fee of ours on their side it would have passed).
 insert into public.store_market_verdicts(store_code, product_id, verdict, match, shop_price_minor, shop_delivery_minor, checked_on) values
  ('sa', 960001, 'too_dear', 'exact', 11000, null, current_date), ('sa', 960003, 'too_dear', 'none', null, null, current_date);
 update public.brain_listings set not_featured = true where listing_id = g; -- somebody else's flag
 res := public.store_market_apply('sa');
 if (res->>'newly_marked')::int <> 2 or not (select not_featured from public.brain_listings where listing_id = d) then raise exception 'marked %', res; end if;
 if (select rank from public.public_catalog_live('sa') where listing_id = d) <= (select rank from public.public_catalog_live('sa') where listing_id = g) then raise exception 'a dear product must stand last'; end if;
 -- The same step again changes nothing.
 res := public.store_market_apply('sa');
 if (res->>'newly_marked')::int <> 0 or (res->>'back_to_normal')::int <> 0 then raise exception 'second run %', res; end if;
 -- Our price comes down to 1.30 times the shop: it is an ordinary product again. The one without a reference stays marked.
 update public.brain_listings set price_minor = 14300 where listing_id = d;
 res := public.store_market_apply('sa');
 if (res->>'back_to_normal')::int <> 1 or (select not_featured from public.brain_listings where listing_id = d) or not (select not_featured from public.brain_listings where listing_id = k) or not (select not_featured from public.brain_listings where listing_id = g) then raise exception 'back %', res; end if;
 if has_table_privilege('anon', 'public.store_market_verdicts', 'select') or has_function_privilege('authenticated', 'public.store_market_apply(text)', 'execute') then raise exception 'open'; end if;
end $$;
rollback;
