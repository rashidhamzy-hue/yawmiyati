-- Rollback-only test for supabase/migrations/20261231140000_order_safety.sql and 20261231141000_order_refusals.sql.
-- Proves: nobody but the owner reads the limits, and a visitor calls none of the functions; every limit was drawn inside its
-- range; one id is one order and cannot take another basket, phone or total; one sender at a time; a signed-in stranger can
-- change nothing; the robot check cannot be switched on without its key; no share and no warning before there are enough
-- orders; the waiting rule does nothing until it is switched on. The 147 behaviour cases are in scripts/order-safety-sim.ts.
begin;
-- This test is about something else than the launch gate (docs/launch-gate-test.sql). Undone at the end, like everything here.
alter table public.stores disable trigger zz_launch_gate_guard;
do $$
declare u uuid; r record; res jsonb; n integer; ok boolean; e uuid := gen_random_uuid(); ph text := repeat('a', 64); bk text := repeat('c', 64);
  q jsonb := '{"subtotal_minor":14000,"delivery_minor":2800,"total_minor":16800,"saving_minor":0,"free_delivery":"","items":[{"sku":"X1","slug":"os-x","quantity":1,"total_minor":14000}]}';
begin
 select user_id into u from public.dashboard_members group by user_id having count(*) = 5 limit 1;
 if u is null then raise exception 'No owner of all five stores'; end if;

 -- 1. Who may read and call.
 for r in select t, x from unnest(array['order_safety','order_safety_rules','order_refusal_flags','robot_message_days','order_attempts','store_orders','order_quality_queue']) t cross join unnest(array['anon','authenticated']) x loop
   if has_table_privilege(r.x, 'public.' || r.t, 'select,insert,update,delete') then raise exception '% may touch %', r.x, r.t; end if; end loop;
 for r in select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('order_safety_rule','order_risk','order_gate','order_gate_preview','order_attempt_state','order_begin','order_send_claim','order_finish','robot_message_allowed','order_ad_stops','order_refusal_rows','order_refusals_judge','order_unanswered','order_safety_tick') loop
   if has_function_privilege('anon', r.oid, 'execute') or has_function_privilege('authenticated', r.oid, 'execute') then raise exception '% is exposed', r.proname; end if; end loop;
 for r in select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('owner_order_safety','owner_order_safety_set','owner_refusals') loop
   if has_function_privilege('anon', r.oid, 'execute') then raise exception 'a visitor may call %', r.proname; end if; end loop;

 -- 2. Limits.
 if (select count(*) from public.order_safety_rules) < 15 or exists (select 1 from public.order_safety_rules where value not between low and high) then raise exception 'limits'; end if;
 if (select weak.value + medium.value < h.value from public.order_safety_rules weak, public.order_safety_rules medium, public.order_safety_rules h where weak.key = 'weight_weak' and medium.key = 'weight_medium' and h.key = 'hold_at') then raise exception 'a medium and a weak sign do not hold'; end if;

 -- 3. A stranger with an account changes nothing; the owner can, and the robot check waits for its key.
 perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
 begin perform public.owner_order_safety(); ok := false; exception when insufficient_privilege then ok := true; end; if not ok then raise exception 'a stranger reads the limits'; end if;
 begin perform public.owner_order_safety_set('decide_unanswered', 'true'); ok := false; exception when insufficient_privilege then ok := true; end; if not ok then raise exception 'a stranger changes a rule'; end if;
 begin perform public.owner_refusals('sa'); ok := false; exception when insufficient_privilege then ok := true; end; if not ok then raise exception 'a stranger reads refusals'; end if;
 perform set_config('request.jwt.claim.sub', u::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 -- As delivered: the owner has switched some of these on since (29 Dec 2026). Taken back here, inside the test only.
 update public.order_safety set robot_orders = false, robot_messages = false, decide_unanswered = false, robot_site_key = null where true;
 if public.public_robot_check() is not null or (public.owner_order_safety()->>'decide_unanswered')::boolean then raise exception 'something is on'; end if;
 begin perform public.owner_order_safety_set('robot_orders', 'true'); ok := false; exception when others then ok := true; end; if not ok then raise exception 'robot check without a key'; end if;
 perform public.owner_order_safety_set('robot_site_key', '0x4AAAAAAAtest'); perform public.owner_order_safety_set('robot_orders', 'true');
 if public.public_robot_check() <> '{"key":"0x4AAAAAAAtest","orders":true,"messages":false}' then raise exception 'robot check %', public.public_robot_check(); end if;

 -- 4. One id, one order, one sender.
 -- On the real database ordering may open only when Taager's offers are confirmed: confirmed here, inside the test only.
 update public.taager_offer_trust set state = 'confirmed' where store_code = 'sa';
 update public.stock_rules set enabled = true where store_code in ('sa'); insert into public.stock_counts(store_code, sku, pieces, likely, read_at) values ('sa', 'X1', 1000, 1000, now()); update public.stores set catalog_release_enabled = true, checkout_enabled = true where code = 'sa';
 res := public.order_begin('sa', e, ph, null, bk, null, q); if res->>'action' <> 'allow' then raise exception 'begin %', res; end if;
 if not coalesce((public.order_begin('sa', e, repeat('b', 64), null, bk, null, q)->>'conflict')::boolean, false) or not coalesce((public.order_begin('sa', e, ph, null, repeat('d', 64), null, q)->>'conflict')::boolean, false)
    or not coalesce((public.order_begin('sa', e, ph, null, bk, null, q || '{"total_minor":1}')->>'conflict')::boolean, false) then raise exception 'one id took another order'; end if;
 if public.order_send_claim('sa', res->>'order_number')->>'state' <> 'send' or public.order_send_claim('sa', res->>'order_number')->>'state' <> 'busy' then raise exception 'two senders'; end if;
 perform public.order_finish('sa', res->>'order_number', 9001, null);
 if public.order_send_claim('sa', res->>'order_number')->>'state' <> 'sent' then raise exception 'sent twice'; end if;
 if public.order_attempt_state('sa', e, repeat('b', 64)) is not null then raise exception 'another phone reads the order'; end if;

 -- 5. Refusals: nine refused of nine is "too early"; many of many is a warning and an ad stop.
 for n in 1..40 loop
   insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, connector_order_id, source)
   values ('sa', 'SA-' || (8000000 + n), gen_random_uuid(), 'sent', 'allow', 100, 0, 100, '[{"sku":"X1","slug":"os-x","quantity":1}]', md5(n::text) || md5(n::text), bk, 700000 + n, '{}');
   insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, closed_at) values ('sa', 700000 + n, n::text, 'refused', now() - interval '2 days', now(), now());
   if n = 9 then perform public.order_refusals_judge(now());
     if public.order_ad_stops('sa')->'products' <> '[]' or (select x->>'refused_share' from jsonb_array_elements(public.owner_refusals('sa')->'rows') x where x->>'key' = 'os-x') is not null then raise exception 'judged too early'; end if; end if;
 end loop;
 perform public.order_refusals_judge(now());
 if not public.order_ad_stops('sa')->'products' ? 'os-x' or public.order_ad_stops('eg')->'products' <> '[]' then raise exception 'ad stops %', public.order_ad_stops('sa'); end if;

 -- 6. The waiting rule is off: an old held order stays.
 insert into public.order_quality_queue(store_code, order_ref, reasons, phone_hash, created_at) values ('sa', 'SA-8000001', array['large_order'], ph, now() - interval '9 days');
 perform public.order_unanswered(now());
 if (select status from public.order_quality_queue where order_ref = 'SA-8000001') <> 'waiting' then raise exception 'decided while the rule is off'; end if;
end $$;
rollback;
