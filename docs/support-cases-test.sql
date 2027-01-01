-- Rollback-only test for 20270103090000_support_cases.sql: support cases, the watch over orders, money expected and received.
-- Made-up orders, messages and accounts only. `noon` is tomorrow 12:00 in Beirut, so nothing depends on the clock.
begin;
do $$
declare u uuid; noon timestamptz := ((now() at time zone 'Asia/Beirut')::date + 1 + time '12:00') at time zone 'Asia/Beirut'; h text := repeat('a', 64); g text := repeat('b', 64); w text := repeat('c', 64); j jsonb; x jsonb; n integer; v text; c1 text; c2 text; m uuid := gen_random_uuid(); r record; id bigint; tok text; s text;
begin
 select user_id into u from public.dashboard_members where store_code = 'om' limit 1;
 insert into public.dashboard_members(user_id, store_code) select u, st.code from public.stores st on conflict do nothing;
 update public.stores set catalog_release_enabled = true where true;
 perform set_config('request.jwt.claim.sub', u::text, true);
 update public.owner_channel set tg_user = 7, tg_chat = 7, tg_name = 'Owner', linked_at = noon - interval '30 days', linked_by = u, form_enabled = true where true;

 -- 1. Every kind has a rule, a deadline and buttons; every message topic is a kind.
 if exists (select 1 from public.support_rules k where not exists (select 1 from public.owner_action_types t where t.type = 'case_' || k.buttons and t.handler = 'case')) then raise exception 'a kind without buttons'; end if;
 if (select count(*) from public.support_stores) <> 5 then raise exception 'a store without its days'; end if;

 -- 2. Nobody but the owner and the service role.
 for r in select t from unnest(array['support_rules','support_stores','support_cases','support_case_events','owner_payouts']) t loop
  if has_table_privilege('anon', 'public.' || r.t, 'select') or has_table_privilege('authenticated', 'public.' || r.t, 'select') or has_table_privilege('service_role', 'public.' || r.t, 'select') then raise exception '% can be read', r.t; end if; end loop;
 for r in select p.oid::regprocedure as sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'support\_%' or p.proname in ('customer_case_save','owner_support_read','owner_payout_note','owner_desk','owner_desk_more','owner_case_step','owner_payout_write')) loop
  if has_function_privilege('anon', r.sig, 'execute') then raise exception '% open to visitors', r.sig; end if;
  if has_function_privilege('authenticated', r.sig, 'execute') <> (r.proname in ('owner_desk','owner_desk_more','owner_case_step','owner_payout_write')) then raise exception '% wrong for signed-in people', r.sig; end if; end loop;
 perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
 begin perform public.owner_desk(noon); raise exception 'a stranger read the desk'; exception when insufficient_privilege then null; end;
 begin perform public.owner_case_step('SA-C000000', 'solved'); raise exception 'a stranger closed a case'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub', u::text, true);
 if public.owner_support_read(8, 'money', noon) is not null or public.owner_payout_note(8, 'sa', 5, noon) then raise exception 'another Telegram account got an answer'; end if;

 -- 3. Orders: made up, each at a point of its way.
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, connector_order_id, created_at)
 select st, upper(st) || '-' || (1000000 + k), gen_random_uuid(), 'sent', 'allow', 10000, 2800, 12800, '[{"sku":"X","slug":"x","quantity":1,"total_minor":10000}]', h, h, 7000 + k, noon - interval '1 day' from (values ('sa', 1), ('sa', 2), ('sa', 3), ('sa', 4), ('sa', 5), ('eg', 6), ('sa', 7)) q(st, k);
 insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, confirmed_at, shipped_at, delivered_at, closed_at, total_minor, delivery_minor, profit_minor, updated_at)
 values ('sa', 7001, 'SA-1000001', 'placed',    noon - interval '1 day', noon - interval '1 day', null, null, null, null, 12800, 2800, 3000, noon),
        ('sa', 7002, 'SA-1000002', 'shipped',   noon - interval '1 day', noon, noon - interval '1 day', noon, null, null, 12800, 2800, 3000, noon),
        ('sa', 7003, 'SA-1000003', 'delivered', noon - interval '5 days', noon, noon - interval '5 days', noon - interval '3 days', noon - interval '1 day', noon - interval '1 day', 12800, 2800, 3000, noon),
        ('eg', 7006, 'EG-1000006', 'placed',    noon - interval '1 day', noon - interval '1 day', null, null, null, null, 12800, 2800, 3000, noon);
 perform public.support_watch(noon);
 if exists (select 1 from public.support_cases) then raise exception 'a healthy order became a case: %', (select jsonb_agg(to_jsonb(c)) from public.support_cases c); end if;

 -- 4. A customer's message: one case with a number; the same message, a second message and an unknown order.
 j := public.customer_case_save('sa', m, 'أريد إلغاء الطلب', '+966500000001', 'phone', 'SA-1000001', 'cancel', g, g, h, noon); c1 := j->>'case';
 if j->>'state' <> 'saved' or c1 !~ '^SA-C\d{6}$' then raise exception 'saving: %', j; end if;
 if public.customer_case_save('sa', m, 'أريد إلغاء الطلب', '+966500000001', 'phone', 'SA-1000001', 'cancel', g, g, h, noon)->>'case' <> c1 then raise exception 'the same message opened a second case'; end if;
 if public.customer_case_save('sa', gen_random_uuid(), 'هل من جديد؟', '+966500000001', 'phone', null, 'other', g, g, null, noon)->>'case' <> c1 then raise exception 'a second message opened a second case'; end if;
 if (select count(*) from public.support_cases) <> 1 or not (select news and phone_matches and kind = 'cancel' and due_at = noon + interval '2 hours' from public.support_cases) then raise exception 'the case: %', (select jsonb_agg(to_jsonb(c)) from public.support_cases c); end if;
 -- Somebody else with the same order number: the same plain answer, another case, and the owner is warned.
 x := public.customer_case_save('sa', gen_random_uuid(), 'أين طلبي؟', '+966500000009', 'phone', 'SA-1000001', 'late', w, w, w, noon); c2 := x->>'case';
 if c2 = c1 or (select phone_matches from public.support_cases where number = c2) or (select array_agg(k order by k) from jsonb_object_keys(x) k) <> array['case', 'state'] then raise exception 'a stranger''s message: %', x; end if;
 if public.customer_case_save('sa', m, 'شيء آخر', '+966500000009', 'phone', null, 'other', w, w, null, noon) ? 'case' then raise exception 'an id of somebody else was read'; end if;
 if (select count(*) from public.support_cases) <> 2 then raise exception 'cases'; end if;
 if public.support_card((select c from public.support_cases c where number = c1), noon)::text ~ '5000000|aaaa|إلغاء' then raise exception 'personal data in a card'; end if;

 -- 5. Telling: once, then news once, then a reminder only when it is due and at most every 20 hours.
 perform public.support_tick(noon); select count(*) into n from public.owner_channel_outbox where kind = 'case'; if n <> 2 then raise exception 'told % cases', n; end if;
 update public.owner_channel_outbox set sent_at = noon where true; perform public.support_tick(noon + interval '2 minutes'); if (select count(*) from public.owner_channel_outbox where kind = 'case') <> 2 then raise exception 'told twice'; end if;
 perform public.support_tick(noon + interval '2 hours 1 minute'); if (select count(*) from public.owner_channel_outbox where kind = 'case' and payload->>'why' = 'reminder') <> 1 then raise exception 'no reminder when due'; end if;
 update public.owner_channel_outbox set sent_at = noon where true; perform public.support_tick(noon + interval '21 hours'); if (select count(*) from public.owner_channel_outbox where kind = 'case' and payload->>'why' = 'reminder') <> 1 then raise exception 'reminded too soon'; end if;
 perform public.support_tick(noon + interval '23 hours'); if (select count(*) from public.owner_channel_outbox where kind = 'case' and payload->>'why' = 'reminder') <> 2 then raise exception 'the reminder does not come back'; end if;

 -- 6. The steps. Cancel before it left changes the order; after it left it cannot; a closed case stays closed.
 j := public.owner_case_step(c2, 'lost', null, noon); if not (j->>'done')::boolean or (select status from public.order_tracking where woo_order_id = 7001) <> 'lost' then raise exception 'lost: %', j; end if;
 if public.public_order_status('sa', 'SA-1000001', (select event_id from public.store_orders where order_number = 'SA-1000001'))->>'status' <> 'lost' then raise exception 'the customer does not see it'; end if;
 if public.owner_case_step(c1, 'cancelled', null, noon)->>'why' <> 'shipped' then raise exception 'cancelled a parcel that left'; end if;
 if public.owner_case_step(c1, 'paid_all', null, noon)->>'why' <> 'not_a_step' or public.owner_case_step(c2, 'solved', null, noon)->>'why' <> 'closed' then raise exception 'a step that does not fit'; end if;
 perform public.owner_case_step(c1, 'solved', null, noon); if exists (select 1 from public.customer_messages where done_at is null) then raise exception 'a closed case left a message open'; end if;
 j := public.customer_case_save('eg', gen_random_uuid(), 'الغي الطلب', '+201000000001', 'phone', 'EG-1000006', 'cancel', repeat('d', 64), repeat('d', 64), h, noon); perform public.owner_case_step(j->>'case', 'cancelled', null, noon);
 if (select status from public.order_tracking where woo_order_id = 7006) <> 'cancelled' then raise exception 'the order was not cancelled'; end if;

 -- 7. Return and refund: agreed, reminded, paid; never more than was paid, never for an order nobody paid.
 update public.customer_messages set created_at = created_at - interval '2 days' where true; j := public.customer_case_save('sa', gen_random_uuid(), 'المنتج مكسور', '+966500000001', 'phone', 'SA-1000003', 'damaged', repeat('e', 64), g, h, noon); c1 := j->>'case';
 x := public.support_card((select c from public.support_cases c where number = c1), noon); if (x->>'return_until')::timestamptz <> noon + interval '6 days' or x->>'any_reason' <> 'true' then raise exception 'the return time: %', x; end if;
 perform public.owner_case_step(c1, 'agreed', null, noon); if (select state <> 'refund' or due_at <> noon + interval '72 hours' from public.support_cases where number = c1) then raise exception 'agreed'; end if;
 if public.owner_case_step(c1, 'paid_amount', 128.01, noon)->>'why' <> 'no_amount' or public.owner_case_step(c1, 'paid_amount', 0, noon)->>'why' <> 'no_amount' then raise exception 'more than was paid'; end if;
 perform public.owner_case_step(c1, 'paid_products', null, noon); if (select (state, outcome, refund_minor) <> ('closed', 'refunded', 10000) from public.support_cases where number = c1) then raise exception 'refund'; end if;
 update public.customer_messages set created_at = created_at - interval '2 days' where true; j := public.customer_case_save('sa', gen_random_uuid(), 'أريد مالي', '+966500000001', 'phone', 'SA-1000003', 'refund', repeat('e', 64), g, h, noon);
 perform public.owner_case_step(j->>'case', 'agreed', null, noon); if public.owner_case_step(j->>'case', 'paid_products', null, noon)->>'why' <> 'no_amount' then raise exception 'paid back twice'; end if;
 perform public.owner_case_step(j->>'case', 'no_refund', null, noon);
 update public.customer_messages set created_at = created_at - interval '2 days' where true; j := public.customer_case_save('sa', gen_random_uuid(), 'أين مالي', '+966500000001', 'phone', 'SA-1000002', 'refund', repeat('f', 64), g, h, noon);
 perform public.owner_case_step(j->>'case', 'agreed', null, noon); if public.owner_case_step(j->>'case', 'paid_all', null, noon)->>'why' <> 'not_paid' then raise exception 'money for an order nobody paid'; end if;
 perform public.owner_case_step(j->>'case', 'no_refund', null, noon);
 -- "Delivered" says Taager, "I have nothing" says the customer: the money question, not a lost parcel.
 update public.customer_messages set created_at = created_at - interval '2 days' where true; j := public.customer_case_save('sa', gen_random_uuid(), 'لم يصل', '+966500000001', 'phone', 'SA-1000003', 'lost_parcel', repeat('f', 64), g, h, noon); perform public.owner_case_step(j->>'case', 'lost', null, noon);
 if (select state from public.support_cases where number = j->>'case') <> 'refund' or (select status from public.order_tracking where woo_order_id = 7003) <> 'delivered' then raise exception 'delivered but not received'; end if;
 perform public.owner_case_step(j->>'case', 'no_refund', null, noon);

 -- 8. The watch: every order that stands still becomes one case, once, and ends by itself.
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, connector_order_id, created_at)
 values ('ae', 'AE-3000001', gen_random_uuid(), 'failed',   'allow', 1, 0, 1, '[]', h, h, null, noon - interval '10 minutes'), ('ae', 'AE-3000002', gen_random_uuid(), 'received', 'allow', 1, 0, 1, '[]', h, h, null, noon - interval '31 minutes'),
        ('ae', 'AE-3000003', gen_random_uuid(), 'sent',     'hold',  1, 0, 1, '[]', h, h, 8003, noon - interval '25 hours'),   ('ae', 'AE-3000004', gen_random_uuid(), 'sent', 'allow', 1, 0, 1, '[]', h, h, 8004, noon - interval '97 hours'),
        ('ae', 'AE-3000005', gen_random_uuid(), 'sent',     'allow', 1, 0, 1, '[]', h, h, 8005, noon - interval '6 days'),     ('ae', 'AE-3000006', gen_random_uuid(), 'sent', 'allow', 1, 0, 1, '[]', h, h, 8006, noon - interval '9 days'),
        ('om', 'OM-3000007', gen_random_uuid(), 'sent',     'allow', 1, 0, 1, '[]', h, h, 8007, noon - interval '5 days'),     ('om', 'OM-3000008', gen_random_uuid(), 'sent', 'allow', 1, 0, 1, '[]', h, h, 8008, noon - interval '5 days');
 insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, created_at) values ('ae', 'AE-3000003', h, '{duplicate_order}', noon - interval '25 hours');
 insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, confirmed_at, shipped_at, delivered_at, closed_at, total_minor, delivery_minor, updated_at)
 values ('ae', 8004, 'AE-3000004', 'placed', noon - interval '97 hours', noon, null, null, null, null, 1, 0, noon), ('ae', 8005, 'AE-3000005', 'shipped', noon - interval '10 days', noon, noon - interval '9 days', noon - interval '8 days', null, null, 1, 0, noon),
        ('ae', 8006, 'AE-3000006', 'delivered', noon - interval '9 days', noon, noon - interval '8 days', noon - interval '7 days', noon - interval '6 days', noon, 1, 0, noon);
 update public.order_tracking set status = 'returned', updated_at = noon where woo_order_id = 8006;
 perform public.support_watch(noon); perform public.support_watch(noon + interval '1 minute');
 select jsonb_object_agg(coalesce(order_number, store_code), kind || ':' || state) into j from public.support_cases where state <> 'closed';
 if j <> '{"AE-3000001":"not_sent:open","AE-3000002":"not_sent:open","AE-3000003":"held:open","AE-3000004":"stuck:open","AE-3000005":"late:open","AE-3000006":"refund:refund","om":"no_news:open"}' then raise exception 'the watch: %', j; end if;
 if (select count(*) from public.support_cases where state <> 'closed') <> 7 then raise exception 'opened twice'; end if;
 update public.order_tracking set status = 'delivered', delivered_at = noon + interval '1 hour', closed_at = noon + interval '1 hour', profit_minor = 1 where woo_order_id = 8005; update public.store_orders set status = 'sent', connector_order_id = 8001 where order_number = 'AE-3000001';
 update public.order_tracking set status = 'confirmed', confirmed_at = noon + interval '1 hour' where woo_order_id = 8004; update public.order_quality_queue set status = 'released', decided_at = noon + interval '1 hour', decided_by = u where order_ref = 'AE-3000003';
 insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, updated_at) values ('om', 8007, 'OM-3000007', 'confirmed', noon - interval '5 days', noon, noon + interval '1 hour');
 perform public.support_watch(noon + interval '2 hours');
 if (select count(*) from public.support_cases where outcome = 'by_itself') <> 5 then raise exception 'what ended by itself: %', (select jsonb_agg(jsonb_build_object('o', order_number, 'k', kind, 's', state)) from public.support_cases where source = 'orders'); end if;

 -- 9. Money: what is on its way, expected, received; a payment nobody wrote down becomes a case.
 update public.support_cases set state = 'closed', closed_at = noon, outcome = 'solved' where state <> 'closed';
 update public.order_tracking set delivered_at = noon - interval '11 days' where woo_order_id = 7003; perform public.support_watch(noon + interval '3 hours');
 if exists (select 1 from public.support_cases where kind = 'payout' and state <> 'closed') then raise exception 'profit expected for an order whose products were paid back'; end if;
 update public.support_cases set refund_minor = null, refunded_at = null, outcome = 'solved' where order_number = 'SA-1000003'; perform public.support_watch(noon + interval '3 hours');
 if (select count(*) from public.support_cases where kind = 'payout' and store_code = 'sa' and state <> 'closed') <> 1 then raise exception 'no payout case'; end if;
 select e.value into x from jsonb_array_elements(public.owner_desk(noon)->'stores') e where e.value->>'store' = 'sa'; if (x->>'expected_usd')::numeric not between 7.5 and 8.5 or (x->>'on_way_orders')::int <> 1 then raise exception 'money: %', x; end if;
 if not public.owner_payout_write('sa', (x->>'expected_usd')::numeric, current_date) or not public.owner_payout_note(7, 'ae', 5, noon) then raise exception 'writing a payment'; end if;
 begin perform public.owner_payout_write('sa', 0, current_date); raise exception 'a payment of nothing'; exception when invalid_parameter_value then null; end;
 select e.value into x from jsonb_array_elements(public.owner_desk(noon)->'stores') e where e.value->>'store' = 'sa'; if (x->>'expected_usd')::numeric <> 0 or (x->>'received_usd')::numeric = 0 then raise exception 'received: %', x; end if;
 perform public.support_watch(noon + interval '4 hours'); if exists (select 1 from public.support_cases where kind = 'payout' and store_code = 'sa' and state <> 'closed') then raise exception 'the payout case stays open'; end if;
 -- What the order site said before the owner corrected an order does not undo it; news does.
 perform public.brain_order_status_correct('sa', 'SA-1000003', 'lost', 'made up for the test');
 perform public.order_status_report('sa', 7003, 'completed', now() - interval '2 days'); if (select o.status from public.order_tracking o where o.woo_order_id = 7003) <> 'lost' then raise exception 'an old report undid the owner'; end if;
 perform public.order_status_report('sa', 7003, 'completed', now() + interval '1 hour'); if (select o.status from public.order_tracking o where o.woo_order_id = 7003) <> 'delivered' then raise exception 'news after a correction is lost'; end if;
 if jsonb_typeof(public.owner_desk_more(noon)->'returns') <> 'array' or jsonb_typeof(public.owner_desk_more(noon)->'nearly_out') <> 'array' then raise exception 'the lists'; end if;

 -- A dangerous product is told at any hour, a scratched one in the morning.
 delete from public.owner_channel_outbox where true; delete from public.customer_messages where true; delete from public.support_cases where true;
 perform public.customer_case_save('ae', gen_random_uuid(), 'الشاحن انفجر وطلع منه دخان', '+971500000021', 'phone', null, 'damaged', repeat('1', 64), repeat('2', 64), null, noon + interval '14 hours');
 perform public.customer_case_save('ae', gen_random_uuid(), 'المنتج فيه خدش', '+971500000022', 'phone', null, 'damaged', repeat('3', 64), repeat('4', 64), null, noon + interval '14 hours');
 perform public.support_tick(noon + interval '14 hours 1 minute');
 if (select count(*) from public.owner_channel_outbox where message_id is not null and kind = 'case' and send_after <= noon + interval '14 hours 2 minutes') <> 1 or (select count(*) from public.owner_channel_outbox where message_id is not null and kind = 'case') <> 2 then raise exception 'danger at night: %', (select jsonb_agg(jsonb_build_object('at', send_after)) from public.owner_channel_outbox); end if;

 -- 10. A flood: at most 12 single cases an hour, the rest counted in one message, none marked as told.
 delete from public.owner_channel_outbox where true; delete from public.support_cases where true; update public.store_orders set status = 'refused' where true;
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, created_at) select 'iq', 'IQ-' || (4000000 + k), gen_random_uuid(), 'failed', 'allow', 1, 0, 1, '[]', h, h, noon from generate_series(1, 40) k;
 perform public.support_tick(noon + interval '10 minutes');
 if (select count(*) from public.owner_channel_outbox where kind = 'case') <> 12 or (select count(*) from public.owner_channel_outbox where kind = 'cases_many') <> 1 or (select count(*) from public.support_cases where told_at is null) <> 28 then raise exception 'flood'; end if;
 raise notice 'support cases: ok';
end $$;
rollback;
