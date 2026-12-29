-- Rollback-only test for 20270104090000_smart_pricing.sql: smart pricing, one switch per store. Every figure is made up.
-- Proves: off by default, and off changes nothing (floors, hidden products, the night's price step); on, a product alone only has to
-- keep 12.5% and never lose; a night moves a price by at most 5%, once, and walks up to its limits; roles are saved only while on;
-- an add-on never leads a pair and may have Taager's price for several; an order's floor counts dollars at the reporting rate, or at
-- the proven payout rate; only the owner may switch.
begin;
do $$
declare u uuid; r uuid; res jsonb; a uuid; b uuid; x jsonb; n bigint; i integer; old_floor bigint;
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
  fa jsonb := '{"price":100,"originalPrice":60,"profit":40,"tieredPricing":[{"quantity":2,"price":190,"profit":80}]}';
  fb jsonb := '{"price":70,"originalPrice":40,"profit":30}';
begin
 if exists (select 1 from public.store_smart_pricing where enabled or payout_proven) or (select count(*) from public.store_smart_pricing) <> 5 then raise exception 'off in five stores'; end if;
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
  select 'ae', v.s, v.i, 0, 'product', v.s, jsonb_build_object('financials', v.f), jsonb_build_object('active', true, 'variant', jsonb_build_object('images', jsonb_build_array(img), 'merchantInfo', '{"orderable":true}'::jsonb, 'availability', 'available', 'financials', jsonb_build_object('discounts', v.d))), v.f
    from (values ('SPA', 950101, fa, '[]'::jsonb), ('SPB', 950102, fb, '[{"type":"second_placement","price":60,"profit":30}]'::jsonb)) v(s, i, f, d);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision)
  select r, 'ae', v.i, 0, v.t, 'single', 'selected', 8, jsonb_build_object('state', 'priced', 'price_minor', v.p), format(tpl, v.t, 'kitchen', v.slug)::jsonb, 'approved'
    from (values (950101, 'ماكينة قهوة', 'sp-a', 14900), (950102, 'مطحنة قهوة', 'sp-b', 9900)) v(i, t, slug, p);
 perform set_config('request.jwt.claim.sub', u::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r); if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('ae', true); update public.brain_settings set reprices_by_rules = true where store_code = 'ae';
 select listing_id into a from public.brain_listings where store_code = 'ae' and sku = 'SPA'; select listing_id into b from public.brain_listings where store_code = 'ae' and sku = 'SPB';
 -- A session approved both first pictures: without that a product is hidden whatever it earns (rule of 29 Dec 2026).
 update public.brain_listings set extras = extras || jsonb_build_object('main_picture_ok', media->0->>'id') where store_code = 'ae' and listing_id in (a, b);

 -- Off: the floors are the store's own, no role is saved, and a jump of the older rules still goes through.
 select margin_floor_minor into old_floor from public.store_commerce_facts where store_code = 'ae';
 if public.store_order_floor('ae', old_floor) <> old_floor or public.store_single_floor('ae', old_floor) <> old_floor then raise exception 'off changes a floor'; end if;
 if public.brain_smart_roles_save('ae', jsonb_build_array(jsonb_build_object('listing_id', a, 'role', 'add_on'))) <> 0 then raise exception 'a role while off'; end if;
 update public.brain_listings set price_minor = 10900 where listing_id = b; update public.listing_variants set price_minor = 10900 where listing_id = b;
 insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing) values ('ae', b, 'change', 10900, 9500, 'made-up reason', '{"state":"priced","competitor_basis":"exact"}');
 if public.brain_reprice_apply_rules('ae')->>'applied' <> '1' then raise exception 'the older step'; end if;
 delete from public.brain_autopilot_log where store_code = 'ae' and kind = 'price_change';
 -- A product that earns 10 AED, under its floor of 11.02: hidden today.
 update public.taager_catalog set financials = '{"price":45,"originalPrice":39,"profit":6}' where market = 'ae' and sku = 'SPB';
 update public.brain_listings set price_minor = 4900 where listing_id = b; update public.listing_variants set price_minor = 4900 where listing_id = b;
 if (select hidden_reason from public.brain_listing_state('ae') where listing_id = b) is distinct from 'margin_below_floor' then raise exception 'under the floor, off'; end if;

 -- Only an owner switches; on, the same product is sold, because an order is what earns.
 perform public.owner_smart_pricing_set('ae', true);
 if not public.smart_pricing_on('ae') or public.smart_pricing_on('sa') then raise exception 'one store'; end if;
 if (select hidden_reason from public.brain_listing_state('ae') where listing_id = b) is not null then raise exception 'on: %', (select hidden_reason from public.brain_listing_state('ae') where listing_id = b); end if;
 -- Under 12.5% it is hidden all the same.
 update public.brain_listings set price_minor = 4500 where listing_id = b; update public.listing_variants set price_minor = 4500 where listing_id = b;
 if (select hidden_reason from public.brain_listing_state('ae') where listing_id = b) is distinct from null then raise exception '6 of 45 is 13.3 percent: sold'; end if;
 update public.taager_catalog set financials = '{"price":45,"originalPrice":40,"profit":5}' where market = 'ae' and sku = 'SPB';
 if (select hidden_reason from public.brain_listing_state('ae') where listing_id = b) is distinct from 'margin_below_share' then raise exception 'under 12.5 percent'; end if;

 -- The night: 5% at most, once a store day, never down to a price that breaks a limit.
 update public.taager_catalog set financials = fb where market = 'ae' and sku = 'SPB';
 update public.brain_listings set price_minor = 10000 where listing_id = b; update public.listing_variants set price_minor = 10000 where listing_id = b;
 foreach n in array array[9400, 10600, 9500] loop
   insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing) values ('ae', b, 'change', 10000, n, 'made-up reason', '{"state":"priced","competitor_basis":"exact","smart":{"role":"add_on"}}');
   res := public.brain_reprice_apply_rules('ae');
   if (res->>'applied' = '1') <> (n = 9500) then raise exception 'step to %: %', n, res; end if;
 end loop;
 insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing) values ('ae', b, 'change', 9500, 9100, 'made-up reason', '{"state":"priced","competitor_basis":"exact"}');
 if public.brain_reprice_apply_rules('ae')->>'applied' <> '0' then raise exception 'twice in a night'; end if;
 delete from public.brain_autopilot_log where store_code = 'ae' and kind = 'price_change';
 -- Under the supplier's minimum (70): it walks up although it is not there yet, and never further down.
 update public.brain_listings set price_minor = 6400 where listing_id = b; update public.listing_variants set price_minor = 6400 where listing_id = b;
 insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing) values ('ae', b, 'change', 6400, 6200, 'made-up reason', '{"state":"priced","competitor_basis":"exact"}');
 if public.brain_reprice_apply_rules('ae')->>'applied' <> '0' then raise exception 'down under the minimum'; end if;
 insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing) values ('ae', b, 'change', 6400, 6700, 'made-up reason', '{"state":"priced","competitor_basis":"none","smart":{"role":"normal"}}');
 if public.brain_reprice_apply_rules('ae')->>'applied' <> '1' then raise exception 'on its way up'; end if;
 if (select hidden_reason from public.brain_listing_state('ae') where listing_id = b) is distinct from 'under_supplier_minimum' then raise exception 'it rests until it arrives'; end if;
 update public.brain_listings set price_minor = 9900 where listing_id = b; update public.listing_variants set price_minor = 9900 where listing_id = b;

 -- Roles and offers.
 if public.brain_smart_roles_save('ae', jsonb_build_array(jsonb_build_object('listing_id', a, 'role', 'normal'), jsonb_build_object('listing_id', b, 'role', 'add_on'))) <> 2 then raise exception 'roles'; end if;
 if public.brain_smart_roles_save('ae', jsonb_build_array(jsonb_build_object('listing_id', a, 'role', 'normal'))) <> 0 then raise exception 'the same role again'; end if;
 begin perform public.brain_smart_roles_save('ae', jsonb_build_array(jsonb_build_object('listing_id', a, 'role', 'best'))); raise exception 'any role'; exception when sqlstate '22023' then null; end;
 perform public.brain_offers_save('ae', jsonb_build_array(jsonb_build_object('kind', 'quantity', 'listing_id', a, 'quantity', 2, 'price_minor', 26900),
   jsonb_build_object('kind', 'bundle', 'slug', 'sp-pair', 'title', 'x', 'price_minor', 23900, 'meta', '{"theme":"pair"}'::jsonb, 'items', jsonb_build_array(jsonb_build_object('listing_id', a, 'quantity', 1), jsonb_build_object('listing_id', b, 'quantity', 1)))));
 select jsonb_object_agg(kind, coalesce(problem, 'ok')) into x from public.store_offer_state('ae') where kind = 'quantity' and listing_id = a or slug = 'sp-pair';
 if x <> '{"quantity":"ok","bundle":"ok"}'::jsonb then raise exception 'offers %', x; end if;
 perform public.brain_smart_roles_save('ae', jsonb_build_array(jsonb_build_object('listing_id', a, 'role', 'add_on')));
 select jsonb_object_agg(kind, coalesce(problem, 'ok')) into x from public.store_offer_state('ae') where kind = 'quantity' and listing_id = a or slug = 'sp-pair';
 if x <> '{"quantity":"ok","bundle":"piece_not_featured"}'::jsonb then raise exception 'an add-on leads a pair %', x; end if;
 perform public.owner_smart_pricing_set('ae', false);
 if (select problem from public.store_offer_state('ae') where slug = 'sp-pair') is not null then raise exception 'off again: as before'; end if;

 -- Dollars: three of them at the reporting rate, then at the proven payout rate, which the reports use too.
 perform public.owner_smart_pricing_set('eg', true);
 select margin_floor_minor into old_floor from public.store_commerce_facts where store_code = 'eg';
 if public.store_order_floor('eg', old_floor) <> round(3 * public.reporting_per_usd('eg') * 100) or public.store_order_floor('eg', old_floor) <= old_floor then raise exception 'the reporting rate'; end if;
 perform public.owner_payout_rate_proven('eg', 56, current_date);
 if public.store_order_floor('eg', old_floor) <> 16800 or public.reporting_per_usd('eg') <> 56 or (public.brain_daily_offer_inputs_day('eg', public.store_day('eg') + 1)->'facts'->>'margin_floor_minor')::bigint <> 16800 then raise exception 'the proven rate'; end if;
 perform public.owner_payout_rate_proven('eg', null, current_date);
 if (select payout_proven from public.store_smart_pricing where store_code = 'eg') then raise exception 'taken back'; end if;
 if (select margin_floor_minor from public.store_commerce_facts where store_code = 'eg') <> old_floor then raise exception 'the store figure itself never moves'; end if;

 -- Nobody else.
 perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
 begin perform public.owner_smart_pricing_set('ae', true); raise exception 'anyone may switch'; exception when sqlstate '42501' then null; end;
 begin perform public.owner_payout_rate_proven('ae', 3.6, current_date); raise exception 'anyone may set the rate'; exception when sqlstate '42501' then null; end;
 select count(*) into i from pg_proc q join pg_namespace ns on ns.oid = q.pronamespace where ns.nspname = 'public' and q.proname in ('smart_pricing_on', 'store_order_floor', 'store_single_floor', 'smart_step_ok', 'smart_add_ons', 'brain_smart_roles_save', 'owner_smart_pricing_set', 'owner_payout_rate_proven') and has_function_privilege('anon', q.oid, 'execute');
 if i <> 0 or has_table_privilege('authenticated', 'public.store_smart_pricing', 'select') then raise exception 'open to visitors'; end if;
end $$;
rollback;
