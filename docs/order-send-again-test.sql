-- Rollback-only test for supabase/migrations/20270111100000_order_send_again.sql: when an order is due again, who may send it, what the resender gets,
-- the owner's word before it arrived, the pieces it keeps, and what her order page says meanwhile. The whole journey: scripts/order-never-lost-sim.ts.
begin;
-- This test is about something else than the launch gate (docs/launch-gate-test.sql). Undone at the end, like everything here.
alter table public.stores disable trigger zz_launch_gate_guard;
do $$
declare r jsonb; x jsonb; e uuid[] := array(select gen_random_uuid() from generate_series(1, 6)); no text[] := '{}'; bh text := repeat('c', 64); box text := 'v1.0a1b2c3d.' || repeat('A', 16) || '.' || repeat('B', 60); c timestamptz := '2027-01-05 10:00Z'; i int; n int; t timestamptz;
  q jsonb := '{"subtotal_minor":14000,"delivery_minor":2800,"total_minor":16800,"saving_minor":0,"free_delivery":"","items":[{"sku":"X1","slug":"x","quantity":1,"total_minor":14000}]}';
begin
 if exists (select 1 from unnest(array['anon', 'authenticated']) w, unnest(array['order_send_due(integer,timestamptz)', 'order_send_take(text,text)', 'order_stopped(text,text)', 'order_send_tick(timestamptz)', 'order_send_next(timestamptz,timestamptz)']) f where has_function_privilege(w, 'public.' || f, 'execute')) then raise exception 'open to visitors'; end if;
 if not has_function_privilege('service_role', 'public.order_send_take(text,text)', 'execute') or not has_function_privilege('service_role', 'public.order_send_due(integer,timestamptz)', 'execute') then raise exception 'closed to the resender'; end if;

 -- 1, 5 and 15 minutes after the order, then every hour.
 if array(select extract(epoch from public.order_send_next(c, c + make_interval(mins => m)) - c)::int / 60 from unnest(array[0, 1, 4, 5, 14, 15, 74, 75, 200]) with ordinality u(m, o) order by o) <> array[1, 5, 5, 15, 15, 75, 75, 135, 255] then raise exception 'wrong times'; end if;

 delete from public.order_copies where true; update public.taager_offer_trust set state = 'confirmed' where store_code = 'sa'; update public.stock_rules set enabled = true where store_code = 'sa';
 insert into public.stock_counts(store_code, sku, pieces, likely, read_at) values ('sa', 'X1', 1000, 1000, now()); update public.stores set catalog_release_enabled = true, checkout_enabled = true where code = 'sa'; update public.order_copy_rule set enabled = true where one;
 for i in 1..5 loop r := public.order_begin_safe(box, 'sa', e[i], repeat(i::text, 64), null, bh, null, q, '{"source":"instagram"}'); if not (r->>'copy')::boolean then raise exception 'no copy: %', r; end if; no := no || (r->>'order_number'); end loop;

 -- Not due before its minute is over; then due, once, and only one sender gets it.
 if public.order_send_due(60, now()) <> '[]' or jsonb_array_length(public.order_send_due(60, now() + interval '1 minute')) <> 5 or jsonb_array_length(public.order_send_due(2, now() + interval '1 minute')) <> 2 then raise exception 'due at the wrong time'; end if;
 x := public.order_send_take('sa', no[1]);
 if x->>'state' <> 'send' or (x->>'look')::boolean or x->>'box' <> box or x->>'event_id' <> e[1]::text or x->>'action' <> 'allow' or (x->>'stop')::boolean or x->'quote'->>'total_minor' <> '16800' or x->'source'->>'source' <> 'instagram' then raise exception 'take: %', x; end if;
 if public.order_send_take('sa', no[1])->>'state' <> 'busy' or public.order_send_take('sa', 'SA-0000000')->>'state' <> 'no' then raise exception 'taken twice'; end if;
 if jsonb_array_length(public.order_send_due(60, now() + interval '1 minute')) <> 4 then raise exception 'due while somebody sends it'; end if;
 -- No clear answer: not before the lease ends. The next try looks first.
 perform public.order_finish('sa', no[1], null, 'unknown: timeout'); select k.next_at into t from public.order_copies k where k.order_number = no[1];
 if t < (select o.sending_until from public.store_orders o where o.order_number = no[1]) then raise exception 'again before the lease ends'; end if;
 update public.store_orders set sending_until = now() where order_number = no[1]; if not (public.order_send_take('sa', no[1])->>'look')::boolean then raise exception 'second try does not look'; end if;
 -- Her page and a second press know the order while it waits.
 perform public.order_finish('sa', no[1], null, 'connector_503');
 if public.public_order_status('sa', no[1], e[1])->>'status' <> 'placed' or public.order_attempt_state('sa', e[1], repeat('1', 64)) is null then raise exception 'her order is not shown'; end if;
 -- The site clearly refused one order for itself, another one gets through: the ordinary ones go at once, that one keeps its time.
 perform public.order_finish('sa', no[2], null, 'connector_400'); update public.order_copies set next_at = now() + interval '50 minutes' where order_number in (no[1], no[2]);
 perform public.order_finish('sa', no[3], 777, null);
 if (select next_at from public.order_copies where order_number = no[1]) > now() or (select next_at from public.order_copies where order_number = no[2]) <= now() or exists (select 1 from public.order_copies where order_number = no[3]) then raise exception 'waking the others'; end if;

 -- Its pieces stay kept however long it waits; without a copy the old rule gives them back.
 update public.store_orders set created_at = now() - interval '40 days', status = 'failed', failure = 'connector_503', sending_until = null where order_number in (no[1], no[4]); update public.stock_holds set placed_at = now() - interval '40 days' where order_number in (no[1], no[4]);
 delete from public.order_copies where order_number = no[4]; perform public.stock_follow('sa', now());
 if (select released_at is not null from public.stock_holds where order_number = no[1]) or (select released_at is null from public.stock_holds where order_number = no[4]) then raise exception 'pieces of a waiting order'; end if;
 if public.public_order_status('sa', no[4], e[4]) is not null then raise exception 'an order nobody sends is shown as placed'; end if;

 -- A held order: released before it arrived = an ordinary one, and its move waits for it. Cancelled = never sent, the copy goes, the pieces come back.
 update public.store_orders set gate_action = 'hold', sending_until = null where order_number in (no[2], no[5]);
 insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, status) values ('sa', no[2], repeat('2', 64), array['duplicate_order'], 'waiting'), ('sa', no[5], repeat('5', 64), array['duplicate_order'], 'waiting');
 if public.order_send_take('sa', no[2])->>'action' <> 'hold' then raise exception 'a waiting order goes as an ordinary one'; end if; perform public.order_finish('sa', no[2], null, 'connector_503');
 update public.order_quality_queue set status = 'released', decided_at = now() where order_ref = no[2]; update public.order_quality_queue set status = 'cancelled', decided_at = now() where order_ref = no[5];
 if public.order_send_take('sa', no[2])->>'action' <> 'allow' then raise exception 'released goes as held'; end if;
 select count(*) into n from jsonb_array_elements(public.owner_order_moves_take(now())) m where m->>'order' in (no[2], no[5]); if n <> 0 then raise exception 'moved before it is there'; end if;
 if public.order_send_take('sa', no[5])->>'state' <> 'no' then raise exception 'a cancelled order is sent'; end if;
 if (select status || failure from public.store_orders where order_number = no[5]) <> 'refusedstopped by the owner' or exists (select 1 from public.order_copies where order_number = no[5]) then raise exception 'stopped: still open'; end if;
 perform public.stock_follow('sa', now()); if (select released_at is null from public.stock_holds where order_number = no[5]) then raise exception 'stopped: pieces kept'; end if;
 -- Cancelled after a try that may have worked: the site is asked first, and an order that is there is not "stopped".
 update public.order_copies set stop_wanted = true where order_number = no[1]; x := public.order_send_take('sa', no[1]); if x->>'state' <> 'send' or not (x->>'stop')::boolean or not (x->>'look')::boolean then raise exception 'stop without looking: %', x; end if;
 perform public.order_finish('sa', no[1], 778, null); if public.order_stopped('sa', no[1]) then raise exception 'a sent order was stopped'; end if;
end $$;
rollback;
