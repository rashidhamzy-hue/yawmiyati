-- The daily order copy (20270117090000): the mark changes with every change and with nothing else; closed to visitors. Rollback only. The copy itself: scripts/backup/order-back-test.sh.
begin;
do $$
declare a text; b text;
begin
  insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash) values ('sa', 'SA-CM-1', gen_random_uuid(), 'received', 'allow', 1, 1, 2, '[]', repeat('a', 64), repeat('b', 64));
  a := public.orders_copy_mark(); if a is null or a <> public.orders_copy_mark() then raise exception 'the mark is not steady'; end if;
  update public.store_orders set status = 'sent' where order_number = 'SA-CM-1'; b := public.orders_copy_mark(); if a = b then raise exception 'a new state is not seen'; end if;
  insert into public.order_ratings(store_code, order_number, stars) values ('sa', 'SA-CM-1', 5); if b = public.orders_copy_mark() then raise exception 'a rating is not seen'; end if;
  perform public.backup_note('full', 1); perform public.backup_note('orders', 0.1, 'x'); if (select mark from public.backup_runs order by id desc limit 1) <> 'x' then raise exception 'note'; end if;
  set local role anon;
  begin perform public.orders_copy_mark(); raise exception 'anon reads the mark'; exception when insufficient_privilege then null; end;
  begin perform public.backup_note('orders', 1, 'x'); raise exception 'anon writes a note'; exception when insufficient_privilege then null; end;
  reset role; raise notice 'PASSED order copy daily';
end $$;
rollback;
