-- Rollback-only test for 20270129120000_waiting_order_known.sql: an order that waits to be sent again is known to the e-mail draft and to "delete my data"; one that was given up
-- is not; a status we cannot read is "placed". Every place at once: scripts/one-order-sim.ts.
begin;
do $$
declare h text := repeat('ab', 32); r jsonb;
begin
  insert into public.store_orders(event_id, store_code, order_number, status, gate_action, phone_hash, subtotal_minor, delivery_minor, total_minor, items, basket_hash, region)
    values (gen_random_uuid(), 'sa', 'SA-7710001', 'failed', 'allow', h, 100, 0, 100, '[]', repeat('1', 64), 'Riyadh');
  if public.mail_order('sa', 'SA-7710001', h) is not null or public.customer_orders_under_way('sa', h) <> 0 then raise exception 'an order nobody sends is known'; end if;
  insert into public.order_copies(store_code, order_number, box, delete_after) select o.store_code, o.order_number, 'v1.0a1b2c3d.' || repeat('A', 16) || '.' || repeat('A', 60), now() + interval '7 days' from public.store_orders o where o.order_number = 'SA-7710001';
  r := public.mail_order('sa', 'SA-7710001', h); if r->>'status' is distinct from 'placed' or public.customer_orders_under_way('sa', h) <> 1 then raise exception 'a waiting order is unknown: %', r; end if;
  if public.mail_order('sa', 'SA-7710001', repeat('cd', 32)) is not null then raise exception 'told to another phone'; end if;
  update public.store_orders set status = 'sent', connector_order_id = 940001 where order_number = 'SA-7710001'; delete from public.order_copies where order_number = 'SA-7710001';
  insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, phone_hash) values ('sa', 940001, '940001', 'unknown', now(), now(), h);
  r := public.mail_order('sa', 'SA-7710001', h); if r->>'status' is distinct from 'placed' then raise exception 'an unreadable status: %', r; end if;
  if has_function_privilege('anon', 'public.mail_order(text,text,text)', 'execute') or has_function_privilege('authenticated', 'public.customer_orders_under_way(text,text,timestamptz)', 'execute') then raise exception 'open to visitors'; end if;
end $$;
rollback;
