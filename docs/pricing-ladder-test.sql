-- Rollback-only test for 20261230090000_pricing_ladder.sql: off, the old section and price limits hold; on, a pair is allowed
-- everywhere; a product whose price holds delivery pays one fee in a pair; old deals come off; a refused step comes back.
begin;
do $$
declare u uuid; r uuid; res jsonb; la uuid; lb uuid; oa uuid; ob uuid; p1 bigint; p2 bigint; pr text; v_fee bigint; n integer;
  fin jsonb := '{"price":100,"originalPrice":60,"profit":40}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
  select 'ae', s, i, 0, 'product', s, jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin
    from (values ('LADA', 900000401), ('LADB', 900000402)) t(s, i);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000401, 0, 'a', 'single', 'selected', 9, '{"state":"priced","price_minor":14900}', format(tpl, 'خلاط', 'kitchen', 'lad-blender')::jsonb, 'approved'),
  (r, 'ae', 900000402, 0, 'b', 'single', 'selected', 7, '{"state":"priced","price_minor":14900}', format(tpl, 'رف مطبخ', 'home', 'lad-rack')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 select listing_id into la from public.brain_listings where store_code = 'ae' and sku = 'LADA';
 select listing_id into lb from public.brain_listings where store_code = 'ae' and sku = 'LADB';
 if (select bool_or(quantity_ladder) from public.store_commerce_facts) then raise exception 'the ladder must be off in every store'; end if;

 -- Off: a kitchen product gets no pair.
 perform public.brain_offers_save_core('ae', jsonb_build_array(jsonb_build_object('kind','quantity','listing_id',la,'quantity',2,'price_minor',26800),
   jsonb_build_object('kind','quantity','listing_id',lb,'quantity',2,'price_minor',26800)));
 select id into oa from public.store_offers where store_code='ae' and listing_id=la and kind='quantity';
 select id into ob from public.store_offers where store_code='ae' and listing_id=lb and kind='quantity';
 select problem into pr from public.store_offer_state('ae') where id = oa;
 if pr is distinct from 'not_bought_several' then raise exception 'off: %', pr; end if;
 update public.brain_settings set offers_by_rules = true where store_code = 'ae';
 perform public.brain_offers_apply_rules('ae');
 if (select status from public.store_offers where id = oa) <> 'rejected' then raise exception 'off: refused by the rules expected'; end if;

 -- On: the same step at the same price comes back and passes.
 perform public.brain_ladder_night('ae', true, null);
 perform public.brain_offers_save_core('ae', jsonb_build_array(jsonb_build_object('kind','quantity','listing_id',la,'quantity',2,'price_minor',26800)));
 select problem into pr from public.store_offer_state('ae') where id = oa;
 if pr is not null then raise exception 'on: %', pr; end if;
 perform public.brain_offers_apply_rules('ae');
 if (select status from public.store_offers where id = oa) <> 'approved' then raise exception 'on: approved expected'; end if;

 -- Delivery inside the product's own price: the old pair moves up by exactly one fee, so it earns what it earned before.
 select delivery_fee_minor into v_fee from public.store_commerce_facts where store_code = 'ae';
 select profit_full_minor into p1 from public.store_offer_state('ae') where id = ob;
 update public.brain_listings set pricing = coalesce(pricing, '{}'::jsonb) || '{"state":"priced","delivery_included":true}' where store_code='ae' and listing_id = lb;
 select profit_full_minor into p2 from public.store_offer_state('ae') where id = ob;
 if v_fee <= 0 or p1 is distinct from p2 then raise exception 'same profit expected: % % %', p1, p2, v_fee; end if;
 if (select price_minor from public.store_offers where id = ob) <> 26800 + v_fee then raise exception 'the old pair price must follow'; end if;
 -- At the old pair price it would earn exactly one fee less, and the state says so.
 update public.store_offers set price_minor = 26800 where id = ob;
 select profit_full_minor into p2 from public.store_offer_state('ae') where id = ob;
 if p1 - p2 is distinct from v_fee then raise exception 'one fee expected: % % %', p1, p2, v_fee; end if;
 update public.store_offers set price_minor = 26800 + v_fee where id = ob;
 update public.brain_listings set pricing = pricing || '{"delivery_included":false}' where store_code='ae' and listing_id = lb;
 if (select price_minor from public.store_offers where id = ob) <> 26800 then raise exception 'and back'; end if;

 -- An old deal comes off; other stores and the switch back to off.
 n := public.brain_ladder_night('ae', true, array[oa]);
 if n <> 1 or (select status from public.store_offers where id = oa) <> 'rejected' then raise exception 'retire %', n; end if;
 perform public.brain_ladder_night('ae', false, null);
 if (select bool_or(quantity_ladder) from public.store_commerce_facts) then raise exception 'off again'; end if;
 -- A price the owner approved: set with its mark, kept in the figures the nightly step reads, refused outside the limits, released.
 res := public.brain_owner_prices('ae', '[{"sku":"LADA","price_minor":15900,"delivery_included":true},{"sku":"LADB","price_minor":9000},{"sku":"NONE","price_minor":9000}]');
 if (res->>'set')::int <> 1 or res->'refused'->0->>'why' <> 'under_supplier_minimum' or res->'refused'->1->>'why' <> 'not_in_store' then raise exception 'owner prices %', res; end if;
 select l into res from jsonb_array_elements(public.brain_daily_listings('ae')) l where l->>'sku' = 'LADA';
 if (res->>'price_minor')::bigint <> 15900 or res->'pricing'->>'owner_price' <> 'true' or res->'pricing'->>'delivery_included' <> 'true' then raise exception 'mark %', res; end if;
 if (select v.price_minor from public.listing_variants v join public.brain_listings b on (v.store_code, v.id) = (b.store_code, b.variant_id) where b.store_code='ae' and b.listing_id=la) <> 15900 then raise exception 'variant price'; end if;
 if (select (l->>'owner_price')::boolean from jsonb_array_elements(public.price_audit_input_core('ae')->'listings') l where l->>'listing_id' = la::text) is distinct from true then raise exception 'audit mark'; end if;
 res := public.brain_owner_prices('ae', '[{"sku":"LADA","release":true}]');
 if (res->>'released')::int <> 1 or (select pricing ? 'owner_price' from public.brain_listings where store_code='ae' and listing_id=la) then raise exception 'release %', res; end if;
end $$;
rollback;
