-- Rollback-only test for 20270206110000_ad_plan.sql: the coupon sentence part by part, the plan, two taps at once, what the tap writes and what it never touches, the stops after a fixed sum, a price for two pieces, the four cards.
begin;
update public.catalogue_pause set since = null where one;
alter table public.stores disable trigger zz_launch_gate_guard;
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
create function pg_temp.l(p_sku text) returns uuid language sql as $$ select listing_id from public.brain_listings where store_code = 'sa' and sku = p_sku $$;
do $$
declare u uuid; r uuid; k text; ti text; f text; res jsonb; fin jsonb := '{"price":120,"originalPrice":60,"profit":60}'; n integer; t timestamptz := now(); d date := public.ads_day(now()); tok text; c uuid; v uuid; w uuid; l text[]; was text;
begin
 foreach f in array array['ad_plan_rules', 'ad_coupons', 'ad_forms', 'ad_practice', 'ad_steps'] loop
  if has_table_privilege('anon', 'public.' || f, 'select') or has_table_privilege('authenticated', 'public.' || f, 'select, insert, update, delete') or not (select relrowsecurity from pg_class where oid = ('public.' || f)::regclass) then raise exception '% is open', f; end if; end loop;
 foreach f in array array['ad_plan_make(text, numeric, date, date, timestamptz)', 'ad_coupon_said(jsonb, timestamptz)', 'ad_plan_answer(uuid, text, timestamptz)', 'ads_forms_save(jsonb, timestamptz)'] loop
  if has_function_privilege('anon', 'public.' || f, 'execute') or has_function_privilege('authenticated', 'public.' || f, 'execute') then raise exception '% is open', f; end if; end loop;
 if has_function_privilege('anon', 'public.owner_campaign(text, jsonb)', 'execute') then raise exception 'owner_campaign is open'; end if;
 if (select first_usd from public.ad_plan_rules) is not null then raise exception 'an amount of money stands in the repository'; end if;
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
 insert into public.brain_runs(store_code, stage, status) values ('sa', 'review', 'awaiting_review') returning id into r;
 for n in 1..4 loop
  k := 'ADL' || n; ti := (array['مصباح مكتب', 'رف معدني', 'خلاط يدوي', 'حامل هاتف'])[n];
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, stock_pieces) values ('sa', k, 970000 + n, 0, 'product', k, jsonb_build_object('financials', fin),
    jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/1111111' || n || '-2222-3333-4444-555555555555.jpg'), 'merchantInfo', '{"orderable":true}'::jsonb, 'availability', 'available'), 'active', true), fin, 80);
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision)
   values (r, 'sa', 970000 + n, 0, ti, 'single', 'selected', 9, '{"state":"priced","price_minor":19900}', jsonb_build_object('title', ti, 'description', 'وصف.', 'image_alt', jsonb_build_array('صورة'), 'category', 'home', 'seo', jsonb_build_object('slug', 'ad-level-' || n), 'issues', '[]'::jsonb), 'approved');
 end loop;
 res := public.brain_publish_approved('sa', r); if (res->>'published')::int <> 4 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('sa', true);
 update public.owner_channel set tg_user = 7, tg_chat = 7, linked_by = u, linked_at = t where true;
 delete from public.ad_levels where true; insert into public.ad_levels(store_code, listing_id, level, earning_usd) select 'sa', pg_temp.l('ADL' || g), case when g < 3 then 'A' else 'B' end, 15 + g from generate_series(1, 4) g;

 -- No draft and no coupon word: nothing. No amounts yet: no plan. TikTok: not usable. Too few products: no plan.
 if public.ad_coupon_said('{"coupon":false,"usd":500}', t)->>'state' <> 'none' or exists (select 1 from public.ad_coupons) then raise exception 'a figure alone is no coupon'; end if;
 if public.ad_coupon_said(jsonb_build_object('coupon', true, 'channel', 'tiktok', 'usd', 500, 'days', 30, 'starts', d), t)->>'state' <> 'no_tiktok' then raise exception 'tiktok'; end if;
 update public.ad_rules set min_products = 3, min_earning_usd = 3, no_form_stop_usd = 12, no_order_stop_usd = 25 where store_code = 'sa';
 if public.ad_coupon_said(jsonb_build_object('coupon', true, 'channel', 'snapchat', 'usd', 500, 'days', 30, 'starts', d), t)->>'state' <> 'no_amounts' then raise exception 'no amounts'; end if;
 update public.ad_plan_rules set first_usd = 10 where one;
 update public.ad_rules set min_products = 5 where store_code = 'sa'; res := public.ad_coupon_said(jsonb_build_object('coupon', true, 'channel', 'snapchat', 'usd', 500, 'days', 30, 'starts', d), t); if res->>'state' <> 'no_country' or res->>'others' not like '%Saudi Arabia (4 products)%' then raise exception 'no country: %', res; end if;
 update public.ad_rules set min_products = 3 where store_code = 'sa';

 -- Part by part: only what is missing is asked for.
 res := public.ad_coupon_said('{"coupon":true,"usd":5000}', t); if res->'need' <> '["channel", "dates"]' then raise exception 'parts: %', res; end if;
 res := public.ad_coupon_said('{"coupon":false,"channel":"snapchat"}', t); if res->'need' <> '["dates"]' then raise exception 'parts: %', res; end if;
 res := public.ad_coupon_said('{"coupon":false,"days":30}', t); if res->'need' <> '["starts"]' then raise exception 'parts: %', res; end if;
 res := public.ad_coupon_said(jsonb_build_object('coupon', false, 'starts', d + 18), t); if res->>'state' <> 'asked' or res->>'store' <> 'sa' or res->>'ends' <> (d + 48)::text then raise exception 'asked: %', res; end if;
 if public.ad_coupon_said('{"coupon":true,"channel":"meta","other_money":true,"days":10}', t)->'need' <> '["dollars", "starts"]' then raise exception 'dollars'; end if;
 if public.ad_coupon_said(jsonb_build_object('coupon', true, 'channel', 'meta', 'usd', 500, 'starts', d - 40, 'days', 30), t)->'need' <> '["dates"]' then raise exception 'a credit that is over'; end if;
 res := (select plan from public.ad_coupons where state = 'asked');
 if (select sum((e->>'usd')::numeric) from jsonb_array_elements(res->'weeks') e) + (res->>'rest_usd')::numeric <> 5000 or (select count(*) from jsonb_array_elements(res->'weeks')) <> 5 or res->'weeks'->0->>'what' <> 'test' or res->'weeks'->4->>'what' <> 'harvest' or (res->>'videos')::int <> 2 * jsonb_array_length(res->'products') then raise exception 'weeks: %', res; end if;
 select array(select jsonb_array_elements_text(o.payload->'lines')) into l from public.owner_channel_outbox o where o.dedupe like 'ask:ad_plan:%' order by o.id desc limit 1;
 if cardinality(l) not between 9 and 12 or array_to_string(l, ' ') !~ 'never a card' or array_to_string(l, ' ') !~ 'starts no ad' or array_to_string(l, ' ') ~ '%[sIL]' then raise exception 'lines: %', l; end if;

 -- A newer sentence for the same platform: the older button is over.
 select a.token into tok from public.owner_actions a where a.type = 'ad_plan'; res := public.ad_coupon_said(jsonb_build_object('coupon', true, 'channel', 'snapchat', 'usd', 5000, 'days', 30, 'starts', d + 18), t + interval '1 minute');
 if public.owner_channel_press(7, tok, 'yes', true, t + interval '2 minutes')->>'state' <> 'expired' then raise exception 'the older plan can still be used'; end if;
 select a.token into tok from public.owner_actions a where a.type = 'ad_plan' and a.expires_at > t + interval '3 minutes';
 select jsonb_build_object('s', (select to_jsonb(s) from public.ads_settings s), 'm', (select jsonb_agg(p.mode order by p.channel) from public.ad_platforms p), 'o', (select jsonb_agg(s.checkout_enabled order by s.code) from public.stores s), 'n', (select count(*) from public.ad_campaigns))::text into was;
 if public.owner_channel_press(8, tok, 'yes', true, t + interval '3 minutes')->>'state' <> 'stranger' then raise exception 'a stranger'; end if;
 if public.owner_channel_press(7, tok, 'yes', false, t + interval '3 minutes')->>'state' <> 'ask' or exists (select 1 from public.ad_coupons where state = 'accepted') then raise exception 'it asks once more'; end if;
 res := public.owner_channel_press(7, tok, 'yes', true, t + interval '3 minutes'); if res->>'note' <> 'plan_on' then raise exception 'tap: %', res; end if;
 if public.owner_channel_press(7, tok, 'yes', true, t + interval '3 minutes')->>'state' <> 'already' or public.ad_plan_answer((select id from public.ad_coupons where state = 'accepted'), 'yes', t) <> 'plan_old' then raise exception 'the second tap'; end if;
 if (select (p.money, p.credit_usd, p.credit_from, p.credit_ends) from public.ad_platforms p where p.channel = 'snapchat') is distinct from ('credit'::text, 5000::numeric, d + 18, d + 48) or public.ads_credit_left('snapchat') <> 5000 then raise exception 'credit'; end if;
 if (select count(*) from public.ad_limits x where x.scope in ('snapchat', 'total') and x.month_usd = 5000 and x.day_usd > 0) <> 2 or exists (select 1 from public.ad_limits x where x.scope in ('meta', 'tiktok') and (x.day_usd is not null or x.month_usd is not null)) then raise exception 'limits'; end if;
 if (select count(*) from public.master_tasks m where m.ref like 'coupon:%' and m.who = 'owner' and m.minutes > 0) <> 9 or (select max(m.due_at) from public.master_tasks m where m.ref like 'coupon:%') <> ((d + 18) + time '09:00') at time zone 'Asia/Beirut' then raise exception 'steps'; end if;
 if jsonb_build_object('s', (select to_jsonb(s) from public.ads_settings s), 'm', (select jsonb_agg(p.mode order by p.channel) from public.ad_platforms p), 'o', (select jsonb_agg(s.checkout_enabled order by s.code) from public.stores s), 'n', (select count(*) from public.ad_campaigns))::text <> was then raise exception 'the tap moved a switch or made an ad'; end if;
 -- A limit the owner wrote never rises: a smaller one stays.
 update public.ad_limits set day_usd = 20, month_usd = 100 where scope in ('meta', 'total'); res := public.ad_coupon_said(jsonb_build_object('coupon', true, 'channel', 'meta', 'usd', 500, 'days', 30, 'starts', d), t);
 if public.ad_plan_answer((select id from public.ad_coupons where state = 'asked'), 'yes', t) <> 'plan_on' then raise exception 'meta plan'; end if;
 if exists (select 1 from public.ad_limits where scope in ('meta', 'total') and (day_usd > 20 or month_usd <> 100)) or (select money from public.ad_platforms where channel = 'meta') <> 'credit' then raise exception 'a limit rose'; end if;

 -- The stops after a fixed sum. Forms nobody could read stop nothing; the sum without an order always does.
 insert into public.ad_videos(key, store_code, listing_id, idea, hook, version, price_minor, caption, file_url, state) values ('plan-sa-ad-a-v1', 'sa', pg_temp.l('ADL1'), 'idea', 'hook', 'ad', 19900, 'c', 'https://x.example/1.mp4', 'ready') returning id into v;
 insert into public.ad_campaigns(store_code, channel, listing_id, slug, video_id, test_key, name, money, first_usd, budget_usd, want, have, state, started_at) values ('sa', 'snapchat', pg_temp.l('ADL1'), 'ad-level-1', v, 'plan-sa-ad-v1', 'plan-sa-ad-a-v1-snapchat-1jan27', 'credit', 5, 5, 'running', 'running', 'on', t - interval '2 days') returning id into c;
 insert into public.ad_results(campaign_id, day, spent_usd, read_at) values (c, d, 13, t);
 if (select public.ads_sum_fault(x, t) from public.ad_campaigns x where x.id = c) is not null then raise exception 'unread forms'; end if;
 perform public.ads_forms_save('[]', t); if (select public.ads_sum_fault(x, t) from public.ad_campaigns x where x.id = c) is distinct from 'no_forms' then raise exception 'no forms'; end if;
 if (select public.ads_sum_fault(x, t + interval '4 hours') from public.ad_campaigns x where x.id = c) is not null then raise exception 'an old reading'; end if;
 perform public.ads_forms_save(jsonb_build_array(jsonb_build_object('campaign', 'plan-sa-ad-a-v1-snapchat-1jan27', 'day', d, 'forms', 2)), t); perform public.ads_forms_save('[]', t);
 if (select public.ads_sum_fault(x, t) from public.ad_campaigns x where x.id = c) is not null then raise exception 'a form was opened'; end if;
 update public.ad_results set spent_usd = 25 where campaign_id = c; if (select public.ads_sum_fault(x, t) from public.ad_campaigns x where x.id = c) is distinct from 'no_orders' then raise exception 'no orders'; end if;
 -- A platform above its own published day is found.
 update public.ad_results set spent_usd = 6, day = public.ads_day(t) where campaign_id = c; update public.ad_campaigns set budget_usd = 5, have_budget = 5 where id = c;
 if (select public.ads_overspent(x, t) from public.ad_campaigns x where x.id = c) is not null then raise exception 'inside its rules'; end if; update public.ad_results set spent_usd = 9 where campaign_id = c;
 if (select public.ads_overspent(x, t) from public.ad_campaigns x where x.id = c) is distinct from 'overspent' then raise exception 'above its rules'; end if;
 if (select public.ads_blocker_settings(x, t) from public.ad_campaigns x where x.id = c) <> 'ads_off' then raise exception 'ads are off'; end if;
 update public.ads_settings set live = true where one; update public.ad_platforms set mode = 'clicks' where channel = 'snapchat';
 if (select public.ads_blocker_settings(x, t) from public.ad_campaigns x where x.id = c) <> 'credit_not_yet' then raise exception 'the credit begins later'; end if;

 -- A price for two pieces is true only while the offer stands.
 insert into public.ad_videos(key, store_code, listing_id, idea, hook, version, price_minor, offer, pieces, caption, file_url, state) values ('two-sa-ad-a-v1', 'sa', pg_temp.l('ADL2'), 'idea', 'hook', 'ad', 35000, 'quantity', 2, 'c', 'https://x.example/2.mp4', 'ready') returning id into w;
 if (select public.ads_video_fault(x) from public.ad_videos x where x.id = w) is distinct from 'offer_ended' then raise exception 'an offer nobody gives'; end if;

 -- The four cards, for the owner only.
 if public.owner_campaign('plan')->>'says' !~ 'In use' or jsonb_array_length(public.owner_campaign('coupons')->'rows') <> 2 or public.owner_campaign('practice') <> '{}' or jsonb_array_length(public.owner_campaign('calendar')->'rows') <> 13 then raise exception 'cards'; end if;
 perform set_config('request.jwt.claims', '{}', true); perform set_config('request.jwt.claim.sub', '', true);
 begin perform public.owner_campaign('plan'); raise exception 'a stranger reads the plan'; exception when insufficient_privilege then null; end;
 if exists (select 1 from public.master_timetable m where array_to_string(m.clicks, ' ') ~ '/admin → (Ads|Home|Settings → Stores)') then raise exception 'an old page name'; end if;
end $$;
rollback;
