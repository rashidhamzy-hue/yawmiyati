-- Personal data of orders finished more than 180 days ago: off changes nothing; on clears exactly the old finished ones and keeps every figure. Rolled back.
begin;
insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, closed_at, delivered_at, total_minor, delivery_minor, items, source, campaign, paid_click, phone_hash, profit_minor, reason, reason_bucket)
values ('sa', 9001, 'T1', 'delivered', now() - interval '200 days', now() - interval '190 days', now() - interval '190 days', now() - interval '190 days', 10000, 1000, '[{"sku":"A","quantity":1,"total_minor":9000}]', 'facebook', 'c1', 'fbclid', repeat('a', 64), 100, null, null),
       ('sa', 9002, 'T2', 'refused', now() - interval '200 days', now() - interval '181 days', now() - interval '181 days', null, 20000, 1000, '[]', null, null, null, repeat('b', 64), null, 'words of a person', 'changed_mind'),
       ('sa', 9003, 'T3', 'delivered', now() - interval '200 days', now() - interval '179 days', now() - interval '179 days', now() - interval '179 days', 30000, 1000, '[]', null, null, null, repeat('c', 64), 100, null, null),
       ('sa', 9004, 'T4', 'shipped', now() - interval '300 days', now() - interval '290 days', null, null, 40000, 1000, '[]', null, null, null, repeat('d', 64), 100, null, null),
       ('ae', 9001, 'T1', 'delivered', now() - interval '200 days', now() - interval '190 days', now() - interval '190 days', now() - interval '190 days', 50000, 1000, '[]', null, null, null, repeat('a', 64), 100, null, null);
insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, source, connector_order_id, region, created_at)
values ('sa', 'Y1', gen_random_uuid(), 'sent', 'allow', 9000, 1000, 10000, '[{"sku":"A"}]', repeat('a', 64), repeat('1', 64), '{"source":"facebook","campaign":"c1","fbclid":"person"}', 9001, 'Riyadh', now() - interval '200 days'),
       ('sa', 'Y3', gen_random_uuid(), 'sent', 'allow', 9000, 1000, 10000, '[]', repeat('c', 64), repeat('1', 64), '{}', 9003, 'Riyadh', now() - interval '200 days'),
       ('sa', 'Y5', gen_random_uuid(), 'failed', 'allow', 9000, 1000, 10000, '[]', repeat('e', 64), repeat('1', 64), '{}', null, 'Jeddah', now() - interval '190 days');
insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, summary, status) values ('sa', 'Y1', repeat('a', 64), '{large_order}', '{"region":"Riyadh"}', 'released');
insert into public.customer_risk(phone_hash, note, updated_at) values (repeat('b', 64), 'a friend', now() - interval '185 days'), (repeat('c', 64), 'keep', now() - interval '185 days');
insert into public.customers(store_code, id, phone_e164, display_name, created_at) values ('sa', '99999999-0000-4000-8000-000000000001', '+966500000001', 'A Person', now() - interval '200 days');
do $$ declare v jsonb; b text; a text; begin
  if (select r.enabled from public.customer_data_rule r) then raise exception 'the switch must start off'; end if;
  -- Off: nothing is due and nothing changes, even when asked.
  if public.customer_data_due('sa') <> '{}' then raise exception 'off, but orders are due'; end if;
  select md5(string_agg(o::text, '' order by o.store_code, o.woo_order_id)) into b from public.order_tracking o;
  if public.customer_data_forget('sa', '{9001,9002}') <> '{"off": true}' then raise exception 'off, but it worked'; end if;
  select md5(string_agg(o::text, '' order by o.store_code, o.woo_order_id)) into a from public.order_tracking o;
  if a <> b or (select c.display_name from public.customers c where c.id = '99999999-0000-4000-8000-000000000001') is null then raise exception 'off, but something changed'; end if;

  update public.customer_data_rule set enabled = true where true;
  if public.customer_data_due('sa') <> '{9001,9002}' then raise exception 'due: %', public.customer_data_due('sa'); end if;
  if public.customer_data_due('ae') <> '{9001}' then raise exception 'each store on its own'; end if;
  -- The site cleared 9001 only; the caller also claims two that are not due. 9002 stays due, the others are left alone.
  v := public.customer_data_forget('sa', '{9001,9003,9004}');
  if v <> '{"orders":1,"attempts":1,"accounts":1}' then raise exception 'cleared: %', v; end if;
  if exists (select 1 from public.order_tracking o where (o.store_code, o.woo_order_id) = ('sa', 9001) and (o.phone_hash is not null or o.paid_click is not null or o.personal_removed_at is null)) then raise exception 'T1 not cleared'; end if;
  -- Every figure stays.
  if not exists (select 1 from public.order_tracking o where (o.store_code, o.woo_order_id) = ('sa', 9001) and o.total_minor = 10000 and o.delivery_minor = 1000 and o.profit_minor = 100 and o.status = 'delivered'
       and o.items->0->>'sku' = 'A' and o.source = 'facebook' and o.campaign = 'c1' and o.closed_at is not null) then raise exception 'a figure was lost'; end if;
  if exists (select 1 from public.store_orders o where o.order_number in ('Y1', 'Y5') and (o.phone_hash in (repeat('a', 64), repeat('e', 64)) or o.basket_hash = repeat('1', 64) or o.region is not null or o.source ? 'fbclid' or o.total_minor <> 10000 or o.personal_removed_at is null)) then raise exception 'our own order row'; end if;
  if (select o.source->>'campaign' from public.store_orders o where o.order_number = 'Y1') is distinct from 'c1' then raise exception 'the campaign figure was lost'; end if;
  if not exists (select 1 from public.store_orders o where o.order_number = 'Y3' and o.phone_hash = repeat('c', 64) and o.region = 'Riyadh') then raise exception 'a younger order was touched'; end if;
  if exists (select 1 from public.order_quality_queue q where q.order_ref = 'Y1' and (q.phone_hash = repeat('a', 64) or q.summary <> '{}')) then raise exception 'held order'; end if;
  if exists (select 1 from public.customers c where c.id = '99999999-0000-4000-8000-000000000001' and (c.display_name is not null or c.phone_e164 = '+966500000001')) then raise exception 'account'; end if;
  if (select count(*) from public.customer_risk c where c.phone_hash in (repeat('b', 64), repeat('c', 64))) <> 2 then raise exception 'a note went while its order is still known'; end if;
  if public.customer_data_due('sa') <> '{9002}' then raise exception 'the order the site did not clear must stay due'; end if;
  if not exists (select 1 from public.order_tracking o where (o.store_code, o.woo_order_id) = ('ae', 9001) and o.phone_hash is not null) then raise exception 'another store was touched'; end if;
  -- The next night the site answers for it too; then the customer's note goes as well, and a third run finds nothing.
  if (public.customer_data_forget('sa', '{9002}')->>'orders')::integer <> 1 then raise exception 'T2'; end if;
  if exists (select 1 from public.customer_risk c where c.phone_hash = repeat('b', 64)) or not exists (select 1 from public.customer_risk c where c.phone_hash = repeat('c', 64)) then raise exception 'the note'; end if;
  if (select o.reason from public.order_tracking o where (o.store_code, o.woo_order_id) = ('sa', 9002)) is not null or (select o.reason_bucket from public.order_tracking o where (o.store_code, o.woo_order_id) = ('sa', 9002)) <> 'changed_mind' then raise exception 'free text goes, the kind of reason stays'; end if;
  if public.customer_data_forget('sa', '{9001,9002}') <> '{"orders":0,"attempts":0,"accounts":0}' then raise exception 'a second run must do nothing'; end if;
  -- The nightly read of the order site brings a cleared order back with an empty phone: it stays cleared.
  perform public.order_tracking_upsert('sa', '[{"woo_order_id":9001,"order_number":"T1","status":"delivered","placed_at":"2026-01-01T00:00:00Z","modified_at":"2026-12-28T00:00:00Z","total_minor":10000,"delivery_minor":1000,"items":[],"source":{},"phone_hash":null}]');
  if (select o.phone_hash from public.order_tracking o where (o.store_code, o.woo_order_id) = ('sa', 9001)) is not null or public.customer_data_due('sa') <> '{}' then raise exception 'came back'; end if;
end $$;
do $$ begin
  if has_function_privilege('anon', 'public.customer_data_forget(text,bigint[],timestamptz)', 'execute') or has_function_privilege('authenticated', 'public.customer_data_due(text,integer,timestamptz)', 'execute')
     or has_table_privilege('authenticated', 'public.customer_data_log', 'select') then raise exception 'closed to visitors'; end if;
end $$;
rollback;
