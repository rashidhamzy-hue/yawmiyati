-- Rollback-only test for 20270206090000_ad_levels.sql: level A and B, every reason that keeps a product out of ads, countries by figures, own money, the owner's file with "looked", and that a product which can never pass is not asked for again.
begin;
update public.catalogue_pause set since = null where one;
alter table public.stores disable trigger zz_launch_gate_guard;
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
create function pg_temp.l(p_sku text) returns uuid language sql as $$ select listing_id from public.brain_listings where store_code = 'sa' and sku = p_sku $$;
create function pg_temp.said(p_sku text) returns text language sql as $$ select coalesce(level, array_to_string(reasons, ',')) from public.ad_levels where store_code = 'sa' and listing_id = pg_temp.l(p_sku) $$;
create function pg_temp.want(p_sku text, p_said text) returns void language plpgsql as $$ begin perform public.ad_levels_rebuild('sa'); if pg_temp.said(p_sku) is distinct from p_said then raise exception '%: % instead of %', p_sku, pg_temp.said(p_sku), p_said; end if; end $$;
do $$
declare u uuid; r uuid; f text; k text; x text; v uuid; v_file jsonb; res jsonb; fin jsonb := '{"price":120,"originalPrice":60,"profit":60}'; fee numeric; c uuid; t timestamptz := now(); n integer;
begin
 foreach f in array array['ad_rules', 'market_looks', 'page_questions', 'ad_levels'] loop
  if has_table_privilege('anon', 'public.' || f, 'select') or has_table_privilege('authenticated', 'public.' || f, 'select, insert, update, delete') or not (select relrowsecurity from pg_class where oid = ('public.' || f)::regclass) then raise exception '% is open', f; end if; end loop;
 foreach f in array array['ad_levels_rebuild(text, timestamptz)', 'ad_countries()', 'ad_money_fault(text, uuid, text)', 'comparisons_import(jsonb, boolean, uuid, text)', 'market_never_passes(text, text)'] loop
  if has_function_privilege('anon', 'public.' || f, 'execute') or has_function_privilege('authenticated', 'public.' || f, 'execute') then raise exception '% is open', f; end if; end loop;
 if exists (select 1 from public.ad_rules where min_earning_usd is not null or no_form_stop_usd is not null or no_order_stop_usd is not null) then raise exception 'an amount of money stands in the repository'; end if;

 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
 insert into public.brain_runs(store_code, stage, status) values ('sa', 'review', 'awaiting_review') returning id into r;
 for n in 1..4 loop
  k := 'ADL' || n; x := (array['مصباح مكتب', 'رف معدني', 'خلاط يدوي', 'حامل هاتف'])[n];
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, stock_pieces) values ('sa', k, 970000 + n, 0, 'product', k, jsonb_build_object('financials', fin),
    jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/1111111' || n || '-2222-3333-4444-555555555555.jpg'), 'merchantInfo', '{"orderable":true}'::jsonb, 'availability', 'available'), 'active', true), fin, 80);
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision)
   values (r, 'sa', 970000 + n, 0, x, 'single', 'selected', 9, '{"state":"priced","price_minor":19900}', jsonb_build_object('title', x, 'description', 'وصف.', 'image_alt', jsonb_build_array('صورة'), 'category', 'home', 'seo', jsonb_build_object('slug', 'ad-level-' || n), 'issues', '[]'::jsonb), 'approved');
 end loop;
 res := public.brain_publish_approved('sa', r); if (res->>'published')::int <> 4 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('sa', true);
 insert into public.picture_scores(picture, score, reason, ground) select b.media->0->>'id', 5, 'test', 'white' from public.brain_listings b where b.store_code = 'sa' and b.sku like 'ADL%' on conflict (picture) do update set score = 5;
 select delivery_fee_minor / 100.0 into fee from public.store_commerce_facts where store_code = 'sa';

 -- Nobody has looked, and no least earning is set: nothing may be advertised.
 perform pg_temp.want('ADL1', 'market_not_checked,earning_not_set');
 update public.ad_rules set min_earning_usd = 10 where store_code = 'sa';
 perform pg_temp.want('ADL1', 'market_not_checked');

 -- The owner's file: 1 passes, 2 fails, 3 was looked for and not found, 4 is weaker proof at a much lower price.
 v_file := jsonb_build_object('real', jsonb_build_array(
    jsonb_build_object('store', 'sa', 'sku', 'ADL1', 'shop', 'Shop', 'url', 'https://shop.example/1', 'price', '230', 'delivery', '0', 'sure', 'high', 'date', current_date),
    jsonb_build_object('store', 'sa', 'sku', 'ADL2', 'shop', 'Shop', 'url', 'https://shop.example/2', 'price', '90', 'sure', 'high', 'date', current_date)),
   'looked', jsonb_build_array(jsonb_build_object('store', 'sa', 'sku', 'ADL3', 'result', 'none', 'date', current_date, 'shop', 'Shop', 'url', 'https://shop.example/3', 'price', '150'),
    jsonb_build_object('store', 'sa', 'sku', 'ADL4', 'result', 'weak_fail', 'date', current_date, 'shop', 'Shop', 'url', 'https://shop.example/4', 'price', '60')));
 begin perform public.owner_comparisons_import(jsonb_set(v_file, '{looked,0,result}', '"perhaps"'), true); raise exception 'a word that is no result'; exception when sqlstate '22023' then null; end;
 res := public.owner_comparisons_import(v_file, false); if exists (select 1 from public.market_looks) or (res->>'looked')::int <> 2 then raise exception 'counted only: %', res; end if;
 perform public.owner_comparisons_import(v_file, true);
 if (select subject from public.owner_channel_log where what = 'Price comparisons' order by at desc limit 1) <> '2 real shops, 0 similar stores, 2 looked for' then raise exception 'log'; end if;
 perform pg_temp.want('ADL1', 'A'); perform pg_temp.want('ADL2', 'fails_real_shop,never_passes,not_featured'); perform pg_temp.want('ADL3', 'B'); perform pg_temp.want('ADL4', 'unsure_and_cheaper,not_featured');
 if not (select d.last from public.product_standing d where d.store_code = 'sa' and d.listing_id = pg_temp.l('ADL4')) then raise exception 'weaker proof of a much lower price keeps it off the first places'; end if;
 -- Once our own price comes down to it, the weaker proof speaks against nothing any more.
 update public.market_looks set closest_minor = 21000 where sku = 'ADL4'; perform public.store_market_apply('sa'); perform pg_temp.want('ADL4', 'B'); if (select d.last from public.product_standing d where d.store_code = 'sa' and d.listing_id = pg_temp.l('ADL4')) then raise exception 'still last'; end if;
 if not public.market_never_passes('sa', 'ADL2') or public.market_never_passes('sa', 'ADL1') then raise exception 'never passes'; end if;

 -- B: half the price, a similar store, too long ago.
 update public.market_looks set closest_minor = 10000 where sku = 'ADL3'; perform pg_temp.want('ADL3', 'much_cheaper_similar'); update public.market_looks set closest_minor = 15000 where sku = 'ADL3';
 insert into public.similar_store_prices(store_code, sku, url, shop, price_minor, delivery_minor, checked_on) values ('sa', 'ADL3', 'https://souqwaffar.com/x', 'Souq Waffar', 21000, 0, current_date);
 perform pg_temp.want('ADL3', 'over_similar_store'); update public.similar_store_prices set price_minor = ((199 + fee) * 100 / 1.05 + 1)::bigint where sku = 'ADL3'; perform pg_temp.want('ADL3', 'B');
 update public.market_looks set looked_on = current_date - 15 where sku = 'ADL3'; perform pg_temp.want('ADL3', 'check_too_old'); update public.market_looks set looked_on = current_date where sku = 'ADL3';
 update public.market_price_evidence set seen_at = now() - interval '15 days' where sku = 'ADL1'; perform pg_temp.want('ADL1', 'check_too_old'); update public.market_price_evidence set seen_at = now() where sku = 'ADL1';
 -- Everything else that keeps a product out.
 update public.market_looks set warning = 'the colour differs' where sku = 'ADL1'; perform pg_temp.want('ADL1', 'check_has_warning'); update public.market_looks set warning = null where sku = 'ADL1';
 insert into public.page_questions(store_code, listing_id, question) values ('sa', pg_temp.l('ADL1'), 'How many watts?'); perform pg_temp.want('ADL1', 'page_not_settled'); update public.page_questions set settled_on = current_date, settled_how = 'the box' where listing_id = pg_temp.l('ADL1');
 update public.taager_catalog set stock_pieces = 29 where market = 'sa' and sku = 'ADL1'; perform pg_temp.want('ADL1', 'stock_thin'); update public.taager_catalog set stock_pieces = 30 where market = 'sa' and sku = 'ADL1'; perform pg_temp.want('ADL1', 'A');
 update public.picture_scores set owner_score = 3 where picture = (select media->0->>'id' from public.brain_listings where listing_id = pg_temp.l('ADL1')); perform pg_temp.want('ADL1', 'picture_too_weak'); update public.picture_scores set owner_score = null where score = 5;
 update public.ad_rules set min_earning_usd = 90 where store_code = 'sa'; perform pg_temp.want('ADL1', 'profit_too_low'); update public.ad_rules set min_earning_usd = 10 where store_code = 'sa';
 -- The words on the page. "Not a medical device" is no claim.
 if public.ad_forbidden_words('جهاز تدليك لتخفيف آلام الظهر') <> 'claim_health' or public.ad_forbidden_words('حزام للتنحيف') <> 'claim_slimming' or public.ad_forbidden_words('نظارة لحماية العين') <> 'claim_eyesight' or public.ad_forbidden_words('كريم تَبْييض') <> 'claim_whitening'
    or public.ad_forbidden_words('كاميرا صغيرة خفية') <> 'hidden_camera' or public.ad_forbidden_words('سماعات مثل AirPods') <> 'copied_brand' or public.ad_forbidden_words('مصباح مكتب، وليس جهازا طبيا') is not null or public.ad_forbidden_words('حقيبة الأم بمفاصل معدنية. توقف عن الاستخدام إذا شعرت بألم.') is not null or public.ad_forbidden_words('ألماس المطبخ والمعالج السريع') is not null then raise exception 'words'; end if;

 -- Countries: Saudi Arabia by its own figures; the others only after three delivered orders marked right and five products.
 perform pg_temp.want('ADL1', 'A');
 if not (select may from public.ad_countries() where store_code = 'sa') or (select count(*) from public.ad_countries() where may) <> 1 or (select why from public.ad_countries() where store_code = 'ae') <> 'orders_not_proven' then raise exception 'countries'; end if;
 if (select (level_a, level_b)::text from public.ad_countries() where store_code = 'sa') <> '(1,2)' then raise exception 'counted'; end if;
 update public.ad_store_gates set state = 'stopped' where store_code = 'ae'; if (select why from public.ad_countries() where store_code = 'ae') <> 'order_wrong' then raise exception 'a wrong order'; end if;

 -- Money: a verdict needs both answers; B never on own money; A only after its own delivered orders paid for themselves.
 perform public.ads_verdicts_save('sa', jsonb_build_array(jsonb_build_object('id', pg_temp.l('ADL1'), 'ok', true), jsonb_build_object('id', pg_temp.l('ADL2'), 'ok', true), jsonb_build_object('id', pg_temp.l('ADL3'), 'ok', true), jsonb_build_object('id', pg_temp.l('ADL4'), 'ok', false, 'reasons', '["stock_thin"]'::jsonb)), t);
 if (select string_agg(coalesce(v2.level, '-') || v2.ok::text, ' ' order by b.sku) from public.ad_verdicts v2 join public.brain_listings b using (listing_id) where v2.store_code = 'sa') <> 'Atrue -false Btrue -false' then raise exception 'verdicts'; end if;
 if public.ad_money_fault('sa', pg_temp.l('ADL1'), 'credit') is not null or public.ad_money_fault('sa', pg_temp.l('ADL3'), 'credit') is not null or public.ad_money_fault('sa', pg_temp.l('ADL3'), 'card') <> 'credit_only' or public.ad_money_fault('sa', pg_temp.l('ADL1'), 'card') <> 'own_money_early'
    or public.ad_money_fault('sa', pg_temp.l('ADL2'), 'credit') <> 'ad_rule' or public.ad_money_fault('ae', pg_temp.l('ADL1'), 'credit') <> 'country_not_ready' then raise exception 'money'; end if;
 raise notice 'ad levels ok';
end $$;
rollback;
