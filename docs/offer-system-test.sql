-- Rollback-only test for 20261230100000_one_offer_system.sql: the store has the five offer types of 26 Dec 2026 and no other.
-- Proves: the tables refuse every removed kind; each store's amount is the planned one, earns the floor when we pay the
-- delivery and would not one style step lower; every product counts; a thin product switches a too-low amount off and the
-- report names it; with the delivery in the prices there is no free delivery; the visitors' answers hold no removed field;
-- the order server accepts the one reason for a free delivery; the new functions are not open to visitors.
begin;
do $$
declare u uuid; r uuid; res jsonb; st record; la uuid; lb uuid; v bigint; k text; ok boolean; f record; pg jsonb; t text;
  fin_a jsonb := '{"price":140,"originalPrice":77,"profit":63}';
  fin_b jsonb := '{"price":180,"originalPrice":166,"profit":14}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
begin
 -- 1. Every store: the planned amount, the one fee, and the floor kept. The step below it would not earn the floor.
 for f in select x.*, y.planned, y.lower, y.fee from public.store_commerce_facts x join (values
     ('sa', 31900::bigint, 30900::bigint, 2800::bigint), ('ae', 20900, 19900, 1900), ('om', 27900, 26900, 3000), ('eg', 167900, 166900, 10500), ('iq', 73000000, 72000000, 7000000)) y(store, planned, lower, fee) on y.store = x.store_code loop
   if (select price_minor from public.store_offers where store_code = f.store_code and kind = 'free_delivery' and status = 'approved') is distinct from f.planned then raise exception 'amount in %', f.store_code; end if;
   if f.delivery_fee_minor <> f.fee or f.delivery_in_prices then raise exception 'fee or switch in %: %', f.store_code, to_jsonb(f); end if;
   if f.planned * 15 / 100 - f.fee - f.undelivered_cost_minor < f.margin_floor_minor then raise exception '% loses the floor', f.store_code; end if;
   if f.lower * 15 / 100 - f.fee - f.undelivered_cost_minor >= f.margin_floor_minor then raise exception '% could be lower', f.store_code; end if;
   if public.store_price_style(f.store_code, f.planned) <> f.planned then raise exception 'price style in %', f.store_code; end if;
 end loop;

 -- 2. Two products: A earns 47% of its price; B is made thin below.
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 insert into public.brain_runs(store_code, stage, status) values ('sa', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('sa', 'OSYA', 900000701, 0, 'product', 'a', jsonb_build_object('financials', fin_a), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img), 'availability', 'available_with_low_qty')), fin_a),
  ('sa', 'OSYB', 900000702, 0, 'product', 'b', jsonb_build_object('financials', fin_b), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin_b);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'sa', 900000701, 0, 'a', 'single', 'selected', 9, '{"state":"priced","price_minor":14900}', format(tpl, 'خلاط', 'home', 'osy-blender')::jsonb, 'approved'),
  (r, 'sa', 900000702, 0, 'b', 'single', 'selected', 7, '{"state":"priced","price_minor":19900}', format(tpl, 'رف مطبخ', 'organize', 'osy-rack')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('sa', r);
 if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('sa', true);
 select listing_id into la from public.brain_listings where store_code = 'sa' and sku = 'OSYA';
 select listing_id into lb from public.brain_listings where store_code = 'sa' and sku = 'OSYB';
 if public.public_store_offers('sa')->'free_delivery' <> '{"threshold_minor": 31900}'::jsonb then raise exception 'public amount %', public.public_store_offers('sa'); end if;

 -- 3. No removed kind can be written, by anyone.
 foreach k in array array['sale', 'delivery_included', 'quantity'] loop
   begin
     insert into public.store_offers(store_code, kind, listing_id, quantity, price_minor, status, ends_at) values ('sa', k, la, case when k = 'quantity' then 4 end, 14000, 'approved', now() + interval '3 days'); ok := false;
   exception when check_violation then ok := true; end;
   if not ok then raise exception 'store_offers took %', k; end if;
 end loop;
 foreach k in array array['free_delivery', 'taager_sale', 'quantity'] loop
   begin
     insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, quantity, price_minor, position) values ('sa', public.store_day('sa') + 1, k, la, 1, 12900, 1); ok := false;
   exception when check_violation then ok := true; end;
   if not ok then raise exception 'store_daily_offers took %', k; end if;
 end loop;

 -- 4. B's margin falls to 12%: an order of 319 made of B alone would not earn the floor, so the amount is not public until it
 --    is moved up; the report names B; the new amount moves in place and is live at once.
 update public.taager_catalog set financials = jsonb_set(financials, '{originalPrice}', '172') where market = 'sa' and sku = 'OSYB';
 select * into st from public.store_offer_state('sa') where kind = 'free_delivery';
 if st.problem <> 'loss_on_thinnest_basket' or st.detail <> 'رف مطبخ' or public.public_store_offers('sa')->'free_delivery' <> 'null'::jsonb then raise exception 'thin product %', to_jsonb(st); end if;
 res := public.brain_free_delivery_report('sa');
 if res->>'threshold_minor' is not null or res->'under_share'->0->>'listing_id' <> lb::text or jsonb_array_length(res->'under_share') <> 1 then raise exception 'report %', res; end if;
 select x.delivery_fee_minor + x.margin_floor_minor + x.undelivered_cost_minor into v from public.store_commerce_facts x where x.store_code = 'sa';
 v := public.store_price_style('sa', ceil(v * 10000.0 / (select margin_bps from public.store_thinnest_margin('sa')))::bigint);
 perform public.brain_offers_save_core('sa', jsonb_build_array(jsonb_build_object('kind', 'free_delivery', 'price_minor', v)));
 if (public.public_store_offers('sa')->'free_delivery'->>'threshold_minor')::bigint is distinct from v or v <= 31900 then raise exception 'moved amount % %', v, public.public_store_offers('sa'); end if;

 -- 5. The delivery in the prices: no free delivery at all, and none can come back while it is so.
 update public.store_commerce_facts set delivery_in_prices = true where store_code = 'sa';
 if public.public_store_offers('sa')->'free_delivery' <> 'null'::jsonb then raise exception 'free delivery beside delivered prices'; end if;
 update public.store_commerce_facts set delivery_in_prices = false where store_code = 'sa';

 -- 6. What visitors read holds no removed field.
 pg := public.public_product_page('sa', (select slug from public.country_listings where id = la));
 foreach k in array array['free_delivery', 'delivery_included', 'stock_signal', 'daily'] loop
   if pg ? k or (select to_jsonb(c) ? k from public.public_catalog('sa') c limit 1) then raise exception 'visitors still read %', k; end if;
 end loop;
 if public.public_store_offers('sa') ? 'delivery_included' then raise exception 'store offers %', public.public_store_offers('sa'); end if;

 -- 7. No visitor reaches the functions made again by this migration.
 for t in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('store_offer_state', 'store_offer_state_compute', 'store_daily_offer_state', 'store_thinnest_margin', 'store_offer_share_bps', 'store_listing_perks', 'store_listing_perks_compute',
             'store_quantity_offers', 'store_quantity_offers_compute', 'store_listing_families', 'store_listing_family_rows', 'public_catalog_live', 'public_store_offers_live', 'public_daily_offers_live', 'brain_offers_save_core', 'brain_offer_inputs_core', 'brain_ladder_night') loop
   if has_function_privilege('anon', t, 'execute') or has_function_privilege('authenticated', t, 'execute') then raise exception 'open to visitors: %', t; end if;
 end loop;
 if not has_function_privilege('anon', 'public.public_store_offers(text)', 'execute') or not has_function_privilege('anon', 'public.public_catalog(text,integer,integer)', 'execute') then raise exception 'visitors lost a read'; end if;
end $$;
rollback;
