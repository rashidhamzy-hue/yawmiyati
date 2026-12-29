-- Rollback-only test for 20261207090000_claude_decisions.sql.
-- Claude's approvals go through the same safety checks as the owner's buttons and are recorded as Claude's.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; la uuid; lb uuid; o_ok uuid; o_bad uuid; p_ok uuid; p_bad uuid; p_min uuid; d_ok uuid; d_bad uuid; ok boolean;
  fin jsonb := '{"price":100,"originalPrice":60,"profit":40,"tieredPricing":[{"quantity":2,"price":190,"profit":75}]}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
  tomorrow date;
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'CDA', 900000501, 0, 'product', 'a', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin),
  ('ae', 'CDB', 900000502, 0, 'product', 'b', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img),'financials',jsonb_build_object('discounts',jsonb_build_array(jsonb_build_object('type','sale','price',95,'profit',37))))), fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000501, 0, 'a', 'single', 'selected', 9, '{"state":"priced","price_minor":14900}', format(tpl, 'زيت شعر', 'beauty', 'cd-oil')::jsonb, 'approved'),
  (r, 'ae', 900000502, 0, 'b', 'single', 'selected', 8, '{"state":"priced","price_minor":14900}', format(tpl, 'سيروم', 'beauty', 'cd-serum')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 select listing_id into la from public.brain_listings where store_code = 'ae' and sku = 'CDA';
 select listing_id into lb from public.brain_listings where store_code = 'ae' and sku = 'CDB';
 perform public.brain_offers_save('ae', jsonb_build_array(
   jsonb_build_object('kind', 'quantity', 'listing_id', la, 'quantity', 2, 'price_minor', 27900),
   jsonb_build_object('kind', 'quantity', 'listing_id', lb, 'quantity', 2, 'price_minor', 29500)));  -- saves 1%: not safe
 select id into o_ok from public.store_offers where store_code = 'ae' and listing_id = la;
 select id into o_bad from public.store_offers where store_code = 'ae' and listing_id = lb;
 insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing) values
  ('ae', la, 'change', 14900, 13900, 'Shops got cheaper.', '{"state":"priced","price_minor":13900}') returning id into p_ok;
 insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing) values
  ('ae', lb, 'change', 14900, 6100, 'Too low.', '{"state":"priced","price_minor":6100}') returning id into p_bad;
 tomorrow := public.store_day('ae') + 1;
 insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, price_minor, position, meta) values ('ae', tomorrow, 'markdown', lb, 12900, 1, '{"taager_sale":true}') returning id into d_ok;
 insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, price_minor, position, meta) values ('ae', tomorrow, 'markdown', la, 6100, 2, '{"taager_sale":true}') returning id into d_bad;

 -- Members and visitors cannot call Claude's path.
 if has_function_privilege('authenticated', 'public.brain_claude_decide(text, text, uuid[], text, date)', 'execute')
    or has_function_privilege('anon', 'public.brain_set_monthly_budget_core(numeric)', 'execute') then raise exception 'privileges'; end if;
 perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);

 res := public.brain_claude_decide('ae', 'offer', array[o_ok, o_bad], 'approved');
 if (res->>'changed')::int <> 1 or (res->>'not_safe')::int <> 1 then raise exception 'offers %', res; end if;
 if (select status || '/' || decided_via || '/' || coalesce(decided_by::text, '-') from public.store_offers where id = o_ok) <> 'approved/claude/-' then raise exception 'offer not recorded as Claude''s'; end if;
 if (select status from public.store_offers where id = o_bad) <> 'proposed' then raise exception 'unsafe offer approved'; end if;

 res := public.brain_claude_decide('ae', 'reprice', array[p_ok, p_bad], 'approved');
 if (res->>'changed')::int <> 1 or (res->>'not_safe')::int <> 1 then raise exception 'reprice %', res; end if;
 -- 61 is under Taager's minimum (100) while "Taager discounts proven" is off: never applied, and named as such.
 if not res->'skipped' @> jsonb_build_array(jsonb_build_object('id', p_bad, 'problem', 'under_taager_minimum')) then raise exception 'minimum label %', res; end if;
 if (select price_minor from public.brain_listings where listing_id = la) <> 13900 then raise exception 'price not applied'; end if;
 if (select price_minor from public.brain_listings where listing_id = lb) <> 14900 then raise exception 'unsafe price applied'; end if;
 if (select decided_via from public.brain_reprice_proposals where id = p_ok) <> 'claude' then raise exception 'reprice not recorded as Claude''s'; end if;

 res := public.brain_claude_decide('ae', 'daily', array[d_ok, d_bad], 'approved', tomorrow);
 if (select status from public.store_daily_offers where id = d_bad) = 'approved' then raise exception 'unsafe daily offer approved %', res; end if;
 if (select status || '/' || decided_via from public.store_daily_offers where id = d_ok) <> 'approved/claude' then raise exception 'daily %', res; end if;

 res := public.brain_set_monthly_budget_core(50);
 if (res->>'limit_microusd')::bigint <> 50000000 then raise exception 'budget %', res; end if;
 begin perform public.brain_claude_decide('ae', 'offer', array[o_ok], 'maybe'); ok := false; exception when others then ok := true; end;
 if not ok then raise exception 'bad decision accepted'; end if;

 -- Pages: Claude publishes only a page with no checker issue and a lead photo that passed; recorded as Claude's.
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'CDC', 900000503, 0, 'product', 'c', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin),
  ('ae', 'CDD', 900000504, 0, 'product', 'd', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin),
  ('ae', 'CDE', 900000505, 0, 'product', 'e', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content) values
  (r, 'ae', 900000503, 0, 'c', 'single', 'selected', 9, '{"state":"priced","price_minor":14900}', format(tpl, 'مشط', 'beauty', 'cd-comb')::jsonb),
  (r, 'ae', 900000504, 0, 'd', 'single', 'selected', 8, '{"state":"priced","price_minor":14900}', (format(tpl, 'فرشاة', 'beauty', 'cd-brush')::jsonb) || '{"issues":["set_piece_unclear","needs_fix"]}'),
  (r, 'ae', 900000505, 0, 'e', 'single', 'selected', 7, '{"state":"priced","price_minor":14900}', (format(tpl, 'مرآة', 'beauty', 'cd-mirror')::jsonb) || '{"pictures":{"main_ok":false}}');
 res := public.brain_claude_publish('ae', r);
 if (res->>'approved')::int <> 1 or not exists (select 1 from public.brain_listings where store_code = 'ae' and sku = 'CDC')
    or exists (select 1 from public.brain_listings where store_code = 'ae' and sku in ('CDD', 'CDE')) then raise exception 'claude publish %', res; end if;
 if (select decided_via || '/' || coalesce(decided_by::text, '-') from public.brain_product_analysis where run_id = r and product_id = 900000503) <> 'claude/-' then raise exception 'page not recorded as Claude''s'; end if;
 if has_function_privilege('authenticated', 'public.brain_claude_publish(text, uuid, bigint[])', 'execute') then raise exception 'publish privileges'; end if;
end $$;
rollback;
