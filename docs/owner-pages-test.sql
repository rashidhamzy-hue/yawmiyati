-- Rollback-only test for 20261231090000_owner_pages.sql: the reads of the owner's pages, the ordering switch, the ad figures
-- the owner types, the saved analytics and the order alert. Made-up products, orders and figures only.
begin;
-- This test is about something else than the launch gate (docs/launch-gate-test.sql). Undone at the end, like everything here.
alter table public.stores disable trigger zz_launch_gate_guard;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; other uuid := gen_random_uuid(); r uuid; b1 uuid := gen_random_uuid(); b2 uuid := gen_random_uuid(); j jsonb; x jsonb; f text; n integer; h text := repeat('a', 64); id1 uuid; l uuid[];
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg'; fin jsonb := '{"price":14,"originalPrice":7,"profit":7}';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"home","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code = 'om' limit 1;
 perform set_config('request.jwt.claim.sub', u::text, true);

 -- An empty store answers with no rows, not with an error.
 j := public.owner_product_facts('ae');
 if jsonb_array_length(j->'rows') <> 0 or j ? 'free_from' is not true then raise exception 'empty store: %', j; end if;
 j := public.owner_order_facts('ae', now() - interval '7 days', now());
 if jsonb_array_length(j->'sources') <> 0 or jsonb_array_length(j->'products') <> 0 then raise exception 'empty orders: %', j; end if;
 if (public.owner_missing_products('ae')->>'to_add')::int <> 0 then raise exception 'empty missing'; end if;

 insert into public.brain_runs(store_code, stage, status) values ('om', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
 select 'om', 'OPT' || g, 980000 + g, 10 + g, 'product', 'منتج ' || g, jsonb_build_object('financials', fin, 'stockAvailability', jsonb_build_object('stockBucket', 'more_than_50')),
        jsonb_build_object('active', true, 'variant', jsonb_build_object('images', jsonb_build_array(img), 'merchantInfo', jsonb_build_object('orderable', true), 'availability', 'available')), fin from generate_series(1, 3) g;
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, score, decision, content)
 select r, 'om', 980000 + g, 10 + g, 'منتج ' || g, 'single', 'home', 'selected', 9 - g, '{"state":"priced","price_minor":15900}'::jsonb, format(tpl, 'منتج ' || g, 'owner-pages-' || g)::jsonb from generate_series(1, 3) g;
 j := public.brain_approve_publish('om', r, null);
 if (j->>'published')::int <> 3 then raise exception 'setup: %', j; end if;
 select array_agg(listing_id order by sku) into l from public.brain_listings where store_code = 'om' and sku like 'OPT%';

 -- Two full syncs: the second no longer holds the third product.
 insert into public.taager_sync_batches(id, market, country, source, listing_count, detail_count, errors, is_full, rows_received, completed_at)
 values (b1, 'om', 'OMN', 'test', 3, 3, '[]', true, 3, now() - interval '2 days'), (b2, 'om', 'OMN', 'test', 2, 2, '[]', true, 2, now() - interval '1 hour');
 update public.taager_catalog set seen_in_full_batch = b2, synced_at = now() where market = 'om' and sku in ('OPT1', 'OPT2');
 update public.taager_catalog set seen_in_full_batch = b1, synced_at = now() - interval '2 days' where market = 'om' and sku = 'OPT3';
 insert into public.market_price_evidence(store_code, sku, url, retailer, price_minor, delivery_minor, match, confidence) values
   ('om', 'OPT1', 'https://shop.example/1', 'Shop', 17000, null, 'exact', 0.9), ('om', 'OPT1', 'https://shop.example/2', 'Shop', 9000, null, 'similar', 0.9);
 insert into public.store_offers(store_code, kind, listing_id, quantity, price_minor, status, decided_at) values ('om', 'quantity', l[1], 2, 30000, 'approved', now());
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, source, connector_order_id, created_at) values
  ('om', 'OM-1', gen_random_uuid(), 'sent', 'allow', 15900, 3000, 18900, '[{"sku":"OPT1","slug":"owner-pages-1","quantity":1,"total_minor":15900}]', h, h, '{"source":"snapchat","medium":"paid","campaign":"winter","paid_click":"sccid"}', 9301, now() - interval '1 day'),
  ('om', 'OM-2', gen_random_uuid(), 'sent', 'allow', 31800, 3000, 34800, '[{"sku":"OPT1","slug":"owner-pages-1","quantity":1,"total_minor":15900},{"sku":"OPT2","slug":"owner-pages-2","quantity":1,"total_minor":15900}]', h, h, '{"source":"snapchat","medium":"paid","campaign":"winter","paid_click":"sccid"}', 9302, now() - interval '1 day'),
  ('om', 'OM-3', gen_random_uuid(), 'refused', 'refuse', 15900, 3000, 18900, '[]', h, h, '{}', null, now() - interval '1 day'),
  ('om', 'OM-4', gen_random_uuid(), 'sent', 'allow', 15900, 3000, 18900, '[{"sku":"OPT2","slug":"owner-pages-2","quantity":1,"total_minor":15900}]', h, h, '{}', 9304, now() - interval '40 days');
 insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, confirmed_at, delivered_at, profit_minor) values
  ('om', 9301, '1', 'delivered', now() - interval '1 day', now(), now(), now(), 3845), ('om', 9302, '2', 'refused', now() - interval '1 day', now(), now(), null, null);

 -- Products.
 j := public.owner_product_facts('om');
 if j->>'full_sync_at' is null then raise exception 'full sync time'; end if;
 select v into x from jsonb_array_elements(j->'rows') v where v->>'sku' = 'OPT1';
 if (x->>'cost_minor')::int <> 7000 or (x->>'minimum_minor')::int <> 14000 or x->>'taager_id' <> '980001' or x->>'stock' <> 'more_than_50' or (x->>'orderable')::boolean is not true or x ? 'gone' or x ? 'hidden'
   or (select count(*) from jsonb_array_elements(x->'shops') q where q->>'match' = 'exact') <> 1 or (x->'quantity'->0->>'price_minor')::int <> 30000 or (x->>'orders')::int <> 2 or (x->>'stock_low')::int <> 50 or (j->>'per_usd')::numeric <> 0.3845 then raise exception 'facts of one product: %', x; end if;
 select v into x from jsonb_array_elements(j->'rows') v where v->>'sku' = 'OPT3';
 if (x->>'gone')::boolean is not true or x->>'hidden' <> 'missing_from_catalogue' then raise exception 'a product Taager dropped: %', x; end if;

 -- Orders of the last 7 days: the refused attempt and the older order are not counted.
 j := public.owner_order_facts('om', now() - interval '7 days', now()); x := j->'sources'->0;
 if jsonb_array_length(j->'sources') <> 1 or x->>'source' <> 'snapchat' or x->>'campaign' <> 'winter' or (x->>'orders')::int <> 2 or (x->>'delivered')::int <> 1 or (x->>'refused')::int <> 1
   or (x->>'confirmed')::int <> 2 or (x->>'profit_usd')::numeric <> 10 then raise exception 'orders by source: %', j; end if;
 if (select (v->>'orders')::int || '/' || (v->>'delivered')::int || '/' || (v->>'profit_usd') from jsonb_array_elements(j->'products') v where v->>'slug' = 'owner-pages-1') <> '2/1/10.00' then raise exception 'orders by product: %', j->'products'; end if;
 begin perform public.owner_order_facts('om', now(), now() - interval '1 day'); raise exception 'a period backwards'; exception when invalid_parameter_value then null; end;

 -- Missing products: only what Taager's latest full sync still holds is a task.
 insert into public.woo_site_checks(store_code, checked_at, ok, site_skus, required, missing, hidden, back, refused, hooks) values ('om', now(), false, 1, 3, array['OPT2', 'OPT3', 'NEVER'], 3, 0, false, '{"ok":true,"active":1}')
 on conflict (store_code) do update set missing = excluded.missing, refused = false, hooks = excluded.hooks;
 j := public.owner_missing_products('om');
 if (j->>'to_add')::int <> 1 or (j->>'gone')::int <> 2 or j->'gone_ids' <> '[980003]'::jsonb then raise exception 'missing products: %', j; end if;

 -- Ordering: starts off, is refused where an order could not reach Taager, is written down, and goes off at any time.
 if exists (select 1 from public.stores where checkout_enabled) then raise exception 'the migration must switch nothing on'; end if;
 update public.stores set catalog_release_enabled = false where code = 'om';
 begin perform public.brain_set_checkout('om', true); raise exception 'on in a hidden store'; exception when invalid_parameter_value then if sqlerrm <> 'store_hidden' then raise; end if; end;
 update public.stores set catalog_release_enabled = true where code = 'om';
 delete from public.woo_connections where store_code = 'om';
 begin perform public.brain_set_checkout('om', true); raise exception 'on without an order site'; exception when invalid_parameter_value then if sqlerrm <> 'order_site_not_connected' then raise; end if; end;
 insert into public.woo_connections(store_code, site_url) values ('om', 'https://ops-om.example');
 update public.woo_site_checks set hooks = '{"ok":false,"active":0}' where store_code = 'om';
 begin perform public.brain_set_checkout('om', true); raise exception 'on while Taager does not listen'; exception when invalid_parameter_value then if sqlerrm <> 'taager_not_listening' then raise; end if; end;
 update public.woo_site_checks set hooks = '{"ok":true,"active":1}' where store_code = 'om';
 -- Without stock control no store opens (20270109090000_stock_control.sql).
 begin perform public.brain_set_checkout('om', true); raise exception 'on without stock control'; exception when invalid_parameter_value then if sqlerrm <> 'stock_control_off' then raise; end if; end;
 perform public.owner_stock_set('om', 'enabled', 'true');
 -- An offer Taager never charged us for keeps ordering closed until a test order confirms it (20270102090000_taager_offer_trust.sql).
 begin perform public.brain_set_checkout('om', true); raise exception 'on with an offer nobody confirmed'; exception when invalid_parameter_value then if sqlerrm not like 'taager_offers_not_confirmed%' then raise; end if; end;
 perform public.taager_offer_tested('om', 'quantity', 30000, 30000, 'made-up test order');
 perform public.brain_set_checkout('om', true); perform public.brain_set_checkout('om', true);
 if not (select checkout_enabled from public.stores where code = 'om') or (select count(*) from public.stores where checkout_enabled) <> 1 or (select count(*) from public.ordering_switch_log where store_code = 'om') <> 1 then raise exception 'ordering on'; end if;
 update public.stores set catalog_release_enabled = false where code = 'om';
 perform public.brain_set_checkout('om', false);
 if (select checkout_enabled from public.stores where code = 'om') or (select changed_by from public.ordering_switch_log where not enabled) <> u then raise exception 'ordering off'; end if;
 update public.stores set catalog_release_enabled = true where code = 'om';

 -- What the owner types about ads clears the saved analytics of that store only.
 perform public.owner_analytics_save('d7:om', '{"a":1}'); perform public.owner_analytics_save('d7:sa', '{"a":2}'); perform public.owner_analytics_save('d7:sa,ae,om,eg,iq', '{"a":3}');
 if public.owner_analytics_read('d7:om', 60)->'body' <> '{"a":1}' then raise exception 'saved analytics'; end if;
 id1 := public.owner_ad_spend_add('om', '{"channel":"snapchat","campaign":" winter ","ad":"","day_from":"2026-12-20","day_to":"2026-12-21","amount_usd":"20"}');
 if public.owner_analytics_read('d7:om', 60) is not null or public.owner_analytics_read('d7:sa,ae,om,eg,iq', 60) is not null or public.owner_analytics_read('d7:sa', 60) is null then raise exception 'saved analytics not cleared rightly'; end if;
 perform public.owner_ad_target_set('om', 6);
 j := public.owner_ad_costs('om', '2026-12-21', '2026-12-27');
 if (j->>'target_usd')::numeric <> 6 or jsonb_array_length(j->'spend') <> 1 or j->'spend'->0->>'campaign' <> 'winter' or j->'spend'->0->>'ad' is not null then raise exception 'ad costs: %', j; end if;
 if jsonb_array_length(public.owner_ad_costs('om', '2026-12-22', '2026-12-27')->'spend') <> 0 or not public.owner_ad_spend_remove('om', id1) or public.owner_ad_spend_remove('om', id1) then raise exception 'ad costs, other days'; end if;

 -- The alert: off means nothing is written and nothing is sent.
 delete from vault.secrets where name in ('yawmiyati_owner_url', 'yawmiyati_cron_secret');
 insert into vault.secrets(name, secret) values ('yawmiyati_owner_url', 'https://x.example/functions/v1/yawmiyati-owner'), ('yawmiyati_cron_secret', repeat('s', 32));
 select count(*) into n from net.sent;
 insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons) values ('om', 'OM-5', h, '{duplicate_order}');
 if exists (select 1 from public.owner_order_alerts) or (select count(*) from net.sent) <> n or (public.owner_alert_status()->>'enabled')::boolean then raise exception 'alert is not off by default'; end if;
 begin perform public.owner_alert_set(null, true); raise exception 'on without an address'; exception when check_violation then null; end;
 perform public.owner_alert_set('owner@example.com', true);
 insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons) values ('om', 'OM-6', h, '{duplicate_order}');
 update public.store_orders set status = 'failed' where order_number = 'OM-1';
 if (select string_agg(order_number || ':' || kind, ',' order by id) from public.owner_order_alerts) <> 'OM-6:held,OM-1:failed' or (select count(*) from net.sent) <> n + 2
   or exists (select 1 from net.sent where id > n and body::text ~ 'aaaa|phone') then raise exception 'alerts: %', (select jsonb_agg(to_jsonb(a)) from public.owner_order_alerts a); end if;
 j := public.owner_alert_take();
 if j->>'email' <> 'owner@example.com' or jsonb_array_length(j->'alerts') <> 2 then raise exception 'take: %', j; end if;
 perform public.owner_alert_done(array[(j->'alerts'->0->>'id')::bigint], null); perform public.owner_alert_done(array[(j->'alerts'->1->>'id')::bigint], 'http_500');
 if jsonb_array_length(public.owner_alert_take()->'alerts') <> 1 then raise exception 'a failed alert is tried again, a sent one is not'; end if;
 -- An order stuck for 15 minutes counts as "did not reach Taager".
 update public.owner_alert_settings set updated_at = now() - interval '1 day' where true;
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, created_at) values ('om', 'OM-7', gen_random_uuid(), 'received', 'allow', 1, 1, 2, '[]', h, h, now() - interval '20 minutes');
 perform public.owner_alert_kick();
 if not exists (select 1 from public.owner_order_alerts where order_number = 'OM-7' and kind = 'failed') then raise exception 'a stuck order is not reported'; end if;
 perform public.owner_alert_set(null, false);
 if public.owner_alert_kick() <> 0 or jsonb_array_length(public.owner_alert_take()->'alerts') <> 0 then raise exception 'off again'; end if;

 -- A stranger and a visitor reach nothing.
 perform set_config('request.jwt.claim.sub', other::text, true);
 foreach f in array array['owner_product_facts(''om'')', 'owner_order_facts(''om'', now() - interval ''1 day'', now())', 'owner_missing_products(''om'')', 'brain_set_checkout(''om'', true)', 'brain_set_checkout(''om'', false)',
   'owner_ad_costs(''om'', current_date, current_date)', 'owner_ad_spend_add(''om'', ''{}'')', 'owner_ad_spend_remove(''om'', gen_random_uuid())', 'owner_ad_target_set(''om'', 1)', 'owner_analytics_read(''d7:om'', 60)',
   'owner_analytics_save(''d7:om'', ''{}'')', 'owner_alert_status()', 'owner_alert_set(''x@example.com'', true)'] loop
   begin execute 'select public.' || f; raise exception 'a stranger could call %', f; exception when insufficient_privilege then null; end;
 end loop;
 -- An owner of one store only: no answer that covers another store, and no alert settings.
 insert into auth.users(id, email) values (other, 'one@example.com'); insert into public.dashboard_members(user_id, store_code) values (other, 'om');
 perform public.owner_missing_products('om');
 begin perform public.owner_analytics_read('d7:om,sa', 60); raise exception 'read another store'; exception when insufficient_privilege then null; end;
 begin perform public.owner_alert_set('x@example.com', true); raise exception 'one store set the alert'; exception when insufficient_privilege then null; end;
 if exists (select 1 from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace where ns.nspname = 'public' and (p.proname like 'owner\_%' or p.proname = 'brain_set_checkout') and has_function_privilege('anon', p.oid, 'execute')) then raise exception 'a visitor can call an owner function'; end if;
 if has_function_privilege('authenticated', 'public.owner_alert_take()', 'execute') or has_function_privilege('authenticated', 'public.owner_alert_kick()', 'execute') then raise exception 'the alert internals are open'; end if;
 if has_table_privilege('authenticated', 'public.owner_ad_spend', 'select') or has_table_privilege('anon', 'public.owner_alert_settings', 'select') then raise exception 'a table is open'; end if;
end $$;
rollback;
