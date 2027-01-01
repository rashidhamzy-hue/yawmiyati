-- The rhythm of the Taager sync (docs/handoff/SYNC-RHYTHM.md): every rhythm, the automatic steps, what is due and why, one message and no second, proposals.
-- Made-up figures; rolled back.
begin;
create function pg_temp.eq(a anyelement, b anyelement, what text) returns void language plpgsql as $$ begin if a is distinct from b then raise exception '%: % instead of %', what, a, b; end if; end $$;
create temp table at(t timestamptz); insert into at values ((current_date + time '12:00') at time zone 'Asia/Beirut');
alter table public.stores disable trigger user;
update public.sync_limits set open_hours = 48, opening_hours = 12, order_minutes = 300, calm_hours = 24, daily_orders = 3, four_orders = 20, hourly_orders = 80, daily_visits = 300, hot_size = 40, few_pieces = 20, full_days = 21 where true;
update public.catalogue_pause set since = null where true;
delete from public.owner_channel_outbox where true; delete from public.ad_campaigns where true; delete from public.order_quality_queue where true; delete from public.sale_days where true; delete from public.calendar_dates where true;
-- Oman: one product read so many hours ago, page and list.
create function pg_temp.age(p_hours numeric, p_detail numeric default null) returns void language plpgsql as $$ declare v timestamptz := (select t from at) - make_interval(mins => (p_hours * 60)::integer); begin
  update public.taager_catalog set synced_at = v, detail_synced_at = (select t from at) - make_interval(mins => (coalesce(p_detail, p_hours) * 60)::integer) where market = 'om';
  delete from public.taager_sync_batches b where b.market = 'om' and not exists (select 1 from public.taager_catalog t where t.batch_id = b.id);
  insert into public.taager_sync_batches(market, country, started_at, finished_at, completed_at, listing_count, detail_count, is_full, handled_at, reported_at, verdict) values ('om', 'OMN', v - interval '12 minutes', v, v, 1000, 100, true, v, v, 'passed'); end $$;
-- Three made-up products on sale in Oman.
do $$ declare r uuid; u uuid := (select user_id from public.dashboard_members limit 1); fin jsonb := '{"price":13,"originalPrice":10,"profit":3}'; img text := 'https://media.taager.com/99000001-2222-3333-4444-555555555555.jpg'; begin
  insert into public.dashboard_members(user_id, store_code) select u, s.code from public.stores s on conflict do nothing;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true), set_config('request.jwt.claim.sub', u::text, true);
  update public.brain_listings set paused = '{"by":"test"}' where store_code = 'om' and paused is null; delete from public.taager_sync_batches where market = 'om' and id not in (select batch_id from public.taager_catalog where batch_id is not null);
  insert into public.brain_runs(store_code, stage, status) values ('om', 'review', 'awaiting_review') returning id into r;
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at) select 'om', 'SYN' || g, 970000 + g, 0, 'product', 'منتج ' || g, jsonb_build_object('sku', 'SYN' || g, 'name', 'منتج ' || g, 'financials', fin, 'stockAvailability', jsonb_build_object('stockBucket', 'more_than_50')),
    jsonb_build_object('active', true, 'variant', jsonb_build_object('images', jsonb_build_array(img), 'merchantInfo', jsonb_build_object('orderable', true, 'remainingQuantity', 60), 'availability', 'available')), fin, now() from generate_series(1, 3) g;
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, score, decision, content, owner_decision) select r, 'om', 970000 + g, 0, 'منتج ' || g, 'single', 'home', 'selected', 9, '{"state":"priced","price_minor":24900}',
    jsonb_build_object('title', 'منتج ' || g, 'description', 'وصف.', 'image_alt', '["صورة"]'::jsonb, 'category', 'home', 'seo', jsonb_build_object('slug', 'syn-' || g), 'issues', '[]'::jsonb), 'approved' from generate_series(1, 3) g;
  perform public.brain_publish_approved('om', r);
  perform set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true);
end $$;
create function pg_temp.due() returns text language sql as $$ select (public.sync_due('om', (select t from at))->>'what') || ':' || (public.sync_due('om', (select t from at))->>'code') $$;
create function pg_temp.told() returns integer language sql as $$ select count(*)::integer from public.owner_channel_outbox where payload->>'title' = 'A Taager sync is due' $$;
do $$ declare v jsonb; n integer; q uuid; v_sku text; v_slug text; u uuid := (select user_id from public.dashboard_members where store_code = 'om' limit 1); a uuid; begin
  perform pg_temp.eq((select count(*)::integer from public.sync_rhythm where rhythm = 'off'), 5, 'every store starts off');
  select t.sku, l.slug into v_sku, v_slug from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id) where b.store_code = 'om' and b.paused is null and l.status = 'published' limit 1;
  if v_sku is null then raise exception 'the practice copy has no product in Oman'; end if;
  update public.stores set checkout_enabled = false, catalog_release_enabled = true where true;
  -- Off and closed: nothing due, nothing said, also not by the older message, also when the sync is very old.
  perform pg_temp.age(500); perform pg_temp.eq(pg_temp.due(), 'none:', 'off'); perform public.sync_tick((select t from at)); perform public.owner_sync_steps((select t from at));
  perform pg_temp.eq((select count(*)::integer from public.owner_channel_outbox), 0, 'off and closed is silent');
  -- Only when needed, closed: nothing. Open: at 48 hours.
  update public.sync_rhythm set rhythm = 'needed' where store_code = 'om'; perform pg_temp.eq(pg_temp.due(), 'none:', 'needed and closed');
  update public.stores set checkout_enabled = true where code = 'om';
  perform pg_temp.age(47); perform pg_temp.eq(pg_temp.due(), 'none:', 'open, 47 hours'); perform pg_temp.age(48.1); perform pg_temp.eq(pg_temp.due(), 'quick:reading', 'open, 48 hours');
  perform pg_temp.age(48.1, 800); perform pg_temp.eq(pg_temp.due(), 'full:reading', 'product pages read long ago'); perform pg_temp.age(48.1);
  -- One message, never a second for the same reading, none at night; the older message does not repeat it.
  perform pg_temp.eq(public.sync_remind((current_date + time '23:30') at time zone 'Asia/Beirut'), 0, 'night'); perform pg_temp.eq(public.sync_remind((current_date + time '07:30') at time zone 'Asia/Beirut'), 0, 'early');
  perform public.sync_tick((select t from at)); perform pg_temp.eq(pg_temp.told(), 1, 'told once'); perform public.sync_tick((select t from at) + interval '10 minutes'); perform public.owner_sync_steps((select t from at) + interval '20 minutes');
  perform pg_temp.eq((select count(*)::integer from public.owner_channel_outbox), 1, 'and only once');
  -- The pause silences it.
  perform pg_temp.age(50); update public.catalogue_pause set since = now() where true; perform pg_temp.eq(public.sync_remind((select t from at)), 0, 'paused'); update public.catalogue_pause set since = null where true;
  -- 72 hours without a sync still close the store.
  perform pg_temp.age(73); perform pg_temp.eq(public.store_sync_step('om', (select t from at)), 'closed', 'closed after 72 hours');
  -- A planned opening.
  update public.stores set checkout_enabled = false where code = 'om'; perform pg_temp.age(20);
  perform public.sync_change('om', jsonb_build_object('opening_at', (select t from at) + interval '30 hours'), 'admin', u, (select t from at)); perform pg_temp.eq(pg_temp.due(), 'none:', 'opening in 30 hours');
  update public.sync_rhythm set opening_at = (select t from at) + interval '11 hours' where store_code = 'om'; perform pg_temp.eq(pg_temp.due(), 'quick:opening', 'opening in 11 hours'); perform pg_temp.age(0.5); perform pg_temp.eq(pg_temp.due(), 'none:', 'read since');
  begin perform public.sync_change('om', jsonb_build_object('opening_at', (select t from at) - interval '1 day'), 'admin', u, (select t from at)); raise exception 'an opening in the past'; exception when sqlstate '22023' then null; end;
  update public.sync_rhythm set opening_at = null where store_code = 'om';
  -- A waiting order: the short reading of the hot list, which holds its product first.
  update public.stores set checkout_enabled = true where code = 'om';
  insert into public.store_orders(store_code, event_id, order_number, status, gate_action, basket_hash, items, phone_hash, subtotal_minor, delivery_minor, total_minor) values ('om', gen_random_uuid(), 'OM-9100001', 'sent', 'hold', repeat('b', 64), jsonb_build_array(jsonb_build_object('sku', v_sku, 'slug', v_slug, 'quantity', 1)), repeat('a', 64), 1000, 0, 1000);
  insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons) values ('om', 'OM-9100001', repeat('a', 64), '{first_order}');
  perform pg_temp.age(4.9); perform pg_temp.eq(pg_temp.due(), 'none:', 'order, reading young enough'); perform pg_temp.age(5.1); perform pg_temp.eq(pg_temp.due(), 'hot:order', 'order, reading too old');
  perform pg_temp.eq((select h.sku || h.why from public.sync_hot_list('om', (select t from at)) h limit 1), v_sku || 'waiting order', 'the order comes first');
  n := (select count(*) from public.sync_hot_list('om', (select t from at), 5)); if n > 5 then raise exception 'the hot list is longer than asked'; end if;
  perform pg_temp.eq(public.sync_remind((select t from at)), 1, 'told for the order'); perform pg_temp.eq(public.sync_remind((select t from at) + interval '1 hour'), 0, 'not again');
  delete from public.order_quality_queue where store_code = 'om';
  -- Once a day, every 4 hours, every hour.
  update public.sync_rhythm set rhythm = 'daily' where store_code = 'om'; perform pg_temp.age(22); perform pg_temp.eq(pg_temp.due(), 'none:', 'daily 22'); perform pg_temp.age(23.5); perform pg_temp.eq(pg_temp.due(), 'quick:reading', 'daily 23.5');
  update public.sync_rhythm set rhythm = 'four_hours' where store_code = 'om'; perform pg_temp.age(3.5); perform pg_temp.eq(pg_temp.due(), 'none:', '4 h'); perform pg_temp.age(4); perform pg_temp.eq(pg_temp.due(), 'stock:interval', '4 h');
  perform pg_temp.eq(public.sync_remind((select t from at)), 0, 'a quick rhythm chosen by hand does not call every 4 hours');
  update public.sync_rhythm set rhythm = 'hourly' where store_code = 'om'; perform pg_temp.age(1); perform pg_temp.eq(pg_temp.due(), 'stock:interval', '1 h'); perform pg_temp.eq((public.sync_due('om', (select t from at))->>'repeat_minutes')::integer, 60, 'repeats');
  -- Automatic: calm, then ads, then fast, then back only after a calm day; a visit, a sale day or orders alone never more than they may.
  delete from public.store_orders where store_code = 'om'; perform public.sync_change('om', '{"rhythm": "auto"}', 'admin', u, (select t from at));
  perform pg_temp.eq((select auto_rhythm from public.sync_rhythm where store_code = 'om'), 'needed', 'calm');
  insert into public.store_visits values ('om', ((select t from at) at time zone 'UTC')::date, 100000); perform public.sync_auto_step((select t from at)); perform pg_temp.eq((select auto_rhythm from public.sync_rhythm where store_code = 'om'), 'daily', 'visits alone: once a day at most'); delete from public.store_visits where true;
  perform public.sync_auto_step((select t from at)); perform pg_temp.eq((select auto_rhythm from public.sync_rhythm where store_code = 'om'), 'daily', 'not down at once');
  perform public.sync_auto_step((select t from at) + interval '23 hours'); perform pg_temp.eq((select auto_rhythm from public.sync_rhythm where store_code = 'om'), 'daily', 'not yet');
  perform public.sync_auto_step((select t from at) + interval '24 hours'); perform pg_temp.eq((select auto_rhythm from public.sync_rhythm where store_code = 'om'), 'needed', 'down after a calm day');
  insert into public.sale_days values ('A sale', ((select t from at) at time zone 'Asia/Riyadh')::date, ((select t from at) at time zone 'Asia/Riyadh')::date, '{om}'); perform pg_temp.eq((select want from public.sync_auto_want('om', (select t from at))), 'daily', 'sale day'); delete from public.sale_days where true;
  insert into public.store_orders(store_code, event_id, order_number, status, gate_action, basket_hash, items, phone_hash, subtotal_minor, delivery_minor, total_minor, created_at)
    select 'om', gen_random_uuid(), 'OM-92' || lpad(i::text, 5, '0'), 'sent', 'allow', repeat('b', 64), jsonb_build_array(jsonb_build_object('sku', v_sku, 'slug', v_slug, 'quantity', 1)), md5(i::text) || md5(i::text), 1000, 0, 1000, (select t from at) - interval '10 hours' from generate_series(1, 90) i;
  perform pg_temp.eq((select want from public.sync_auto_want('om', (select t from at))), 'hourly', '90 orders'); delete from public.store_orders where order_number > 'OM-9200030'; perform pg_temp.eq((select want from public.sync_auto_want('om', (select t from at))), 'four_hours', '30 orders');
  delete from public.store_orders where order_number > 'OM-9200005'; perform pg_temp.eq((select want from public.sync_auto_want('om', (select t from at))), 'daily', '5 orders'); delete from public.store_orders where store_code = 'om';
  -- A store that closes goes down at once.
  update public.sync_rhythm set auto_rhythm = 'hourly' where store_code = 'om'; update public.stores set checkout_enabled = false where code = 'om'; perform public.sync_auto_step((select t from at)); perform pg_temp.eq((select auto_rhythm from public.sync_rhythm where store_code = 'om'), 'needed', 'closed');
  -- Limits, and a proposal that changes nothing before the tap.
  begin perform public.sync_change('om', '{"limits": {"daily_orders": 50}}', 'admin', u); raise exception 'a limit above the next one'; exception when check_violation then null; end;
  begin perform public.sync_change('om', '{"limits": {"rush": 1}}', 'admin', u); raise exception 'an unknown limit'; exception when sqlstate '22023' then null; end;
  begin perform public.sync_change('om', '{"rhythm": "always"}', 'admin', u); raise exception 'an unknown rhythm'; exception when sqlstate '22023' then null; end;
  update public.owner_channel set tg_user = 77, tg_chat = 77, linked_by = u, linked_at = now() where true;
  a := public.sync_propose('om', '{"rhythm": "daily", "limits": {"order_minutes": 120}}', 'More orders are expected this week.');
  perform pg_temp.eq((select rhythm from public.sync_rhythm where store_code = 'om'), 'auto', 'proposed only');
  v := public.owner_channel_press(77, (select token from public.owner_actions where id = a), 'yes', false); perform pg_temp.eq(v->>'state', 'done', 'tapped');
  perform pg_temp.eq((select rhythm || changed_via from public.sync_rhythm where store_code = 'om'), 'dailytelegram', 'changed by the tap'); perform pg_temp.eq((select order_minutes from public.sync_limits where store_code = 'om'), 120, 'the limit too');
  -- The owner's own reading: lists only when asked.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true), set_config('request.jwt.claim.sub', u::text, true);
  v := public.owner_sync_plan(true); perform pg_temp.eq(jsonb_typeof(v->'stores'), 'array', 'the plan'); v := public.owner_sync_set('om', '{"rhythm": "off"}');
  perform pg_temp.eq((select x->>'rhythm' from jsonb_array_elements(v->'stores') x where x->>'store' = 'om'), 'off', 'set back');
end $$;
rollback;
