-- Rollback-only test for 20261211230000_reprices_by_rules.sql, 20261211390000_reprice_clears_daily_offers.sql and
-- 20261211640000_reprice_rules_scale.sql.
-- Safe re-prices go live by the rules (the owner's button's checks); unsafe ones are refused; stale ones superseded.
begin;
do $$
declare u uuid; r uuid; res jsonb; single uuid; pack uuid; p text; now_price bigint; ok_id uuid; bad_id uuid; old_id uuid; pause_id uuid;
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

 select price_minor into now_price from public.brain_listings where store_code = 'ae' and listing_id = single;
 -- Round 1: a proposal made for a price the product no longer has, and an unsafe cut (under Taager's minimum and the floor).
 insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing)
   values ('ae', single, 'change', now_price + 1000, now_price + 2000, 'old price', '{}') returning id into old_id;
 insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing)
   values ('ae', pack, 'change', (select price_minor from public.brain_listings where store_code='ae' and listing_id=pack), 1, 'too low', '{}') returning id into bad_id;

 -- Switch off: nothing moves.
 update public.brain_settings set reprices_by_rules = false where store_code = 'ae';
 if (public.brain_reprice_apply_rules('ae')->>'enabled')::boolean then raise exception 'ran while off'; end if;
 if (select count(*) from public.brain_reprice_proposals where store_code = 'ae' and status = 'proposed') <> 2 then raise exception 'moved while off'; end if;
 update public.brain_settings set reprices_by_rules = true where store_code = 'ae';

 res := public.brain_reprice_apply_rules('ae');
 if res->>'applied' <> '0' or res->>'refused' <> '1' or res->>'superseded' <> '1' then raise exception 'round 1 counts %', res; end if;
 if (select status from public.brain_reprice_proposals where id = old_id) <> 'superseded' then raise exception 'stale not superseded'; end if;
 if (select status || '/' || decided_via from public.brain_reprice_proposals where id = bad_id) <> 'rejected/rules' then raise exception 'unsafe not refused'; end if;
 if (select price_minor from public.brain_listings where store_code = 'ae' and listing_id = single) <> now_price then raise exception 'stale price applied'; end if;

 -- Round 2: a safe rise goes live (and takes that product's day offers off); a pause is left for review.
 insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, quantity, price_minor, position, status, meta)
   values ('ae', public.store_day('ae') + 1, 'quantity', single, 2, now_price * 2 - 500, 1, 'approved', jsonb_build_object('regular_minor', now_price * 2));
 insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing)
   values ('ae', single, 'change', now_price, now_price + 1000, 'shops rose', '{"state":"priced","competitor_basis":"exact"}') returning id into ok_id;
 insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing)
   values ('ae', pack, 'pause', (select price_minor from public.brain_listings where store_code='ae' and listing_id=pack), null, 'no safe price', '{}') returning id into pause_id;
 res := public.brain_reprice_apply_rules('ae');
 if res->>'applied' <> '1' or res->>'left' <> '1' then raise exception 'round 2 counts %', res; end if;
 if (res->>'more')::boolean then raise exception 'stopped early on a small batch %', res; end if;
 if (select price_minor from public.brain_listings where store_code = 'ae' and listing_id = single) <> now_price + 1000 then raise exception 'safe price not applied'; end if;
 if (select status || '/' || decided_via from public.brain_reprice_proposals where id = ok_id) <> 'approved/rules' then raise exception 'safe not approved by rules'; end if;
 if (select status from public.brain_reprice_proposals where id = pause_id) <> 'proposed' then raise exception 'pause decided'; end if;
 if exists (select 1 from public.store_daily_offers where store_code = 'ae' and listing_id = single and status = 'approved') then raise exception 'day offer kept after re-price'; end if;
 if not exists (select 1 from public.brain_autopilot_log where store_code = 'ae' and kind = 'price_change' and ref = single::text) then raise exception 'not logged'; end if;
 -- 22 Dec 2026: without an exact shop price the rules do not raise past 40% over Taager's minimum (30 AED here).
 insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing)
   values ('ae', single, 'change', now_price + 1000, now_price + 2000, 'default price', '{"state":"priced","competitor_basis":"none"}');
 res := public.brain_reprice_apply_rules('ae');
 if res->>'capped' <> '1' or res->>'applied' <> '0' then raise exception '40 percent limit %', res; end if;
 if (select price_minor from public.brain_listings where store_code = 'ae' and listing_id = single) <> now_price + 1000 then raise exception 'price raised past the limit'; end if;
 -- 22 Dec 2026: "delivery included" is read from the analysis decision when the listing carries no pricing of its own.
 update public.brain_listings set pricing = null where store_code = 'ae' and listing_id = single;
 update public.brain_product_analysis set decision = decision || '{"delivery_included":true}' where run_id = r and product_id = 900000601;
 select price_minor into now_price from public.brain_listings where store_code = 'ae' and listing_id = single;
 if public.brain_reprice_save('ae', jsonb_build_array(jsonb_build_object('listing_id', single, 'action', 'change', 'new_price_minor', now_price, 'reason', 'same',
      'pricing', '{"delivery_included":true}'::jsonb))) <> 0 then raise exception 'same flag proposed'; end if;
 if public.brain_reprice_save('ae', jsonb_build_array(jsonb_build_object('listing_id', single, 'action', 'change', 'new_price_minor', now_price, 'reason', 'flag',
      'pricing', '{"delivery_included":false}'::jsonb))) <> 1 then raise exception 'flag change dropped'; end if;
 -- 23 Dec 2026: a price under the profit floor ('pause' with a priced way out) is raised by the rules; past 40% it is left.
 update public.brain_reprice_proposals set status = 'superseded' where store_code = 'ae' and status = 'proposed';
 update public.brain_listings set price_minor = 3100 where store_code = 'ae' and listing_id = single;
 insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing)
   values ('ae', single, 'pause', 3100, 4300, 'under the floor', '{"state":"priced","competitor_basis":"none","taager_minimum_minor":3000}');
 res := public.brain_reprice_apply_rules('ae');
 if res->>'left' <> '1' or res->>'applied' <> '0' then raise exception 'floor price past 40 percent %', res; end if;
 update public.brain_reprice_proposals set new_price_minor = 4000 where store_code = 'ae' and status = 'proposed' and listing_id = single;
 res := public.brain_reprice_apply_rules('ae');
 if res->>'applied' <> '1' or (select price_minor from public.brain_listings where store_code = 'ae' and listing_id = single) <> 4000 then raise exception 'floor price not applied %', res; end if;
 if has_function_privilege('authenticated', 'public.brain_reprice_apply_rules(text)', 'execute') then raise exception 'privileges'; end if;
end $$;
rollback;
