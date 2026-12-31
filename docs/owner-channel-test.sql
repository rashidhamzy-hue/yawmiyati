-- Rollback-only test for 20261231110000_owner_channel.sql: the owner's Telegram channel and the customer's message form.
-- Made-up orders, messages and accounts only. `noon` is tomorrow 12:00 in Beirut, so the quiet hours never depend on the clock.
begin;
update public.catalogue_pause set since = null where one; -- as without the owner's pause (20270124090000)
-- This test is about something else than the launch gate (docs/launch-gate-test.sql). Undone at the end, like everything here.
alter table public.stores disable trigger zz_launch_gate_guard;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; other uuid := gen_random_uuid(); noon timestamptz := ((now() at time zone 'Asia/Beirut')::date + 1 + time '12:00') at time zone 'Asia/Beirut'; t timestamptz; h text := repeat('a', 64); j jsonb; x jsonb; n integer; q uuid; q2 uuid; tok text; a uuid; b uuid; m uuid := gen_random_uuid(); s text; id bigint; f text; l uuid;
 img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg'; r uuid; fin jsonb := '{"price":14,"originalPrice":7,"profit":7}';
begin
 select user_id into u from public.dashboard_members where store_code = 'om' limit 1;
 insert into public.dashboard_members(user_id, store_code) select u, st.code from public.stores st on conflict do nothing;
 delete from vault.secrets where name in ('yawmiyati_daily_url', 'yawmiyati_cron_secret');
 insert into vault.secrets(name, secret) values ('yawmiyati_daily_url', 'https://x.example/functions/v1/yawmiyati-daily'), ('yawmiyati_cron_secret', repeat('s', 32));
 update public.stores set catalog_release_enabled = true where true;

 -- Off by default: the scheduler sends nothing, the form is hidden, nothing can be switched on before an account is linked.
 if public.public_customer_form() or exists (select 1 from public.owner_channel where tg_user is not null or form_enabled or questions_enabled or email_enabled) then raise exception 'something starts on'; end if;
 select count(*) into n from net.sent;
 perform public.owner_channel_tick(noon);
 if (select count(*) from net.sent) <> n or exists (select 1 from public.owner_channel_outbox) then raise exception 'sent while nothing is linked'; end if;
 perform set_config('request.jwt.claim.sub', u::text, true);
 begin perform public.owner_channel_switch('form', true); raise exception 'form on without a reader'; exception when invalid_parameter_value then if sqlerrm <> 'connect_first' then raise; end if; end;
 if public.customer_message_save('om', m, 'مرحبا', '96890000000', 'phone', null, 'other', h, h) <> 'off' then raise exception 'saved while off'; end if;

 -- Linking: only the right code, only in time, only once, only one account.
 perform public.owner_channel_code(repeat('1', 64), 'YawmiyatiBot');
 if public.owner_channel_link(repeat('2', 64), 7, 7, 'Wrong') or public.owner_channel_link(repeat('1', 64), 7, 7, 'Late', now() + interval '11 minutes') then raise exception 'a wrong or old code linked'; end if;
 if public.owner_channel_hello(8, 8, 1) <> 'code' or not public.owner_channel_link(repeat('1', 64), 7, 7, 'Owner') or public.owner_channel_link(repeat('1', 64), 8, 8, 'Second') then raise exception 'linking'; end if;
 begin perform public.owner_channel_code(repeat('3', 64), 'x'); raise exception 'a second code while linked'; exception when invalid_parameter_value then null; end;
 if public.owner_channel_hello(8, 8, 5) <> 'stranger' or public.owner_channel_hello(7, 9, 5) <> 'stranger' or public.owner_channel_hello(7, 7, 5) <> 'owner' or public.owner_channel_hello(7, 7, 5) <> 'seen' then raise exception 'who is speaking'; end if;
 if public.owner_channel_press(8, 'x', 'y', true) ->> 'state' <> 'stranger' or public.owner_channel_read(8, 'orders') is not null or public.owner_channel_open(8, 'held') is not null then raise exception 'a stranger got an answer'; end if;

 -- 200 orders in an hour: 19 messages, then one for the rest when the hour is over.
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, connector_order_id, created_at)
 select 'sa', 'SA-' || (1000000 + g), gen_random_uuid(), 'sent', 'allow', 10000, 2800, 12800, '[{"sku":"X","slug":"x","quantity":2,"total_minor":10000}]', h, h, 5000 + g, noon + g * interval '1 second' from generate_series(1, 200) g;
 for n in 0..59 loop perform public.owner_channel_collect(noon + n * interval '1 minute'); end loop;
 if (select count(*) from public.owner_channel_outbox where kind = 'order_new') <> 19 or exists (select 1 from public.owner_channel_outbox where kind = 'orders_new') then raise exception 'first hour: %', (select jsonb_object_agg(kind, c) from (select kind, count(*) c from public.owner_channel_outbox group by 1) z); end if;
 perform public.owner_channel_collect(noon + interval '61 minutes'); perform public.owner_channel_collect(noon + interval '62 minutes');
 if (select count(*) from public.owner_channel_outbox where kind = 'orders_new') <> 1 or (select (payload->>'orders')::int from public.owner_channel_outbox where kind = 'orders_new') <> 181 then raise exception 'the rest is one message of 181'; end if;
 if exists (select 1 from public.owner_channel_outbox where payload::text ~ 'aaaa|phone|hash') then raise exception 'personal data in an alert'; end if;

 -- Sending: two senders at once never take the same message; a failed one waits and comes back; a delivered one does not.
 j := public.owner_channel_take(10, noon + interval '62 minutes'); x := public.owner_channel_take(25, noon + interval '62 minutes');
 if jsonb_array_length(j) <> 10 or exists (select 1 from jsonb_array_elements(j) c join jsonb_array_elements(x) d on c.value->>'id' = d.value->>'id') then raise exception 'taken twice'; end if;
 id := (j->0->>'id')::bigint; perform public.owner_channel_sent(id, null, null, 'http_500', null, noon + interval '62 minutes');
 if exists (select 1 from jsonb_array_elements(public.owner_channel_take(25, noon + interval '62 minutes 30 seconds')) c where (c.value->>'id')::bigint = id) then raise exception 'retried at once'; end if;
 if not exists (select 1 from jsonb_array_elements(public.owner_channel_take(25, noon + interval '64 minutes')) c where (c.value->>'id')::bigint = id) then raise exception 'a failed message was lost'; end if;
 update public.owner_channel_outbox o set tries = 500, lease_until = null where o.id = (j->0->>'id')::bigint; perform public.owner_channel_sent(id, null, null, 'network', null, noon + interval '64 minutes');
 if (select o.send_after from public.owner_channel_outbox o where o.id = (j->0->>'id')::bigint) <> noon + interval '124 minutes' then raise exception 'after 500 tries it is still tried every hour'; end if;
 perform public.owner_channel_sent((j->1->>'id')::bigint, 7, 100, null, null, noon + interval '62 minutes');
 if exists (select 1 from jsonb_array_elements(public.owner_channel_take(25, noon + interval '3 hours')) c where c.value->>'id' = j->1->>'id') then raise exception 'sent twice'; end if;
 delete from public.owner_channel_outbox where true;

 -- A held order: asks first, works once, tells the order site, writes who and when.
 update public.stock_rules set enabled = true where store_code in ('om'); update public.stores set checkout_enabled = true where code = 'om'; t := noon + interval '2 hours';
 insert into public.woo_site_checks(store_code, checked_at, ok, site_skus, required, missing, hidden, back, refused, hooks) values ('om', now(), true, 1, 1, '{}', 0, 0, false, '{"ok":true,"active":1}') on conflict (store_code) do update set refused = false, hooks = excluded.hooks;
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, gate_reasons, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, connector_order_id, created_at)
 select 'om', 'OM-' || (2000000 + g), gen_random_uuid(), 'sent', 'hold', '{duplicate_order}', 10000, 2000, 12000, '[]', h, h, 9000 + g, t from generate_series(1, 3) g;
 insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, created_at) select 'om', 'OM-' || (2000000 + g), h, '{duplicate_order}', t from generate_series(1, 3) g;
 perform public.owner_channel_collect(t + interval '1 minute');
 if (select count(*) from public.owner_channel_outbox where kind = 'order_held') <> 3 then raise exception 'held orders'; end if;
 select w.token, (w.payload->>'queue')::uuid into tok, q from public.owner_actions w where w.subject = 'OM-2000001';
 j := public.owner_channel_press(7, tok, 'released', false, t);
 if j->>'state' <> 'ask' or (select status from public.order_quality_queue z where z.id = q) <> 'waiting' then raise exception 'it did not ask first: %', j; end if;
 j := public.owner_channel_press(7, tok, 'released', true, t); x := public.owner_channel_press(7, tok, 'cancelled', true, t);
 if j->>'state' <> 'done' or x->>'state' <> 'already' or x->>'choice' <> 'released' or (select status from public.order_quality_queue z where z.id = q) <> 'released' then raise exception 'double tap: % %', j, x; end if;
 if (select count(*) from public.owner_channel_log where subject = 'OM-2000001') <> 1 or (select who from public.owner_channel_log where subject = 'OM-2000001') <> u then raise exception 'who did what'; end if;
 j := public.owner_order_moves_take(t + interval '1 minute');
 if jsonb_array_length(j) <> 1 or j->0->>'wanted' <> 'processing' or (j->0->>'site_order')::int <> 9001 or jsonb_array_length(public.owner_order_moves_take(t + interval '1 minute')) <> 0 then raise exception 'the order site is told once: %', j; end if;
 for n in 1..5 loop perform public.owner_order_move_done(q, 'connector_500', false, t + n * interval '1 hour'); perform public.owner_order_moves_take(t + n * interval '1 hour' + interval '59 minutes'); end loop;
 if (select count(*) from public.owner_channel_outbox where kind = 'move_failed') <> 1 then raise exception 'the owner hears once that it does not work'; end if;
 perform public.owner_order_move_done(q, null, false, t + interval '7 hours');
 if (select done_at from public.owner_order_moves where queue_id = q) is null or jsonb_array_length(public.owner_order_moves_take(t + interval '9 hours')) <> 0 then raise exception 'the move is done'; end if;
 -- Decided in the admin page: the order site is told too, and the Telegram button says so. An old button does nothing.
 select w.token, (w.payload->>'queue')::uuid into tok, q2 from public.owner_actions w where w.subject = 'OM-2000002';
 perform public.brain_order_queue_decide('om', q2, 'cancelled');
 if public.owner_channel_press(7, tok, 'released', true, t)->>'state' <> 'already' or (select wanted from public.owner_order_moves where queue_id = q2) <> 'cancelled' or (select via from public.owner_channel_log where subject = 'OM-2000002') <> 'admin' then raise exception 'decided in the admin page'; end if;
 select w.token into tok from public.owner_actions w where w.subject = 'OM-2000003';
 if public.owner_channel_press(7, tok, 'released', true, t + interval '4 days')->>'state' <> 'expired' or public.owner_channel_press(7, 'nothing', 'released', true, t)->>'state' <> 'unknown' then raise exception 'an old button worked'; end if;
 if (select status from public.order_quality_queue where order_ref = 'OM-2000003') <> 'waiting' then raise exception 'an old button changed the order'; end if;
 -- An owner who is no longer an owner of that store can press nothing.
 delete from public.dashboard_members d where d.store_code = 'om' and d.user_id = u;
 if public.owner_channel_press(7, tok, 'released', true, t)->>'state' <> 'stranger' or public.owner_channel_read(7, 'orders') is not null then raise exception 'rights that were taken away still work'; end if;
 insert into public.dashboard_members(user_id, store_code) values (u, 'om');

 -- An order that does not reach Taager wakes him; a new order at night waits for 8:00.
 t := ((noon at time zone 'Asia/Beirut')::date + 1 + time '02:30') at time zone 'Asia/Beirut';
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, created_at) values
  ('om', 'OM-3000001', gen_random_uuid(), 'failed', 'allow', 1, 1, 2, '[]', h, h, t), ('om', 'OM-3000002', gen_random_uuid(), 'received', 'allow', 1, 1, 2, '[]', h, h, t - interval '20 minutes'), ('om', 'OM-3000003', gen_random_uuid(), 'sent', 'allow', 1, 1, 2, '[]', h, h, t);
 perform public.owner_channel_collect(t);
 if (select count(*) from public.owner_channel_outbox where kind = 'order_failed' and send_after = t) <> 2 or exists (select 1 from public.owner_channel_outbox where kind in ('order_new', 'orders_new')) then raise exception 'night'; end if;
 perform public.owner_channel_collect(t + interval '5 hours 31 minutes');
 if (select (payload->>'orders')::int from public.owner_channel_outbox where kind = 'orders_new') <> 1 then raise exception 'the morning group'; end if;
 if exists (select 1 from public.owner_channel_outbox where kind = 'summary') then raise exception 'a summary before 9:00'; end if;
 perform public.owner_channel_collect(t + interval '6 hours 31 minutes'); perform public.owner_channel_collect(t + interval '6 hours 32 minutes');
 if (select count(*) from public.owner_channel_outbox where kind = 'summary') <> 1 then raise exception 'one summary at 9:00'; end if;
 if public.owner_channel_send_at(((noon at time zone 'Asia/Beirut')::date + time '23:00') at time zone 'Asia/Beirut', false) <> ((noon at time zone 'Asia/Beirut')::date + 1 + time '08:00') at time zone 'Asia/Beirut' then raise exception 'quiet hours'; end if;

 -- Problems: told once, together, and not again while they last or when they come straight back.
 delete from public.owner_channel_outbox where true; delete from public.owner_channel_problems where true; t := noon + interval '30 hours';
 update public.woo_site_checks set hooks = '{"ok":false}' where store_code = 'om';
 perform public.owner_channel_checks(t); perform public.owner_channel_checks(t + interval '10 minutes');
 if (select count(*) from public.owner_channel_outbox where kind = 'ordering_down' and urgent) <> 1 then raise exception 'ordering down'; end if;
 update public.woo_site_checks set hooks = '{"ok":true}' where store_code = 'om'; perform public.owner_channel_checks(t + interval '20 minutes');
 update public.woo_site_checks set hooks = '{"ok":false}' where store_code = 'om'; perform public.owner_channel_checks(t + interval '30 minutes');
 if (select count(*) from public.owner_channel_outbox where kind = 'ordering_down') <> 1 or (select count(*) from public.owner_channel_outbox where kind = 'fixed') <> 1 then raise exception 'the same problem told twice'; end if;
 -- Two failed openings in a row, not one.
 perform public.owner_channel_site(null, false, t); perform public.owner_channel_site(null, false, t); if (select count(*) <> 1 from public.owner_channel_outbox where kind = 'store_down' and payload->'stores' = '[]') then raise exception 'the whole site down is one message'; end if;
 perform public.owner_channel_site(null, true, t); delete from public.owner_channel_outbox where dedupe like 'site_down%' or dedupe like 'fixed:site_down%';
 perform public.owner_channel_site('sa', false, t); if exists (select 1 from public.owner_channel_outbox where dedupe like 'site_down%') then raise exception 'one failed opening is enough'; end if;
 perform public.owner_channel_site('sa', true, t); perform public.owner_channel_site('sa', false, t); perform public.owner_channel_site('sa', false, t); perform public.owner_channel_site('sa', false, t);
 if (select count(*) from public.owner_channel_outbox where dedupe like 'site_down%' and urgent) <> 1 then raise exception 'site down'; end if;
 -- The night: did not run, then ran with a failed step.
 t := ((noon at time zone 'UTC')::date + 3 + time '05:10') at time zone 'UTC';
 insert into public.brain_health(checked_at, trigger, store_code, ok, results, cost_microusd) values (t - interval '26 hours', 'schedule', 'ae', true, '[]', 0), (t - interval '26 hours', 'schedule', 'eg', true, '[]', 0), (t - interval '1 hour', 'schedule', 'eg', false, '[{"name":"nightly offers","ok":false},{"name":"nightly orders","ok":true}]', 0);
 perform public.owner_channel_checks(t);
 select payload->'stores' into j from public.owner_channel_outbox where kind = 'nightly';
 if j is distinct from '[{"store":"ae","steps":["missing"]},{"store":"eg","steps":["offers"]}]'::jsonb then raise exception 'night: %', j; end if;

 -- Products: a late sync a day before they hide, and a sudden loss with its reason.
 insert into public.brain_runs(store_code, stage, status) values ('om', 'review', 'awaiting_review') returning brain_runs.id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at)
 select 'om', 'OCT' || g, 970000 + g, 10 + g, 'product', 'منتج ' || g, jsonb_build_object('financials', fin, 'stockAvailability', jsonb_build_object('stockBucket', 'more_than_50')),
        jsonb_build_object('active', true, 'variant', jsonb_build_object('images', jsonb_build_array(img), 'merchantInfo', jsonb_build_object('orderable', true), 'availability', 'available')), fin, now() from generate_series(1, 10) g;
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, score, decision, content)
 select r, 'om', 970000 + g, 10 + g, 'منتج ' || g, 'single', 'home', 'selected', 9, '{"state":"priced","price_minor":15900}'::jsonb, format('{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"home","seo":{"slug":"%s"},"issues":[]}', 'منتج ' || g, 'owner-channel-' || g)::jsonb from generate_series(1, 10) g;
 perform public.brain_approve_publish('om', r, null); delete from public.owner_channel_shown where true; delete from public.owner_channel_outbox where true;
 for n in 1..5 loop perform public.owner_channel_checks(now()); end loop;
 if (select cardinality(listings) from public.owner_channel_shown where store_code = 'om') < 10 or exists (select 1 from public.owner_channel_outbox where (kind = 'products_lost' or dedupe like 'sync:%')) then raise exception 'a first look is not a loss'; end if;
 q := gen_random_uuid(); update public.taager_catalog set listing = jsonb_set(listing, '{stockAvailability}', '{"stockBucket":"out_of_stock"}'), detail = jsonb_set(detail, '{variant,availability}', '"out_of_stock"') where market = 'om' and sku in ('OCT1', 'OCT2');
 insert into public.taager_sync_batches(id, market, country, source, listing_count, detail_count, errors, is_full, rows_received, completed_at) values (q, 'om', 'OMN', 'test', 10, 10, '[]', true, 10, now() + interval '1 minute');
 update public.taager_catalog set seen_in_full_batch = q where market = 'om' and sku like 'OCT%';
 for n in 1..8 loop perform public.owner_channel_checks(now() + n * interval '10 minutes'); end loop; -- one store a round
 select payload into j from public.owner_channel_outbox where kind = 'products_lost';
 if (select count(*) from public.owner_channel_outbox where kind = 'products_lost') <> 1 or (j->>'lost')::int <> 2 or j->'why' <> '{"out_of_stock":2}' or not (j->>'after_sync')::boolean then raise exception 'loss: %', j; end if;
 perform public.owner_channel_checks(now() + interval '40 hours'); if exists (select 1 from public.owner_channel_outbox where dedupe like 'sync:%') then raise exception 'late too early'; end if;
 perform public.owner_channel_checks(now() + interval '50 hours'); perform public.owner_channel_checks(now() + interval '51 hours');
 -- Late (48 hours): one message, once. What each step says and hides: docs/late-sync-test.sql.
 if (select count(*) from public.owner_channel_outbox where dedupe like 'sync:late:%') <> 1 or not exists (select 1 from public.owner_channel_outbox where dedupe like 'sync:late:%' and payload::text like '%Oman: last sync 50 hours ago%') then raise exception 'sync late: %', (select jsonb_agg(payload) from public.owner_channel_outbox where dedupe like 'sync:%'); end if;

 -- One product, and hiding it: asks first.
 j := public.owner_channel_read(7, 'product', '{"id":970005}');
 if jsonb_array_length(j) <> 1 or j->0->>'store' <> 'om' or jsonb_array_length(j->0->'rows') <> 1 then raise exception 'product: %', j; end if;
 select listing_id into l from public.brain_listings where store_code = 'om' and taager_product_id = 970005; tok := public.owner_channel_open(7, 'hide', l)->>'token';
 if public.owner_channel_press(7, tok, 'hide', false)->>'state' <> 'ask' or public.owner_channel_press(7, tok, 'hide', true)->>'state' <> 'done' or (select paused->>'by' from public.brain_listings where listing_id = l) <> 'owner' or public.owner_channel_open(7, 'hide', l) is not null then raise exception 'hide'; end if;
 foreach f in array array['day', 'todo', 'stores', 'stock', 'orders'] loop if public.owner_channel_read(7, f) is null then raise exception 'read %', f; end if; end loop;
 j := public.owner_channel_read(null, 'day', jsonb_build_object('day', (noon at time zone 'Asia/Riyadh')::date));
 if (select (v->>'orders')::int from jsonb_array_elements(j->'stores') v where v->>'store' = 'sa') <> 200 then raise exception 'orders of a day: %', j; end if;
 if coalesce(current_setting('request.jwt.claim.sub', true), '') <> u::text then raise exception 'the caller was not put back'; end if;

 -- A new kind of approval is one row; asked twice it is sent once; the answer can be read.
 insert into public.owner_action_types(type, title, choices) values ('test_ad_budget', 'Ad budget', '[{"key":"yes","label":"Yes","ask":"Spend it?"},{"key":"no","label":"No"}]');
 a := public.owner_channel_ask('test_ad_budget', 'eg', 'Winter ad', array['Spent $20', 'Raise to $30 a day?'], '{"usd":30}', 'ad-1'); b := public.owner_channel_ask('test_ad_budget', 'eg', 'Winter ad', array['x'], '{}', 'ad-1');
 if a is null or a <> b or public.owner_channel_answer(a) is not null then raise exception 'ask'; end if;
 select token into tok from public.owner_actions w where w.id = a;
 if public.owner_channel_press(7, tok, 'yes', false)->>'state' <> 'ask' or public.owner_channel_press(7, tok, 'yes', true)->>'state' <> 'done' or public.owner_channel_answer(a) <> 'yes' then raise exception 'approval'; end if;

 -- The customer's form.
 perform public.owner_channel_switch('form', true); if not public.public_customer_form() then raise exception 'form on'; end if;
 for n in 1..4 loop if public.customer_message_save('om', case n when 1 then m else gen_random_uuid() end, 'رسالة ' || n, '96890000000', 'phone', 'OM-2000001', 'damaged', 'c' || n, h) <> 'saved' then raise exception 'message %', n; end if; end loop;
 if public.customer_message_save('om', m, 'رسالة 1', '96890000000', 'phone', null, 'damaged', 'c1', h) <> 'saved' or (select count(*) from public.customer_messages) <> 4 then raise exception 'the same message is kept once'; end if;
 -- The fifth of one person and the sixth from one connection are kept, quietly (20270118090000, docs/message-limits-test.sql); this test looks at the hard limit.
 update public.message_limits set most = usual where true;
 if public.customer_message_save('om', gen_random_uuid(), 'رسالة 5', '96890000000', 'phone', null, 'other', 'c9', h) <> 'limited' then raise exception 'limit by contact'; end if;
 for n in 1..6 loop s := public.customer_message_save('eg', gen_random_uuid(), 'نص ' || n, 'a' || n || '@example.com', 'email', null, 'other', 'one-caller', 'k' || n); end loop;
 if s <> 'limited' or (select count(*) from public.customer_messages where store_code = 'eg') <> 5 then raise exception 'limit by caller'; end if;
 delete from public.owner_channel_outbox where true; t := noon; perform public.owner_channel_collect(t);
 if (select count(*) from public.owner_channel_outbox where kind = 'customer_message') <> 9 or exists (select 1 from public.owner_channel_outbox where payload::text like '%رسالة%' or via = 'email') then raise exception 'messages to the owner'; end if;
 select v into x from jsonb_array_elements(public.owner_channel_take(25, t)) v where v->'message'->>'text' = 'رسالة 1'; tok := x->'buttons'->>'token';
 if x->'message'->>'contact' <> '96890000000' or tok is null then raise exception 'the message carries its contact: %', x; end if;
 perform public.owner_channel_sent((x->>'id')::bigint, 7, 555, null, null, t);
 if public.owner_channel_press(7, tok, 'later', false, t)->>'state' <> 'done' then raise exception 'later'; end if;
 if (select send_after from public.owner_channel_outbox where dedupe like 'remind:%') <> ((t at time zone 'Asia/Beirut')::date + 1 + time '09:00') at time zone 'Asia/Beirut' then raise exception 'tomorrow at nine'; end if;
 select w.token into tok from public.owner_channel_outbox o join public.owner_actions w on w.id = o.action_id where o.dedupe like 'remind:%';
 j := public.owner_channel_press(7, tok, 'done', false, t + interval '22 hours');
 if j->>'state' <> 'done' or (select done_at from public.customer_messages where customer_messages.id = m) is null then raise exception 'done'; end if;
 -- After 90 days nothing of it is left, here or in the chat.
 perform public.owner_channel_collect(now() + interval '91 days');
 if exists (select 1 from public.customer_messages) or exists (select 1 from public.owner_channel_outbox where message_id is not null) or (select payload->>'tg_message' from public.owner_channel_outbox where kind = 'erase') <> '555' or exists (select 1 from public.owner_actions where type = 'customer_message') then raise exception '90 days'; end if;

 -- Free questions: off, then on, never over $0.50 a day.
 if public.owner_question_take(7, 1000) <> 'off' then raise exception 'questions start off'; end if;
 perform public.owner_channel_switch('questions', true); update cron.job set active = true where jobname = 'yawmiyati-brain-smoke';
 if not exists (select 1 from cron.job where jobname = 'yawmiyati-brain-smoke') then perform cron.schedule('yawmiyati-brain-smoke', '0 5 * * *', 'select 1'); end if;
 if public.owner_question_take(7, 400000) <> 'ok' or public.owner_question_take(7, 100001) <> 'limit' or public.owner_question_take(8, 1) <> 'off' then raise exception 'the daily limit'; end if;
 perform public.owner_question_settle(400000, 1000); if public.owner_question_take(7, 499000) <> 'ok' or public.owner_question_take(7, 1) <> 'limit' then raise exception 'settling'; end if;
 update cron.job set active = false where jobname = 'yawmiyati-brain-smoke'; if public.owner_question_take(7, 1, now() + interval '2 days') <> 'paused' then raise exception 'the owner''s pause'; end if;

 -- The scheduler asks the function only when something is due.
 delete from public.owner_channel_outbox where true; update public.owner_order_moves set done_at = now() where true; select count(*) into n from net.sent; perform public.owner_channel_put(now() - interval '1 day', 'fixed', 'om', 'tick', '{}', true); perform public.owner_channel_tick(date_trunc('hour', now()) + interval '7 minutes');
 if (select count(*) from net.sent) <> n + 1 or (select url from net.sent order by net.sent.id desc limit 1) <> 'https://x.example/functions/v1/yawmiyati-telegram' then raise exception 'tick'; end if;

 -- Disconnecting takes the form down with it.
 perform public.owner_channel_disconnect();
 if public.public_customer_form() or public.owner_channel_hello(7, 7, 999) <> 'nobody' then raise exception 'disconnect'; end if;

 -- A stranger, a visitor and an owner of one store reach nothing.
 perform set_config('request.jwt.claim.sub', other::text, true); insert into auth.users(id, email) values (other, 'one@example.com'); insert into public.dashboard_members(user_id, store_code) values (other, 'om');
 foreach f in array array['owner_channel_status()', 'owner_channel_code(repeat(''1'', 64), ''x'')', 'owner_channel_switch(''form'', false)', 'owner_channel_disconnect()'] loop
   begin execute 'select public.' || f; raise exception 'one store could call %', f; exception when insufficient_privilege then null; end;
 end loop;
 select string_agg(p.proname, ', ') into s from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'owner\_channel%' or p.proname like 'owner\_action%' or p.proname like 'owner\_order\_move%' or p.proname like 'owner\_question%' or p.proname = 'customer_message_save')
   and (has_function_privilege('anon', p.oid, 'execute') or (has_function_privilege('authenticated', p.oid, 'execute') and p.proname not in ('owner_channel_status', 'owner_channel_code', 'owner_channel_switch', 'owner_channel_disconnect')));
 if s is not null then raise exception 'open to visitors: %', s; end if;
 foreach f in array array['owner_channel', 'owner_channel_outbox', 'owner_channel_orders', 'owner_channel_problems', 'owner_channel_shown', 'owner_action_types', 'owner_actions', 'owner_channel_log', 'owner_order_moves', 'customer_messages', 'owner_question_days'] loop
   if has_table_privilege('authenticated', 'public.' || f, 'select') or has_table_privilege('anon', 'public.' || f, 'select') or has_table_privilege('service_role', 'public.' || f, 'select') or not (select relrowsecurity from pg_class where oid = ('public.' || f)::regclass) then raise exception 'table % is open', f; end if;
 end loop;
end $$;
rollback;
