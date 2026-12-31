-- Rollback-only test for supabase/migrations/20270111130000_held_no_stock.sql (docs/handoff/ORDER-NEVER-LOST.md, section 7).
-- Proves: a doubtful order is taken in and keeps no piece from others, also when it is pressed again; sent on, its pieces are checked and reserved then;
-- too few left: it keeps waiting, the owner sees the figures in /admin and in Telegram and only a second yes sends it; the owner's rule never sends one
-- that does not fit; one phone can keep only so many pieces, another customer on the same connection is not touched; and who may call what.
begin;
-- This test is about something else than the launch gate (docs/launch-gate-test.sql). Undone at the end, like everything here.
alter table public.stores disable trigger zz_launch_gate_guard;
-- Stock control may be on in the database this runs on; the test sets its own start.
update public.stock_rules set enabled = false, customer_note = false where true;
-- The owner may have set a daily cap; this test takes in more orders than one day may.
update public.store_day_caps set per_day = null where true;
do $$
declare u uuid; r uuid; q uuid; n integer; k integer; j jsonb; a jsonb; m text; e uuid := gen_random_uuid(); o text; o2 text; l uuid; tok text; lim integer; got integer := 0;
 img text := 'https://media.taager.com/99000001-2222-3333-4444-555555555555.jpg'; fin jsonb := '{"price":130,"originalPrice":100,"profit":30}';
begin
 foreach m in array array['public.stock_short_now(text,jsonb)', 'public.order_stock_take(text,text,boolean)'] loop
  if has_function_privilege('anon', m, 'execute') or has_function_privilege('authenticated', m, 'execute') or has_function_privilege('service_role', m, 'execute') then raise exception '% is open', m; end if;
 end loop;
 if has_function_privilege('anon', 'public.brain_order_queue_decide(text,uuid,text,boolean)', 'execute') then raise exception 'a visitor decides'; end if;
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
 update public.taager_sync_batches set is_full = false where market = 'sa';
 update public.brain_listings set paused = '{"by":"test"}' where store_code = 'sa' and paused is null;
 insert into public.brain_runs(store_code, stage, status) values ('sa', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at)
 select 'sa', 'STK' || g, 970000 + g, 0, 'product', 'منتج ' || g, jsonb_build_object('sku', 'STK' || g, 'name', 'منتج ' || g, 'financials', fin, 'stockAvailability', jsonb_build_object('stockBucket', 'more_than_50')),
        jsonb_build_object('active', true, 'variant', jsonb_build_object('images', jsonb_build_array(img), 'merchantInfo', jsonb_build_object('orderable', true, 'remainingQuantity', 60), 'availability', 'available')), fin, now() from generate_series(1, 2) g;
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, score, decision, content, owner_decision)
 select r, 'sa', 970000 + g, 0, 'منتج ' || g, 'single', 'home', 'selected', 9, '{"state":"priced","price_minor":24900}',
        jsonb_build_object('title', 'منتج ' || g, 'description', 'وصف.', 'image_alt', '["صورة"]'::jsonb, 'category', 'home', 'seo', jsonb_build_object('slug', 'stk-' || g), 'issues', '[]'::jsonb), 'approved' from generate_series(1, 2) g;
 perform public.brain_publish_approved('sa', r);
 update public.brain_listings set extras = extras || jsonb_build_object('main_picture_ok', media->0->>'id') where store_code = 'sa' and sku like 'STK%';
 update public.taager_offer_trust set state = 'confirmed' where store_code = 'sa';
 select b.listing_id, c.slug into l, m from public.brain_listings b join public.country_listings c on (c.store_code, c.id) = (b.store_code, b.listing_id) where b.store_code = 'sa' and b.sku = 'STK1';
 create function pg_temp.ask(p_n integer, p_event uuid, p_k integer, p_name text default null) returns jsonb language sql as $f$
  select public.order_begin('sa', p_event, encode(sha256(('phone' || p_k)::bytea), 'hex'), null, encode(sha256(('basket' || p_n || p_event)::bytea), 'hex'), p_name,
   jsonb_build_object('subtotal_minor', 24900 * p_n, 'delivery_minor', 0, 'total_minor', 24900 * p_n, 'saving_minor', 0, 'items', jsonb_build_array(jsonb_build_object('sku', 'STK1', 'slug', 'stk-1', 'quantity', p_n, 'total_minor', 24900 * p_n))),
   '{}', jsonb_build_object('connection', repeat('c', 64), 'phone', 'ok', 'robot', 'ok')) $f$;
 create function pg_temp.left_now() returns integer language sql as $f$ select pieces_left from public.stock_left('sa', array['STK1']) $f$;
 create function pg_temp.count_is(p_n integer) returns void language plpgsql as $f$ begin update public.stock_counts set pieces = p_n, likely = p_n, others_per_day = 0.0001 where store_code = 'sa' and sku = 'STK1'; perform public.stock_steps_refresh('sa', array['STK1']); end $f$;
 create function pg_temp.kept(p_order text) returns integer language sql as $f$ select coalesce(sum(pieces), 0)::integer from public.stock_holds where store_code = 'sa' and order_number = p_order and released_at is null $f$;
 perform public.owner_stock_set('sa', 'enabled', 'true'); update public.stores set checkout_enabled = true, catalog_release_enabled = true where code = 'sa';
 delete from public.order_attempts where true; update public.order_safety_rules set value = high where true; update public.order_safety_rules set value = 1000 , high = 1000 where key in ('phone_hour', 'connection_flood', 'connection_hour', 'browser_hour');

 -- 1. Five pieces for us. A joke name asks for two: taken in, waits, and all five stay for the others.
 perform pg_temp.count_is(5); n := pg_temp.left_now();
 a := pg_temp.ask(2, e, 1, 'joke'); o := a->>'order_number';
 if a->>'action' <> 'hold' or o is null or pg_temp.kept(o) <> 0 or pg_temp.left_now() <> n then raise exception 'a waiting order took pieces: % kept %', a, pg_temp.kept(o); end if;
 a := pg_temp.ask(2, e, 1, 'joke'); if a->>'order_number' <> o or pg_temp.kept(o) <> 0 then raise exception 'pressed again: %', a; end if;
 -- More than there is: said at once, waiting or not.
 a := pg_temp.ask(6, gen_random_uuid(), 9, 'joke'); if a->'short'->>'slug' <> 'stk-1' or a ? 'order_number' then raise exception 'a waiting order for more than there is: %', a; end if;
 -- 2. The others buy all but one. Her own second press still finds her order.
 for i in 1 .. n - 1 loop a := pg_temp.ask(1, gen_random_uuid(), 100 + i); if a->>'action' <> 'allow' then raise exception 'an honest order: %', a; end if; end loop;
 if pg_temp.left_now() <> 1 then raise exception 'left %', pg_temp.left_now(); end if;
 if public.order_attempt_open('sa', e, encode(sha256('phone1'::bytea), 'hex')) is null or (pg_temp.ask(2, e, 1, 'joke'))->>'order_number' <> o then raise exception 'her waiting order is lost'; end if;

 -- 3. Sent on in /admin: too few are left, nothing is decided.
 select id into q from public.order_quality_queue where order_ref = o; j := public.brain_order_queue_decide('sa', q, 'released');
 if j->>'status' <> 'waiting' or (j->'short'->>'can')::integer <> 1 or (j->'short'->>'asked')::integer <> 2 or coalesce(j->'short'->>'title', '') = '' then raise exception 'too few: %', j; end if;
 if (select status from public.order_quality_queue where id = q) <> 'waiting' or pg_temp.kept(o) <> 0 or exists (select 1 from public.owner_order_moves where queue_id = q) then raise exception 'decided without the owner'; end if;
 -- The same in Telegram: the usual question, then the figures, then the second yes.
 update public.owner_channel set tg_user = 7, tg_chat = 7, linked_at = now(), linked_by = u where true;
 insert into public.owner_actions(type, store_code, subject, payload, token, expires_at) values ('order_held', 'sa', o, jsonb_build_object('queue', q), 'abcdefabcdefabcdefabcdef', now() + interval '1 day') returning token into tok;
 j := public.owner_channel_press(7, tok, 'released', false); if j->>'state' <> 'ask' or j->>'ask' like '%pieces are left%' then raise exception 'first tap: %', j; end if;
 j := public.owner_channel_press(7, tok, 'released', true); if j->>'state' <> 'ask' or j->>'ask' not like 'Only 1 of 2 pieces are left%' or pg_temp.kept(o) <> 0 then raise exception 'second tap: %', j; end if;
 -- The old button once more is the same tap twice: nothing changes. A made-up "anyway" without its question's yes changes nothing either.
 for i in 1 .. 3 loop j := public.owner_channel_press(7, tok, 'released', true); if j->>'state' <> 'repeat' or pg_temp.kept(o) <> 0 or (select status from public.order_quality_queue where id = q) <> 'waiting' then raise exception 'the old button again: %', j; end if; end loop;
 -- Later it asks again with the figures of that moment; after "go back" the way starts anew, and an old "anyway" no longer counts.
 j := public.owner_channel_press(7, tok, 'released', true, now() + interval '11 seconds'); if j->>'state' <> 'ask' or j->>'choice' <> 'released_anyway' or j->>'ask' not like 'Only 1 of 2 pieces are left%' or pg_temp.kept(o) <> 0 then raise exception 'the old button later: %', j; end if;
 j := public.owner_channel_press(7, tok, '', false); if j->>'state' <> 'open' then raise exception 'back: %', j; end if;
 j := public.owner_channel_press(7, tok, 'released_anyway', true); if j->>'state' <> 'open' or pg_temp.kept(o) <> 0 then raise exception 'anyway without its question: %', j; end if;
 j := public.owner_channel_press(7, tok, 'released', true); if j->>'state' <> 'ask' or j->>'choice' <> 'released_anyway' then raise exception 'asked anew: %', j; end if;
 j := public.owner_channel_press(7, tok, 'released_anyway', true); if j->>'state' <> 'done' or (select status from public.order_quality_queue where id = q) <> 'released' or pg_temp.kept(o) <> 2 then raise exception 'sent anyway: %', j; end if;
 if pg_temp.left_now() <> 0 then raise exception 'more is sold than there is: % left', pg_temp.left_now(); end if;

 -- 4. The owner's rule: an unusual order waits while it does not fit, and goes with its pieces once it does.
 perform pg_temp.count_is(60); a := pg_temp.ask(3, gen_random_uuid(), 2, 'joke'); o2 := a->>'order_number'; if o2 is null then raise exception 'not taken in: %', a; end if;
 update public.order_quality_queue set reasons = '{very_large_order}', created_at = now() - interval '2 days' where order_ref = o2; update public.store_orders set status = 'sent', connector_order_id = 77 where order_number = o2;
 update public.order_safety set decide_unanswered = true where true; perform pg_temp.count_is(1);
 perform public.order_unanswered(now()); if (select status from public.order_quality_queue where order_ref = o2) <> 'waiting' then raise exception 'the rule sent an order that does not fit'; end if;
 perform pg_temp.count_is(60);
 perform public.order_unanswered(now()); if (select status from public.order_quality_queue where order_ref = o2) <> 'released' or pg_temp.kept(o2) <> 3 then raise exception 'the rule did not send it with its pieces: kept %', pg_temp.kept(o2); end if;

 -- 5. One phone keeps only so many pieces; other people on the same connection buy on.
 perform pg_temp.count_is(900); select value into lim from public.order_safety_rules where key = 'phone_pieces';
 for i in 1 .. 12 loop a := pg_temp.ask(6, gen_random_uuid(), 3); if a->>'action' = 'allow' then got := got + 6; elsif not a->'reasons' ? 'too_many_pieces_phone' then raise exception 'another reason: %', a; end if; end loop;
 select coalesce(sum(h.pieces), 0) into k from public.stock_holds h join public.store_orders x on (x.store_code, x.order_number) = (h.store_code, h.order_number) where x.phone_hash = encode(sha256('phone3'::bytea), 'hex') and h.released_at is null;
 if k <> got or k >= lim or k < lim - 6 or got = 72 then raise exception 'one phone keeps % pieces', k; end if;
 for i in 1 .. 60 loop a := pg_temp.ask(1, gen_random_uuid(), 1000 + i); if a->>'action' <> 'allow' then raise exception 'a neighbour was held: %', a; end if; end loop;

 -- 6. Stock control switched off and on again counts what is on its way, not what waits.
 a := pg_temp.ask(4, gen_random_uuid(), 4, 'joke'); update public.stores set checkout_enabled = false where code = 'sa';
 perform public.owner_stock_set('sa', 'enabled', 'false'); delete from public.stock_holds where store_code = 'sa'; perform public.owner_stock_set('sa', 'enabled', 'true');
 if pg_temp.kept(a->>'order_number') <> 0 or pg_temp.kept(o) <> 2 then raise exception 'counted again: waiting %, sent on %', pg_temp.kept(a->>'order_number'), pg_temp.kept(o); end if;
 raise notice 'held-no-stock-test: every check passed';
end $$;
rollback;
