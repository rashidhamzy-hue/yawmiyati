-- Rollback-only fixture test for supabase/migrations/20261201110000_cod_orders.sql.
-- Proves: checkout is off in every market and an order cannot begin while it is; with the flag on (inside this
-- rolled-back transaction only) an order gets a number, the same event id returns the same order, an identical basket
-- from the same phone waits for the owner, two undelivered orders refuse the phone, the result of the back-office
-- system is recorded, no personal detail has a column to live in, and only the server may call the order functions.
begin;
-- This test is about something else than the launch gate (docs/launch-gate-test.sql). Undone at the end, like everything here.
alter table public.stores disable trigger zz_launch_gate_guard;
do $$
declare res jsonb; res2 jsonb; n int; e1 uuid := gen_random_uuid(); e2 uuid := gen_random_uuid(); e3 uuid := gen_random_uuid();
  ph text := repeat('a', 64); ph2 text := repeat('b', 64); bh text := repeat('c', 64);
  q jsonb := '{"subtotal_minor":14000,"delivery_minor":2800,"total_minor":16800,"saving_minor":0,"free_delivery":"","items":[{"sku":"X1","slug":"x","quantity":1,"total_minor":14000}]}';
begin
 if exists (select 1 from public.stores where checkout_enabled or fulfillment_enabled) then raise exception 'a flag is on'; end if;
 if (public.order_checkout_state('sa')->>'checkout')::boolean then raise exception 'checkout reported on'; end if;
 if has_function_privilege('anon','public.order_begin(text, uuid, text, text, text, text, jsonb, jsonb, jsonb)','execute')
    or has_function_privilege('authenticated','public.order_begin(text, uuid, text, text, text, text, jsonb, jsonb, jsonb)','execute')
    or has_function_privilege('anon','public.order_catalog(text, uuid[])','execute')
    or has_function_privilege('anon','public.order_finish(text, text, bigint, text)','execute')
    or has_function_privilege('anon','public.brain_store_orders(text, integer)','execute')
    or has_table_privilege('anon','public.store_orders','select') or has_table_privilege('authenticated','public.store_orders','select') then raise exception 'order functions are exposed'; end if;
 if not has_function_privilege('anon','public.order_checkout_state(text)','execute') then raise exception 'storefront cannot read the checkout state'; end if;
 if exists (select 1 from information_schema.columns where table_schema='public' and table_name='store_orders' and column_name ~ '(name|address|email|^phone$|city|note)') then raise exception 'personal column'; end if;
 begin
   perform public.order_begin('sa', e1, ph, null, bh, null, q, '{}');
   raise exception 'order began while checkout is off';
 exception when insufficient_privilege then null; end;
 if (select count(*) from public.store_orders) <> 0 then raise exception 'row written while off'; end if;

 -- Inside this transaction only (rolled back below).
 -- On the real database ordering may open only when Taager's offers are confirmed: confirmed here, inside the test only.
 update public.taager_offer_trust set state = 'confirmed' where store_code = 'sa';
 update public.stock_rules set enabled = true where store_code in ('sa'); insert into public.stock_counts(store_code, sku, pieces, likely, read_at) values ('sa', 'X1', 1000, 1000, now()); update public.stores set catalog_release_enabled = true, checkout_enabled = true where code = 'sa';
 res := public.order_begin('sa', e1, ph, null, bh, null, q, '{"source":"instagram","campaign":"c1","phone":"must-not-be-kept"}');
 if res->>'action' <> 'allow' or res->>'order_number' !~ '^SA-[1-9][0-9]{6}$' or (res->>'existing')::boolean then raise exception 'first order: %', res; end if;
 if (select source ? 'phone' from public.store_orders where order_number = res->>'order_number') then raise exception 'personal key kept in source'; end if;
 res2 := public.order_begin('sa', e1, ph, null, bh, null, q, '{}');
 if res2->>'order_number' <> res->>'order_number' or not (res2->>'existing')::boolean then raise exception 'same event made a second order: %', res2; end if;
 if (select count(*) from public.store_orders) <> 1 then raise exception 'duplicate row'; end if;
 if not public.order_finish('sa', res->>'order_number', 9001, null) then raise exception 'finish failed'; end if;
 if (select status || ':' || connector_order_id from public.store_orders where order_number = res->>'order_number') <> 'sent:9001' then raise exception 'not marked sent'; end if;
 if public.order_finish('sa', res->>'order_number', 9002, null) then raise exception 'a sent order was sent again'; end if;

 -- The same basket again from the same phone (a new attempt) waits for the owner.
 res2 := public.order_begin('sa', e2, ph, null, bh, null, q, '{}');
 if res2->>'action' <> 'hold' or not (res2->'reasons' ? 'duplicate_order') then raise exception 'duplicate basket not held: %', res2; end if;
 if not exists (select 1 from public.order_quality_queue where store_code = 'sa' and order_ref = res2->>'order_number') then raise exception 'held order not in the owner queue'; end if;
 perform public.order_finish('sa', res2->>'order_number', null, 'connector timeout');
 if (select status from public.store_orders where order_number = res2->>'order_number') <> 'failed' then raise exception 'failure not recorded'; end if;

 -- Two undelivered orders in 90 days: the phone is refused and nothing is to be sent.
 insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, closed_at, phone_hash)
 values ('sa', 1, '1', 'refused', now() - interval '9 days', now() - interval '5 days', now() - interval '5 days', ph2),
        ('sa', 2, '2', 'returned', now() - interval '8 days', now() - interval '4 days', now() - interval '4 days', ph2);
 res := public.order_begin('sa', e3, ph2, null, repeat('d', 64), null, q, '{}');
 if res->>'action' <> 'refuse' or res->>'status' <> 'refused' then raise exception 'blacklisted phone not refused: %', res; end if;

 select count(*) into n from public.store_orders where store_code = 'sa';
 if n <> 3 then raise exception 'expected 3 orders, got %', n; end if;
 if exists (select 1 from public.stores where fulfillment_enabled) then raise exception 'fulfilment flag moved'; end if;
end $$;
rollback;
