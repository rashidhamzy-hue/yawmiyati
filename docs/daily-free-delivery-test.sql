-- Rollback-only test for 20261211240000_daily_free_delivery.sql.
-- A free-delivery day: her usual price, the usual door total as its regular price, the profit after we pay delivery,
-- delivery-included for the day's orders and pages, "delivery" for visitors; a changed price stops it.
begin;
do $$
declare u uuid; r uuid; res jsonb; single uuid; pack uuid; p text; fee bigint; price bigint; st record; d uuid; feed jsonb; full_profit bigint;
  fin_single jsonb := '{"price":30,"originalPrice":20,"profit":10}';
  fin_pack jsonb := '{"price":80,"originalPrice":50,"profit":30}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"beauty","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'FAM1', 900000601, 0, 'product', 'cream', jsonb_build_object('financials', fin_single),
     jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin_single),
  ('ae', 'FAM3', 900000602, 0, 'bundle', 'cream x3', jsonb_build_object('financials', fin_pack),
     jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img),
       'bundleItems', jsonb_build_array(jsonb_build_object('sku', 'FAM1', 'quantity', 3, 'productId', 'x')))), fin_pack);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000601, 0, 'cream', 'single', 'selected', 8, '{"state":"priced","price_minor":4900}', format(tpl, 'كريم الشعر', 'fam-cream')::jsonb, 'approved'),
  (r, 'ae', 900000602, 0, 'cream x3', 'single', 'selected', 7, '{"state":"priced","price_minor":9900}', format(tpl, 'كريم الشعر 3 علب', 'fam-cream-3')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('ae', true);
 select listing_id into single from public.brain_listings where store_code = 'ae' and sku = 'FAM1';
 select listing_id into pack from public.brain_listings where store_code = 'ae' and sku = 'FAM3';

 select delivery_fee_minor into fee from public.store_commerce_facts where store_code = 'ae';
 if coalesce(fee, 0) <= 0 then raise exception 'test premise: ae has a delivery fee'; end if;
 -- This test's sample product earns 9.20 after paying delivery; it was written under the US$2 floor (7 Dec 2026: US$3).
 update public.store_commerce_facts set margin_floor_minor = 735 where store_code = 'ae';
 select price_minor into price from public.brain_listings where store_code = 'ae' and listing_id = single;
 -- The proposer reads the fee.
 if (public.brain_daily_offer_inputs_day('ae', public.store_day('ae'))->'facts'->>'delivery_fee_minor')::bigint <> fee then raise exception 'inputs lack the fee'; end if;
 if (public.brain_daily_offer_inputs('ae')->'facts'->>'delivery_fee_minor')::bigint <> fee then raise exception 'inputs (tomorrow) lack the fee'; end if;
 -- Each product carries when its usual price started (5 Dec: a price cut needs it held a full day).
 if not exists (select 1 from jsonb_array_elements(public.brain_daily_offer_inputs('ae')->'listings') l where l->>'listing_id' = single::text and l->>'price_since' is not null)
    or not exists (select 1 from jsonb_array_elements(public.brain_daily_offer_inputs_day('ae', public.store_day('ae'))->'listings') l where l->>'price_since' is not null) then
   raise exception 'inputs lack price_since'; end if;

 -- Today, at her usual price, approved.
 insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, quantity, price_minor, position, status, decided_via, decided_at)
   values ('ae', public.store_day('ae'), 'free_delivery', single, 1, price, 1, 'approved', 'rules', now()) returning id into d;
 select * into st from public.store_daily_offer_state('ae', public.store_day('ae'), public.store_day('ae')) s where s.id = d;
 select public.store_profit(price, c.cost_minor, c.floor_minor, f.vat_added_profit_bps) - f.undelivered_cost_minor into full_profit
   from public.store_listing_costs('ae') c, public.store_commerce_facts f where c.listing_id = single and f.store_code = 'ae';
 if st.regular_minor <> price + fee then raise exception 'regular % is not price + fee %', st.regular_minor, price + fee; end if;
 if st.profit_full_minor <> full_profit - fee then raise exception 'profit % is not after delivery %', st.profit_full_minor, full_profit - fee; end if;
 if st.was_price_minor is not null then raise exception 'a crossed-out price on a free-delivery day'; end if;
 if st.problem is not null then raise exception 'unexpected problem %', st.problem; end if;

 -- Live: delivery-included for orders and tiles, its price untouched; visitors read kind "delivery".
 if not (select k.delivery_included from public.store_listing_perks('ae') k where k.listing_id = single) then raise exception 'not delivery-included on its day'; end if;
 if (select k.sale_price_minor from public.store_listing_perks('ae') k where k.listing_id = single) is not null then raise exception 'treated as a sale price'; end if;
 if not ((public.order_catalog('ae', array[single])->0->>'delivery_included')::boolean) then raise exception 'order not delivery-included'; end if;
 feed := public.public_daily_offers_live('ae');
 if feed->'offers'->0->>'kind' <> 'delivery' or (feed->'offers'->0->>'regular_minor')::bigint <> price + fee then raise exception 'feed %', feed; end if;

 -- The offer is no longer at her usual price: it stops at once.
 update public.store_daily_offers set price_minor = price - 100 where id = d;
 select * into st from public.store_daily_offer_state('ae', public.store_day('ae'), public.store_day('ae')) s where s.id = d;
 if st.problem is distinct from 'price_changed' then raise exception 'changed price: problem %', st.problem; end if;
 if (select k.delivery_included from public.store_listing_perks('ae') k where k.listing_id = single) then raise exception 'still free delivery after the price changed'; end if;

 -- Too dear for the fee to be 10% of the door total (9.1%): refused.
 update public.brain_listings set price_minor = fee * 10 where store_code = 'ae' and listing_id = single;
 update public.listing_variants v set price_minor = fee * 10 from public.brain_listings b where b.store_code = 'ae' and b.listing_id = single and (v.store_code, v.id) = (b.store_code, b.variant_id);
 update public.store_daily_offers set price_minor = fee * 10 where id = d;
 select * into st from public.store_daily_offer_state('ae', public.store_day('ae'), public.store_day('ae')) s where s.id = d;
 if st.problem is distinct from 'saving_too_small' then raise exception 'dear: problem %', st.problem; end if;

 -- The fee at 12.5% of the door total is enough for a free-delivery day (price cuts need 15%).
 update public.brain_listings set price_minor = fee * 7 where store_code = 'ae' and listing_id = single;
 update public.listing_variants v set price_minor = fee * 7 from public.brain_listings b where b.store_code = 'ae' and b.listing_id = single and (v.store_code, v.id) = (b.store_code, b.variant_id);
 update public.store_daily_offers set price_minor = fee * 7 where id = d;
 select * into st from public.store_daily_offer_state('ae', public.store_day('ae'), public.store_day('ae')) s where s.id = d;
 if st.problem = 'saving_too_small' then raise exception '12.5%% free delivery refused as too small'; end if;
end $$;
rollback;
