-- Rollback-only test for supabase/migrations/20270111110000_orders_not_sent.sql: one message after two hours and one a day before the end, nothing about a
-- person in either; no alarm and no case while an order is still sent again by itself; and only the signed-in owner reads the list and the boxes.
begin;
-- This test is about something else than the launch gate (docs/launch-gate-test.sql). Undone at the end, like everything here.
alter table public.stores disable trigger zz_launch_gate_guard;
do $$
declare r jsonb; v jsonb; no text[] := '{}'; box text := 'v1.0a1b2c3d.' || repeat('A', 16) || '.' || repeat('B', 60); t timestamptz := now(); u uuid; i int; n int; q jsonb := '{"subtotal_minor":14000,"delivery_minor":2800,"total_minor":16800,"saving_minor":0,"free_delivery":"","items":[{"sku":"X1","slug":"x","quantity":1,"total_minor":14000}]}';
begin
 if exists (select 1 from unnest(array['owner_orders_waiting()', 'owner_order_boxes()', 'owner_order_send_now(text,text,boolean)', 'order_copies_tell(timestamptz)']) f where has_function_privilege('anon', 'public.' || f, 'execute')) or has_function_privilege('authenticated', 'public.order_copies_tell(timestamptz)', 'execute') then raise exception 'open to visitors'; end if;
 perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);
 begin perform public.owner_orders_waiting(); raise exception 'a stranger reads the list'; exception when insufficient_privilege then null; end;
 begin perform public.owner_order_boxes(); raise exception 'a stranger reads the boxes'; exception when insufficient_privilege then null; end;
 begin perform public.owner_order_send_now('sa', 'SA-1000001', true); raise exception 'a stranger stops an order'; exception when insufficient_privilege then null; end;

 delete from public.order_copies where true; delete from public.owner_channel_outbox where true; update public.owner_channel set tg_user = 99, tg_chat = 99, tg_name = 'x', linked_by = (select user_id from public.dashboard_members limit 1), linked_at = now() - interval '30 days' where one;
 update public.taager_offer_trust set state = 'confirmed' where store_code = 'sa'; update public.stock_rules set enabled = true where store_code = 'sa'; insert into public.stock_counts(store_code, sku, pieces, likely, read_at) values ('sa', 'X1', 1000, 1000, now()); update public.stores set catalog_release_enabled = true, checkout_enabled = true where code = 'sa'; update public.order_copy_rule set enabled = true where one;
 for i in 1..4 loop if i = 4 then update public.order_copy_rule set enabled = false where one; end if;
   r := public.order_begin_safe(box, 'sa', gen_random_uuid(), repeat(i::text, 64), null, repeat('c', 64), null, q, '{}'); no := no || (r->>'order_number'); perform public.order_send_claim('sa', no[i]); perform public.order_finish('sa', no[i], null, 'connector_503'); end loop;

 -- The one without a copy is told at once, as before; the others not before two hours, and no case for them.
 update public.store_orders set created_at = t - interval '20 minutes' where order_number = any(no); update public.order_copies set created_at = t - interval '119 minutes', delete_after = t - interval '119 minutes' + interval '7 days' where true; perform public.owner_channel_collect_orders(t);
 if (select string_agg(kind || (payload->>'order'), ',') from public.owner_channel_outbox) <> 'order_failed' || no[4] then raise exception 'told too early: %', (select jsonb_agg(payload) from public.owner_channel_outbox); end if;
 perform public.support_watch(t); if (select array_agg(order_number) from public.support_cases where kind = 'not_sent' and order_number = any(no)) <> array[no[4]] then raise exception 'cases'; end if;
 update public.order_copies set created_at = t - interval '120 minutes', delete_after = t - interval '120 minutes' + interval '7 days' where order_number in (no[1], no[2]); perform public.owner_channel_collect_orders(t); perform public.owner_channel_collect_orders(t + interval '1 minute');
 select payload into strict v from public.owner_channel_outbox where kind = 'orders_waiting';
 if v->>'orders' <> '2' or v::text ~ 'v1\.|phone|name|address' then raise exception 'message: %', v; end if;
 -- The third becomes old in the same hour: in the next message, and the first two are not told again.
 update public.order_copies set created_at = t - interval '3 hours', delete_after = t - interval '3 hours' + interval '7 days' where order_number = no[3]; perform public.owner_channel_collect_orders(t + interval '30 minutes'); perform public.owner_channel_collect_orders(t + interval '61 minutes'); perform public.owner_channel_collect_orders(t + interval '3 hours');
 if (select array_agg(payload->>'orders' order by id) from public.owner_channel_outbox where kind = 'orders_waiting') <> array['2', '1'] then raise exception 'told again'; end if;
 -- A day before the end, once, and while the copies are still there.
 update public.order_copies set delete_after = t + interval '1 day' where order_number = no[1]; perform public.owner_channel_collect_orders(t); perform public.owner_channel_collect_orders(t + interval '2 hours');
 if (select count(*) from public.owner_channel_outbox where kind = 'orders_ending') <> 1 or not exists (select 1 from public.order_copies where order_number = no[1]) then raise exception 'end not told'; end if;
 -- Its copy ends without being sent: now it is a case.
 perform public.order_copies_old(t + interval '1 day'); perform public.support_watch(t + interval '1 day'); if not exists (select 1 from public.support_cases where kind = 'not_sent' and order_number = no[1]) then raise exception 'an ended order has no case'; end if;

 -- The owner's list, the boxes and the log.
 select user_id into u from public.dashboard_members limit 1; insert into public.dashboard_members(user_id, store_code) select u, s.code from public.stores s on conflict do nothing;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
 v := public.owner_orders_waiting(); if jsonb_array_length(v) <> 2 or v::text ~ 'v1\.' or (v->0->>'usd') is null then raise exception 'list: %', v; end if;
 v := public.owner_order_boxes(); if jsonb_array_length(v) <> 2 or v->0->>'box' <> box then raise exception 'boxes: %', v; end if;
 if not public.owner_order_send_now('sa', no[2], false) then raise exception 'try'; end if; if (select stop_wanted from public.order_copies where order_number = no[2]) then raise exception 'try stops it'; end if;
 if not public.owner_order_send_now('sa', no[2], true) then raise exception 'stop'; end if; if not (select stop_wanted from public.order_copies where order_number = no[2]) then raise exception 'stop is not kept'; end if;
 if public.owner_order_send_now('sa', no[1], false) then raise exception 'an ended order can be tried'; end if;
 select count(*) into n from public.owner_channel_log where who = u and what like 'Order% not sent yet%'; if n <> 3 then raise exception 'log: %', n; end if;
 -- Somebody who is an owner of nothing.
 perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
 begin perform public.owner_order_boxes(); raise exception 'a signed-in stranger reads the boxes'; exception when insufficient_privilege then null; end;
end $$;
rollback;
