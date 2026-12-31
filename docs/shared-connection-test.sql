-- Rollback-only test for supabase/migrations/20270111120000_shared_connection.sql.
-- Proves: a crowded connection holds an order and never refuses it, also beside a failed robot check; two false signs in the order itself are still
-- refused; a waiting order is never cancelled by itself and the owner is reminded again every day, once for all; with the rule on only an order that is
-- just unusual goes to Taager; nobody but the database calls the rule.
begin;
-- Stock control may be on in the database this runs on; the test sets its own start.
update public.stock_rules set enabled = false, customer_note = false where true;
do $$
declare v jsonb; n integer; c text := repeat('c', 64); q uuid; q2 uuid; t timestamptz := date_trunc('minute', now()) + interval '400 days'; r integer;
begin
 if has_function_privilege('anon', 'public.order_unanswered(timestamptz)', 'execute') or has_function_privilege('service_role', 'public.order_unanswered(timestamptz)', 'execute') then raise exception 'exposed'; end if;
 -- 1. 200 different people behind one address within the hour.
 insert into public.order_attempts(store_code, phone_hash, browser_hash, basket_hash, decision, connection_hash, order_ref)
 select 'ae', md5(i::text) || md5('p' || i), md5('b') || md5('b'), md5(i::text) || md5('k'), 'allow', c, 'AE-T' || i from generate_series(1, 200) i;
 v := public.order_risk('ae', repeat('1', 64), md5('b') || md5('b'), repeat('2', 64), jsonb_build_object('connection', c, 'name', 'ok', 'phone', 'ok', 'robot', 'ok', 'total_minor', 5000, 'pieces', 1));
 if v->>'action' <> 'hold' or not v->'reasons' ? 'connection_flood' then raise exception 'crowded: %', v; end if;
 v := public.order_risk('ae', repeat('1', 64), md5('b') || md5('b'), repeat('2', 64), jsonb_build_object('connection', c, 'name', 'ok', 'phone', 'ok', 'robot', 'failed', 'total_minor', 5000, 'pieces', 1));
 if v->>'action' <> 'hold' then raise exception 'crowded and a failed robot check: %', v; end if;
 v := public.order_risk('ae', repeat('1', 64), md5('b') || md5('b'), repeat('2', 64), jsonb_build_object('connection', c, 'name', 'unreal', 'phone', 'ok', 'robot', 'ok', 'total_minor', 5000, 'pieces', 1));
 if v->>'action' <> 'hold' then raise exception 'crowded and a joke name: %', v; end if;
 v := public.order_risk('ae', repeat('1', 64), null, repeat('2', 64), '{"name":"unreal","phone":"unreal","total_minor":5000,"pieces":1}');
 if v->>'action' <> 'refuse' then raise exception 'false name and number: %', v; end if;

 -- 2. Waiting: never cancelled, reminded every day.
 update public.owner_channel set tg_user = 7, tg_chat = 7, linked_at = now(), linked_by = coalesce(linked_by, (select user_id from public.dashboard_members limit 1)) where true;
 delete from public.order_quality_queue where status = 'waiting'; delete from public.owner_channel_outbox where kind in ('held_reminder', 'held_decided');
 update public.order_safety set decide_unanswered = false, remind_hours = 6, decide_hours = 24 where true;
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, gate_reasons, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, connector_order_id)
 select 'ae', x, gen_random_uuid(), 'sent', 'hold', '{}', 5000, 0, 5000, '[{"sku":"T1","slug":"t1","quantity":1,"total_minor":5000}]', md5(x) || md5(x), md5(x) || md5(x), i from unnest(array['AE-9000001', 'AE-9000002', 'AE-9000003']) with ordinality as y(x, i);
 insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, created_at) values ('ae', 'AE-9000001', repeat('1', 64), '{connection_flood}', t) returning id into q;
 insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, created_at) values ('ae', 'AE-9000002', repeat('2', 64), '{very_large_order}', t) returning id into q2;
 for r in 1 .. 12 * 24 * 6 loop perform public.order_unanswered(t + make_interval(mins => r * 10)); end loop; -- twelve days, every ten minutes
 select count(*) into n from public.owner_channel_outbox where kind = 'held_reminder';
 if n <> 12 then raise exception '% reminders in twelve days', n; end if;
 if (select count(*) from public.order_quality_queue where id in (q, q2) and status = 'waiting') <> 2 then raise exception 'something decided by itself'; end if;

 -- 3. The rule on: only the merely unusual one is sent; the other waits on.
 update public.order_safety set decide_unanswered = true where true;
 insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, created_at) values ('ae', 'AE-9000003', repeat('3', 64), '{duplicate_order}', t);
 v := public.order_unanswered(t + interval '13 days');
 if v <> '[{"store":"ae","order":"AE-9000002","done":"released"}]' then raise exception 'the rule: %', v; end if;
 if exists (select 1 from public.order_quality_queue where status = 'cancelled' and decided_by is null and decided_at >= t) or (select count(*) from public.order_quality_queue where status = 'waiting') <> 2 then raise exception 'cancelled by itself'; end if;
 raise notice 'shared-connection-test: every check passed';
end $$;
rollback;
