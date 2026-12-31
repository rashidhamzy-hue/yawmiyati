-- Emptying the customer record (20270120090000): 180 days, 24 months, deletions, with moved clocks. Invented people. Rolled back.
begin;
insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, region, connector_order_id, created_at)
select 'sa', 'SA-940000' || x.n, gen_random_uuid(), 'sent', 'allow', 9000, 1000, 10000, '[{"sku":"A","quantity":1}]', repeat(x.who, 64), repeat(x.n::text, 64), 'Riyadh', 940000 + x.n, now() - make_interval(days => x.age)
  from (values (1, 'a', 205), (2, 'b', 35), (3, 'c', 205), (4, 'c', 35), (5, 'd', 15), (6, 'e', 15)) x(n, who, age);
insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, closed_at, delivered_at, phone_hash, items, total_minor)
select 'sa', 940000 + x.n, (940000 + x.n)::text, x.status, now() - make_interval(days => x.age), now() - make_interval(days => x.age - 5), now() - make_interval(days => x.age - 5),
       case when x.status = 'delivered' then now() - make_interval(days => x.age - 5) end, repeat(x.who, 64), '[{"sku":"A","quantity":1}]', 10000
  from (values (1, 'a', 205, 'delivered'), (2, 'b', 35, 'delivered'), (3, 'c', 205, 'delivered'), (4, 'c', 35, 'delivered'), (5, 'd', 15, 'delivered'), (6, 'e', 15, 'refused')) x(n, who, age, status);
do $$
declare box text := 'v1.0a1b2c3d.' || repeat('A', 16) || '.' || repeat('b', 60); mbox text := 'v1.0a1b2c3d.' || repeat('M', 16) || '.' || repeat('m', 40);
  a text := repeat('a', 64); b text := repeat('b', 64); c text := repeat('c', 64); d text := repeat('d', 64); e text := repeat('e', 64); who text := repeat('9', 64);
  two jsonb := '[{"kind":"offers","version":1,"wording":"I agree to receive offers by message, version one."},{"kind":"ads","version":1,"wording":"I agree to a hashed list for ads, version one."}]';
  v jsonb; figures text; figures2 text; due bigint[];
begin
  perform public.customer_record_keep('sa', a, 'SA-9400001', box, mbox, two, now() - interval '205 days');
  perform public.customer_record_keep('sa', b, 'SA-9400002', box, mbox, two, now() - interval '35 days');
  perform public.customer_record_keep('sa', c, 'SA-9400003', box, null, '[]', now() - interval '205 days');
  perform public.customer_record_keep('sa', c, 'SA-9400004', box, null, '[]', now() - interval '35 days');
  perform public.customer_record_keep('sa', d, 'SA-9400005', box, mbox, two, now() - interval '15 days');
  perform public.customer_record_keep('sa', e, 'SA-9400006', box, null, '[]', now() - interval '15 days');
  select md5(string_agg(o.woo_order_id || o.status || o.items::text || o.total_minor || o.placed_at::text, ',' order by o.woo_order_id)) into figures from public.order_tracking o where o.woo_order_id between 940001 and 940006;
  select md5(string_agg(o.order_number || o.status || o.items::text || o.total_minor || o.subtotal_minor || o.created_at::text || coalesce(o.connector_order_id::text, ''), ',' order by o.order_number)) into figures2 from public.store_orders o where o.order_number like 'SA-940000%';

  -- The switch is off: nothing is due, nothing is emptied by age. The nightly step finds nothing either.
  if cardinality(public.customer_data_due('sa')) <> 0 or public.customer_data_forget('sa', array[940001::bigint]) <> '{"off":true}' then raise exception 'something happened while the switch was off'; end if;
  v := public.customer_records_night('sa');
  if v <> '{"deletions":0,"marketing":0,"records":0}' or (select count(*) from public.customer_records r where r.service_box is not null and r.phone_hash in (a, b, c, d, e)) <> 5 then raise exception 'a quiet night changed something: %', v; end if;

  -- A deletion asked today for a delivered order and for a refused parcel: both records are emptied today, switch or no switch.
  if public.customer_take_back('sa', 'SA-9400005', d, who, 'delete')->>'result' <> 'done' or public.customer_take_back('sa', 'SA-9400006', e, who, 'delete')->>'result' <> 'done' then raise exception 'deletion'; end if;
  -- Her order rows wait for the order site's switch; so does the record's row, to say whose orders are due.
  v := public.customer_records_night('sa');
  if (v->>'records')::integer <> 0 or not exists (select 1 from public.customer_records r where r.phone_hash = d and r.service_box is null) then raise exception 'a deleted record went before its orders were cleared: %', v; end if;

  update public.customer_data_rule set enabled = true where one;
  -- Due now: the two orders older than 180 days, and the delivered order of the customer who asked. Not the refused parcel: its code stays 90 days.
  due := public.customer_data_due('sa');
  if due <> array[940001, 940003, 940005]::bigint[] then raise exception 'due: %', due; end if;
  -- The order site cleared them (in the real night: forget-customers.ts, first). Whatever the caller sends, only what is due is cleared.
  v := public.customer_data_forget('sa', array[940001, 940002, 940003, 940005, 940006]::bigint[]);
  if (v->>'orders')::integer <> 3 or (v->>'accounts')::integer <> 1 then raise exception 'forget: %', v; end if;
  -- a: every order cleared, so the sealed details are gone; her ticks stand (24 months), with the marketing copy of her phone.
  if (select r.service_box is not null or r.service_emptied_at is null or r.marketing_box is null from public.customer_records r where r.phone_hash = a) or (select count(*) from public.customer_consents t where t.phone_hash = a and t.ended_at is null) <> 2 then raise exception '180 days: a'; end if;
  -- b: 35 days old, untouched. c: one old order cleared, one young order left, so the record stays.
  if (select r.service_box is null from public.customer_records r where r.phone_hash = b) or (select r.service_box is null from public.customer_records r where r.phone_hash = c) then raise exception '180 days took a record that still has an order'; end if;
  if (select o.phone_hash from public.order_tracking o where o.woo_order_id = 940003) is not null or (select o.phone_hash from public.order_tracking o where o.woo_order_id = 940004) <> c then raise exception 'c: the wrong order was cleared'; end if;
  if (select o.phone_hash from public.order_tracking o where o.woo_order_id = 940006) <> e then raise exception 'the refused parcel lost its code before 90 days'; end if;
  -- The figures stay, without a person: no status, item, amount or date of any order was written.
  if figures <> (select md5(string_agg(o.woo_order_id || o.status || o.items::text || o.total_minor || o.placed_at::text, ',' order by o.woo_order_id)) from public.order_tracking o where o.woo_order_id between 940001 and 940006)
     or figures2 <> (select md5(string_agg(o.order_number || o.status || o.items::text || o.total_minor || o.subtotal_minor || o.created_at::text || coalesce(o.connector_order_id::text, ''), ',' order by o.order_number)) from public.store_orders o where o.order_number like 'SA-940000%')
     then raise exception 'an order''s figures were changed'; end if;
  if (select o.region from public.store_orders o where o.order_number = 'SA-9400001') is not null or (select o.phone_hash from public.store_orders o where o.order_number = 'SA-9400001') = a then raise exception 'the order row kept the person'; end if;

  -- That night: d's record holds nothing and stands for no order any more, so it is removed. e's waits for the refused parcel. a's stays for her ticks.
  v := public.customer_records_night('sa');
  if (v->>'records')::integer <> 1 or exists (select 1 from public.customer_records r where r.phone_hash = d) or not exists (select 1 from public.customer_records r where r.phone_hash = e) or not exists (select 1 from public.customer_records r where r.phone_hash = a) then raise exception 'the night after: %', v; end if;
  -- 91 days after the refusal the parcel is due, cleared, and e's record goes.
  due := public.customer_data_due('sa', 40, now() + interval '85 days');
  if not (940006 = any(due)) then raise exception 'the refused parcel is not due after 90 days: %', due; end if;
  perform public.customer_data_forget('sa', array[940006]::bigint[], now() + interval '85 days');
  perform public.customer_records_night('sa', 200, now() + interval '85 days');
  if exists (select 1 from public.customer_records r where r.phone_hash = e) then raise exception 'e''s record stayed'; end if;

  -- 24 months after her last order, less a day: a's ticks stand. A day later: both end as too old, the marketing copy goes, and the empty record with them.
  v := public.customer_records_night('sa', 200, (now() - interval '205 days') + interval '24 months' - interval '1 day');
  if (v->>'marketing')::integer <> 0 or (select count(*) from public.customer_consents t where t.phone_hash = a and t.ended_at is null) <> 2 then raise exception 'ticks ended before 24 months: %', v; end if;
  v := public.customer_records_night('sa', 200, (now() - interval '205 days') + interval '24 months' + interval '1 day');
  if (v->>'marketing')::integer <> 1 or (v->>'records')::integer <> 1 or exists (select 1 from public.customer_records r where r.phone_hash = a) or exists (select 1 from public.customer_consents t where t.phone_hash = a) then raise exception '24 months: %', v; end if;
  -- b ordered later: nothing of hers was touched by that night.
  if (select count(*) from public.customer_consents t where t.phone_hash = b and t.ended_at is null) <> 2 or (select r.marketing_box is null or r.service_box is null from public.customer_records r where r.phone_hash = b) then raise exception 'b was touched'; end if;
  -- A record nobody ever closes (an order the order site never finished) is emptied at twice the days whatever its orders say.
  update public.order_tracking o set status = 'shipped', closed_at = null, delivered_at = null where o.woo_order_id = 940002;
  perform public.customer_data_forget('sa', '{}', now() + interval '320 days');
  if (select r.service_box is null from public.customer_records r where r.phone_hash = b) then raise exception 'emptied before twice the days'; end if;
  perform public.customer_data_forget('sa', '{}', now() + interval '326 days');
  if (select r.service_box is not null from public.customer_records r where r.phone_hash = b) then raise exception 'never emptied'; end if;

  -- The log: counts by kind, no order number, no person.
  if not exists (select 1 from public.customer_data_log l where l.what = 'marketing') or not exists (select 1 from public.customer_data_log l where l.what = 'record') or not exists (select 1 from public.customer_data_log l where l.what = 'account')
     or (select count(*) from information_schema.columns k where k.table_schema = 'public' and k.table_name = 'customer_data_log') <> 5 then raise exception 'the log'; end if;
  -- Closed to every visitor, and it sends nothing: no function here reaches outside the database.
  if has_function_privilege('anon', 'public.customer_records_night(text,integer,timestamptz)', 'execute') or has_function_privilege('authenticated', 'public.customer_records_night(text,integer,timestamptz)', 'execute') then raise exception 'open to visitors'; end if;
  if exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('customer_records_night', 'customer_data_forget', 'customer_data_due', 'customer_deletions_finish', 'customer_record_empty', 'customer_take_back')
              and p.prosrc ~* 'http|pg_net|dblink|cron\.|pg_notify|taager|vault') then raise exception 'a clean-up function reaches outside the database'; end if;
end $$;
rollback;
