-- Rollback-only test for 20261231155000: the delivery we pay leaves the profit of a real order, the pieces left at Taager, real daily sales,
-- the message about an advertised product that runs low (with the lock only for real daily orders), and Iraq's fresh sync before a start.
begin;
update public.catalogue_pause set since = null where one; -- as without the owner's pause (20270124090000)
-- This test is about something else than the launch gate (docs/launch-gate-test.sql). Undone at the end, like everything here.
alter table public.stores disable trigger zz_launch_gate_guard;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
-- Levels A and B, countries and own money have their own test (docs/ad-levels-test.sql): here every product the code calls good counts as level A and every country may advertise.
create or replace function public.ad_levels_rebuild(p_store text, p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path to '' as $$ begin
 insert into public.ad_levels(store_code, listing_id, level, earning_usd) select p_store, b.listing_id, 'A', 20 from public.brain_listings b where b.store_code = p_store on conflict (store_code, listing_id) do update set level = 'A', reasons = '{}'; return '{}'; end $$;
create function pg_temp.level_a() returns trigger language plpgsql as $$ begin perform public.ad_levels_rebuild(new.store_code); new.level := case when new.ok then 'A' end; return new; end $$;
create trigger a_test_level before insert or update on public.ad_verdicts for each row execute function pg_temp.level_a();
update public.ad_rules set needs_proof = false, min_products = 1, own_money_delivered = 1 where store_code <> '';
do $$
declare u uuid; e text; b record; run uuid; k text; n integer; j jsonb; v1 uuid; v2 uuid; c uuid[]; t timestamptz := now(); fin jsonb := '{"price":130,"originalPrice":100,"profit":30}'; m record;
 one jsonb := '{"active":true,"variant":{"images":["https://media.taager.com/99000001-2222-3333-4444-555555555555.jpg"],"merchantInfo":{"orderable":true},"availability":"available"}}';
begin
 -- 1. Pieces left: the exact count where it fits the band; a count of 0 or above the band is older than the band; nothing stated is null.
 for m in select * from (values ('from_50_to_60', 55, 55), ('from_50_to_60', 80, 50), ('from_50_to_60', 0, 50), ('from_50_to_60', 30, 30), ('from_50_to_60', null, 50), ('less_than_30', 12, 12), ('more_than_50', 400, 400), ('not_available', 9, 0), (null, 44, 44), (null, null, null)) x(band, said, want) loop
  if public.taager_pieces(jsonb_build_object('stockAvailability', jsonb_build_object('stockBucket', m.band)), jsonb_build_object('variant', jsonb_build_object('merchantInfo', jsonb_build_object('remainingQuantity', m.said)))) is distinct from m.want then raise exception 'pieces: %', m; end if;
 end loop;
 if has_function_privilege('authenticated', 'public.ads_stock_watch(timestamptz)', 'execute') or has_function_privilege('anon', 'public.product_sales_daily(text, timestamptz)', 'execute') then raise exception 'open'; end if;

 -- 2. One product in Saudi Arabia and one in Iraq.
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1; insert into public.dashboard_members(user_id, store_code) select u, s.code from public.stores s on conflict do nothing;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
 foreach k in array array['sa', 'iq'] loop
  -- The real products, read today, would keep the store's sync fresh: off sale here, inside the test only (as in late-sync-test.sql).
  update public.brain_listings set paused = '{"by":"test"}' where store_code = k and paused is null;
  insert into public.brain_runs(store_code, stage, status) values (k, 'review', 'awaiting_review') returning id into run;
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at) values
   (k, 'STK' || k, 990001, 0, 'product', 'p', jsonb_build_object('financials', case k when 'iq' then '{"price":45000,"originalPrice":40000,"profit":5000}'::jsonb else fin end) || case k when 'sa' then '{"stockAvailability":{"stockBucket":"from_60_to_70"}}'::jsonb else '{}' end, one, case k when 'iq' then '{"price":45000,"originalPrice":40000,"profit":5000}'::jsonb else fin end, t);
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
   (run, k, 990001, 0, 'p', 'single', 'selected', 9, jsonb_build_object('state', 'priced', 'price_minor', case k when 'iq' then 70000000 else 24900 end), jsonb_build_object('title', 'منتج', 'description', 'وصف.', 'image_alt', '["صورة"]'::jsonb, 'category', 'home', 'seo', jsonb_build_object('slug', 'stk-' || k), 'issues', '[]'::jsonb), 'approved');
  perform public.brain_publish_approved(k, run);
 end loop;
 -- On the real database ordering may open only when Taager's offers are confirmed: confirmed here, inside the test only.
 update public.taager_offer_trust set state = 'confirmed' where store_code in ('sa', 'iq');
 -- The real store has had a full Taager sync, and what it did not bring counts as gone: set aside here, inside the test only.
 update public.taager_sync_batches set is_full = false where market in ('sa', 'iq');
 update public.stock_rules set enabled = true where store_code in ('sa', 'iq'); update public.stores set checkout_enabled = true, catalog_release_enabled = true where code in ('sa', 'iq');

 -- 3. A real order over the free amount: the same products and cost earn exactly one delivery fee less than when the shopper pays it.
 perform public.order_tracking_upsert('sa', jsonb_build_array(
  jsonb_build_object('woo_order_id', 9900011, 'order_number', 'S1', 'status', 'delivered', 'placed_at', t, 'modified_at', t, 'total_minor', 27700, 'delivery_minor', 2800, 'items', '[{"sku":"STKsa","quantity":1,"total_minor":24900}]'::jsonb),
  jsonb_build_object('woo_order_id', 9900012, 'order_number', 'S2', 'status', 'delivered', 'placed_at', t, 'modified_at', t, 'total_minor', 24900, 'delivery_minor', 0, 'items', '[{"sku":"STKsa","quantity":1,"total_minor":24900}]'::jsonb)));
 if (select max(profit_minor) - min(profit_minor) from public.order_tracking where store_code = 'sa' and woo_order_id in (9900011, 9900012)) is distinct from (select delivery_fee_minor from public.store_commerce_facts where store_code = 'sa')::bigint then raise exception 'the delivery we pay is not in the profit'; end if;

 -- 4. An ad in Saudi Arabia: 60 pieces. Five dollars a day at five an order is one a day: 60 days, nothing to say.
 update public.owner_channel set tg_user = 1, tg_chat = 1, linked_at = t, linked_by = u where true;
 perform public.owner_ads_set('live', null, 'true'); perform public.owner_ads_set('mode', 'snapchat', 'api'); perform public.owner_ads_set('credit', 'snapchat', '500 ' || (public.ads_day(t) + 60));
 foreach k in array array['snapchat', 'total'] loop perform public.owner_ads_set('day', k, '50'); perform public.owner_ads_set('month', k, '900'); end loop;
 perform public.owner_ad_target_set('sa', 5); perform public.owner_ad_target_set('iq', 5);
 foreach k in array array['sa', 'iq'] loop
  select x.listing_id, x.price_minor, x.sku into b from public.brain_listings x where x.store_code = k and x.sku = 'STK' || k; if b.sku is null then raise exception 'not published: %', k; end if;
  perform public.ads_video_save(jsonb_build_object('store', k, 'sku', b.sku, 'idea', 'How it works', 'hook', 'First seconds', 'seconds', 9, 'version', 'ad', 'price_minor', b.price_minor, 'music', 'licensed', 'file_url', 'https://files.example/a.mp4', 'key', '990001-' || k || '-ad-a-v1'));
 end loop;
 select id into v1 from public.ad_videos where key = '990001-sa-ad-a-v1'; select id into v2 from public.ad_videos where key = '990001-iq-ad-a-v1';
 -- Without today's pass of the ad rule nothing is even asked.
 if public.ads_propose('sa', 'snapchat', array[v1], array['990001-sa-ad-a-v1-snapchat-28dec26'], 5, array['l'], null, t) is not null then raise exception 'asked without a pass'; end if;
 perform public.ads_verdicts_save('sa', (select jsonb_agg(jsonb_build_object('id', listing_id, 'ok', true, 'pieces', 60)) from public.brain_listings where sku = 'STKsa'), t); perform public.ads_verdicts_save('iq', (select jsonb_agg(jsonb_build_object('id', listing_id, 'ok', true)) from public.brain_listings where sku = 'STKiq'), t);
 if (select array_agg(pieces order by store_code) from public.ad_verdicts) is distinct from array[null, 60] then raise exception 'pieces of the verdicts'; end if;
 c := public.ads_propose('sa', 'snapchat', array[v1], array['990001-sa-ad-a-v1-snapchat-28dec26'], 5, array['l'], null, t); e := public.ads_approve(c[1], 5, t); if e <> 'ok' then raise exception 'not started: %', e; end if;
 perform public.ads_stock_watch(t); if exists (select 1 from public.owner_channel_outbox where dedupe like 'ads:%:%' and kind = 'ads_note') then raise exception 'a message without need'; end if;

 -- 5. Ten pieces on one single day are no daily rate for a lock, but the stock is short: a warning, once, without a lock.
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, created_at)
  select 'sa', 'STK-' || g, gen_random_uuid(), 'sent', 'allow', 24900, 0, 24900, jsonb_build_array(jsonb_build_object('sku', 'STKsa', 'slug', (select slug from public.country_listings where id = (select listing_id from public.brain_listings where sku = 'STKsa')), 'title', 'p', 'quantity', 2, 'total_minor', 49800)), repeat('a', 64), repeat('b', 64), t - interval '1 hour' from generate_series(1, 8) g;
 if (select row(pieces, order_days, per_day)::text from public.product_sales_daily('sa', t)) is distinct from '(16,1,5.33)' then raise exception 'sales: %', (select row(pieces, order_days, per_day)::text from public.product_sales_daily('sa', t)); end if;
 perform public.ads_stock_watch(t); perform public.ads_stock_watch(t + interval '1 day');
 select count(*), max(payload::text) into n, e from public.owner_channel_outbox where kind = 'ads_note'; if n <> 1 or e !~ 'About 60 pieces left' or e ~* 'lock|taager\.com' then raise exception 'warning: % %', n, e; end if;

 -- 6. Orders on four days, 4 pieces a day, while the budget should bring 5: now the lock is suggested, with the link and 14 days of real sales; once a week.
 update public.store_orders set created_at = t - (substr(order_number, 5)::integer % 4) * interval '1 day' where order_number like 'STK-%';
 update public.owner_ad_targets set target_usd = 1 where store_code = 'sa';
 perform public.ads_stock_watch(t + interval '1 hour'); perform public.ads_stock_watch(t + interval '2 days');
 select count(*), max(payload::text) into n, e from public.owner_channel_outbox where kind = 'ads_note' and dedupe like 'ads:lock:%';
 if n <> 1 or e !~ 'https://taager\.com/sa/products/990001' or e !~ 'lock 56 pieces' or e !~ 'I never send this request' or e ~* 'preorder|exclusive' then raise exception 'lock: % %', n, e; end if;
 perform public.ads_stock_watch(t + interval '8 days'); if (select count(*) from public.owner_channel_outbox where kind = 'ads_note') > 3 then raise exception 'too many'; end if;
 -- Nothing of this is a question with a button, and nothing goes to Taager.
 if exists (select 1 from public.owner_channel_outbox where kind = 'ads_note' and action_id is not null) then raise exception 'a button'; end if;

 -- 7. Iraq: no quantity. The start needs a sync of the last 24 hours, at the tap and again when Creatify makes it; a pause never waits.
 perform public.ads_verdicts_save('iq', (select jsonb_agg(jsonb_build_object('id', listing_id, 'ok', true)) from public.brain_listings where sku = 'STKiq'), t);
 c := public.ads_propose('iq', 'snapchat', array[v2], array['990001-iq-ad-a-v1-snapchat-28dec26'], 5, array['l'], null, t);
 update public.taager_catalog set synced_at = t - interval '25 hours' where sku = 'STKiq';
 e := public.ads_approve(c[1], 5, t); if e <> 'sync_late' or exists (select 1 from public.ad_campaigns where id = c[1] and state = 'on') then raise exception 'started without a fresh sync: %', e; end if;
 update public.taager_catalog set synced_at = t - interval '23 hours' where sku = 'STKiq';
 e := public.ads_approve(c[1], 5, t); if e <> 'ok' then raise exception 'a fresh sync and still not: %', e; end if;
 update public.ad_moves set lease_until = null, next_try_at = t where true;
 j := public.ads_moves_take(t + interval '2 hours'); if j::text like '%iq-ad-a%' then raise exception 'handed out with an old sync'; end if;
 perform public.ads_stock_watch(t + interval '2 hours'); if not exists (select 1 from public.owner_channel_outbox where store_code = 'iq' and dedupe like 'ads:sync:%') then raise exception 'nobody was told to sync'; end if;
 update public.taager_catalog set synced_at = t + interval '1 hour' where sku = 'STKiq'; update public.ad_moves set lease_until = null, next_try_at = t where true;
 j := public.ads_moves_take(t + interval '2 hours'); if j::text not like '%iq-ad-a%' then raise exception 'not handed out after the sync: %', j; end if;
 -- Running, and 24 hours without a sync: the ad pauses (owner, 28 Dec 2026; late-sync-test.sql has every step).
 perform public.ads_watch(t + interval '24 hours'); if (select state from public.ad_campaigns where id = c[1]) <> 'on' then raise exception 'paused inside 24 hours'; end if;
 perform public.ads_watch(t + interval '26 hours'); if (select state || ' ' || why from public.ad_campaigns where id = c[1]) is distinct from 'stopped sync_late' then raise exception 'an old sync and the ad goes on: %', (select state || ' ' || why from public.ad_campaigns where id = c[1]); end if;
 raise notice 'ads stock ok';
end $$;
rollback;
