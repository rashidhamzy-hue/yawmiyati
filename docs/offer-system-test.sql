-- Rollback-only test for 20261230100000_one_offer_system.sql: the store has the five offer types of 26 Dec 2026 and no other.
-- Proves: the tables refuse every removed kind; each store's amount is the owner's fixed one, and 12.5% of it pays the
-- delivery; every product counts; a product so thin that an order could lose switches free delivery off until it is
-- re-priced or hidden, the report names it, and no other amount can be saved; the two profit levels and the 20% limit;
-- with the delivery in the prices there is no free delivery; the visitors' answers hold no removed field;
-- the order server accepts the one reason for a free delivery; the new functions are not open to visitors.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; st record; la uuid; lb uuid; v bigint; k text; ok boolean; f record; pg jsonb; t text;
  fin_a jsonb := '{"price":140,"originalPrice":77,"profit":63}';
  fin_b jsonb := '{"price":180,"originalPrice":166,"profit":14}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
begin
 -- 1. Every store: the owner's fixed amount, the one fee, and 12.5% of the amount pays the delivery and refused orders.
 for f in select x.*, y.planned, y.fee from public.store_commerce_facts x join (values
     ('sa', 23900::bigint, 2800::bigint), ('ae', 15900, 1900), ('om', 24900, 3000), ('eg', 99900, 10500), ('iq', 59000000, 7000000)) y(store, planned, fee) on y.store = x.store_code loop
   if (select price_minor from public.store_offers where store_code = f.store_code and kind = 'free_delivery' and status = 'approved') is distinct from f.planned then raise exception 'amount in %', f.store_code; end if;
   if f.delivery_fee_minor <> f.fee or f.delivery_in_prices then raise exception 'fee or switch in %: %', f.store_code, to_jsonb(f); end if;
   if public.store_offer_share_bps(f.store_code) <> 1250 or f.margin_min_bps <> 1250 then raise exception 'share in %', f.store_code; end if;
   if floor(f.planned * 1250 / 10000.0) - f.fee - f.undelivered_cost_minor < 0 then raise exception '% can lose', f.store_code; end if;
   if public.store_price_style(f.store_code, f.planned) <> f.planned then raise exception 'price style in %', f.store_code; end if;
 end loop;
 -- The two profit levels: US$5 / US$3 in Saudi Arabia, US$3 / US$2 elsewhere.
 if (select jsonb_object_agg(store_code, jsonb_build_array(margin_floor_minor, margin_floor_flexible_minor)) from public.store_commerce_facts)
    <> '{"sa":[1875,1125],"ae":[1102,735],"om":[1154,769],"eg":[14400,9600],"iq":[3930000,2620000]}'::jsonb then raise exception 'profit levels'; end if;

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
 if public.public_store_offers('sa')->'free_delivery' <> '{"threshold_minor": 23900}'::jsonb then raise exception 'public amount %', public.public_store_offers('sa'); end if;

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

 -- 4. B's margin falls to 12%: under the 12.5% share, so it is hidden at once until the price step moves it (27 Dec 2026), the same at 10%.
 --    No order can hold it, so free delivery stays, and the amount never moves: saving another one is refused.
 update public.taager_catalog set financials = jsonb_set(financials, '{originalPrice}', '172') where market = 'sa' and sku = 'OSYB';
 select * into st from public.store_offer_state('sa') where kind = 'free_delivery';
 res := public.brain_free_delivery_report('sa');
 if st.problem is not null or (res->>'threshold_minor')::bigint <> 23900 or res->'under_share' <> '[]'::jsonb or (select hidden_reason from public.brain_listing_state('sa') where listing_id = lb) is distinct from 'margin_below_share' then raise exception 'thin product, 12%%: % %', to_jsonb(st), res; end if;
 update public.taager_catalog set financials = jsonb_set(financials, '{originalPrice}', '176') where market = 'sa' and sku = 'OSYB';
 select * into st from public.store_offer_state('sa') where kind = 'free_delivery';
 if st.problem is not null or st.detail = 'رف مطبخ' or public.public_store_offers('sa')->'free_delivery' <> '{"threshold_minor": 23900}'::jsonb then raise exception 'thin product, 10%%: %', to_jsonb(st); end if;

 -- 4b. The flexible level. B at 99 with a cost that earns SAR 13.65 (13.8%): under the normal floor (18.75), over the flexible one (11.25). It is
 --     hidden at the normal level and shown once the night chose it; the choice needs a known reason and at most 20% of the store.
 update public.brain_listings set price_minor = 9900 where listing_id = lb; update public.listing_variants set price_minor = 9900 where listing_id = lb;
 update public.taager_catalog set financials = '{"price":90,"originalPrice":84,"profit":6}' where market = 'sa' and sku = 'OSYB';
 if (select hidden_reason from public.brain_listing_state('sa') where listing_id = lb) is distinct from 'margin_below_floor' then raise exception 'normal level shows a product under its floor'; end if;
 begin perform public.brain_profit_levels_save('sa', jsonb_build_array(jsonb_build_object('listing_id', lb, 'reason', 'more_orders'))); ok := false;
 exception when others then ok := sqlerrm = 'invalid_reason'; end;
 if not ok then raise exception 'an unknown reason was saved'; end if;
 begin perform public.brain_profit_levels_save('sa', jsonb_build_array(jsonb_build_object('listing_id', lb, 'reason', 'listed_only_at_flexible'))); ok := false;
 exception when others then ok := sqlerrm = 'flexible_over_20_percent'; end;
 if not ok then raise exception 'one of two products went flexible: over 20%%'; end if;
 -- Five shown products: one of them may be flexible.
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
   select 'sa', 'OSYC' || g, 900000710 + g, 0, 'product', 'c', jsonb_build_object('financials', fin_a), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(replace(img, '5555', '55' || g || '5')))), fin_a from generate_series(1, 3) g;
 insert into public.brain_runs(store_code, stage, status) values ('sa', 'review', 'awaiting_review') returning id into r;
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision)
   select r, 'sa', 900000710 + g, 0, 'c', 'single', 'selected', 5, '{"state":"priced","price_minor":14900}', format(tpl, 'منتج ' || g, 'home', 'osy-more-' || g)::jsonb, 'approved' from generate_series(1, 3) g;
 res := public.brain_publish_approved('sa', r);
 if (select count(*) from public.brain_listings where store_code = 'sa' and paused is null) < 5 then raise exception 'five products needed: %', res; end if;
 if public.brain_profit_levels_save('sa', jsonb_build_array(jsonb_build_object('listing_id', lb, 'reason', 'listed_only_at_flexible'))) <> 1 then raise exception 'the choice was not saved'; end if;
 if (select pricing->'profit_level'->>'reason' from public.brain_listings where listing_id = lb) <> 'listed_only_at_flexible'
    or (select hidden_reason from public.brain_listing_state('sa') where listing_id = lb) is not null then raise exception 'flexible product still hidden'; end if;
 -- A night that no longer chooses it takes the mark off, and the normal floor counts again.
 perform public.brain_profit_levels_save('sa', '[]'::jsonb);
 if (select pricing ? 'profit_level' from public.brain_listings where listing_id = lb)
    or (select hidden_reason from public.brain_listing_state('sa') where listing_id = lb) is distinct from 'margin_below_floor' then raise exception 'the mark stayed'; end if;
 update public.brain_listings set price_minor = 19900 where listing_id = lb; update public.listing_variants set price_minor = 19900 where listing_id = lb;
 update public.taager_catalog set financials = fin_b where market = 'sa' and sku = 'OSYB';
 if public.public_store_offers('sa')->'free_delivery' <> '{"threshold_minor": 23900}'::jsonb then raise exception 'free delivery did not come back: %', public.public_store_offers('sa'); end if;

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
             'store_quantity_offers', 'store_quantity_offers_compute', 'store_listing_families', 'store_listing_family_rows', 'public_catalog_live', 'public_store_offers_live', 'public_daily_offers_live', 'brain_offers_save_core', 'brain_offer_inputs_core', 'brain_ladder_night', 'brain_profit_levels_save') loop
   if has_function_privilege('anon', t, 'execute') or has_function_privilege('authenticated', t, 'execute') then raise exception 'open to visitors: %', t; end if;
 end loop;
 if not has_function_privilege('anon', 'public.public_store_offers(text)', 'execute') or not has_function_privilege('anon', 'public.public_catalog(text,integer,integer)', 'execute') then raise exception 'visitors lost a read'; end if;
end $$;
rollback;
