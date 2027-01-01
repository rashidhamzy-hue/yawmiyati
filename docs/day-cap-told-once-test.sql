-- Rollback-only test for 20270129110000_day_cap_told_once.sql: thirty orders above the cap are one group, an order held for another reason keeps its own message, and the cap is
-- told when it is near and when it is reached. The whole hour: scripts/launch-hour-sim.ts.
begin;
do $$
declare u uuid := gen_random_uuid(); noon timestamptz := date_trunc('day', now()) + interval '12 hours'; n integer; m integer;
begin
  insert into auth.users(id) values (u); insert into public.dashboard_members(store_code, user_id) values ('ae', u);
  update public.owner_channel set tg_user = 7, tg_chat = 7, linked_by = u, linked_at = noon - interval '1 day' where true;
  delete from public.owner_channel_outbox where true; delete from public.order_quality_queue where true; delete from public.owner_channel_orders where true;
  insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, created_at) select 'ae', 'AE-66' || lpad(g::text, 5, '0'), lpad(g::text, 64, 'a'), '{day_cap}', noon - interval '5 minutes' from generate_series(1, 30) g;
  insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, created_at) values ('ae', 'AE-6700001', repeat('b', 64), '{unreal_name}', noon - interval '5 minutes'), ('ae', 'AE-6700002', repeat('c', 64), '{day_cap,unreal_name}', noon - interval '5 minutes');
  perform public.owner_channel_collect_orders(noon); perform public.owner_channel_collect_orders(noon + interval '61 minutes');
  select count(*) filter (where kind = 'order_held'), count(*) filter (where kind = 'orders_held') into n, m from public.owner_channel_outbox; if n <> 2 or m <> 1 then raise exception '% single messages, % groups', n, m; end if;
  -- After the group of thirty, a new suspicious order still has its own message.
  insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, created_at) values ('ae', 'AE-6700003', repeat('d', 64), '{unreal_name}', noon + interval '70 minutes');
  perform public.owner_channel_collect_orders(noon + interval '71 minutes'); select count(*) into n from public.owner_channel_outbox where kind = 'order_held'; if n <> 3 then raise exception 'a suspicious order is lost in the group: %', n; end if;

  alter table public.stores disable trigger user; update public.stores set checkout_enabled = (code = 'ae') where true; alter table public.stores enable trigger user; update public.store_opening set opened_as = 'customers' where store_code = 'ae';
  delete from public.store_orders where store_code = 'ae'; update public.store_day_caps set per_day = 10 where store_code = 'ae';
  for n in 1..12 loop
    insert into public.store_orders(event_id, store_code, order_number, status, gate_action, phone_hash, subtotal_minor, delivery_minor, total_minor, items, basket_hash, region) values (gen_random_uuid(), 'ae', 'AE-68' || lpad(n::text, 5, '0'), 'sent', 'allow', lpad(n::text, 64, '5'), 100, 0, 100, '[]', repeat('1', 64), 'Riyadh');
    perform public.launch_tick(now());
  end loop;
  select count(*) filter (where payload->>'full' is null), count(*) filter (where payload->>'full' = 'true') into n, m from public.owner_channel_outbox where kind = 'day_cap'; if n <> 1 or m <> 1 then raise exception 'near the cap told % times, reached % times', n, m; end if;
end $$;
rollback;
