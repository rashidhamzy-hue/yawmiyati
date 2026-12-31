-- The customer record (20270119090000): one row per store and phone code, closed boxes only, kept only beside a real order, closed to every visitor. Invented people. Rolled back.
begin;
insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, region)
values ('sa', 'SA-9100001', gen_random_uuid(), 'received', 'allow', 9000, 1000, 10000, '[]', repeat('a', 64), repeat('1', 64), 'Riyadh'),
       ('sa', 'SA-9100002', gen_random_uuid(), 'sent', 'allow', 9000, 1000, 10000, '[]', repeat('a', 64), repeat('2', 64), 'Riyadh'),
       ('sa', 'SA-9100003', gen_random_uuid(), 'refused', 'refuse', 9000, 1000, 10000, '[]', repeat('b', 64), repeat('3', 64), 'Riyadh'),
       ('ae', 'AE-9100001', gen_random_uuid(), 'received', 'allow', 9000, 1000, 10000, '[]', repeat('a', 64), repeat('4', 64), 'Dubai');
do $$
declare box1 text := 'v1.0a1b2c3d.' || repeat('A', 16) || '.' || repeat('b', 60); box2 text := 'v1.0a1b2c3d.' || repeat('C', 16) || '.' || repeat('d', 60); r record; v text; t timestamptz := now() - interval '3 days';
begin
  -- Only beside an order that exists under this very phone, and never beside a refused one.
  if public.customer_record_keep('sa', repeat('a', 64), 'SA-9199999', box1)->>'why' <> 'no_order' then raise exception 'kept without an order'; end if;
  if public.customer_record_keep('sa', repeat('c', 64), 'SA-9100001', box1)->>'why' <> 'no_order' then raise exception 'kept under another phone'; end if;
  if public.customer_record_keep('sa', repeat('b', 64), 'SA-9100003', box1)->>'why' <> 'no_order' then raise exception 'kept for a refused order'; end if;
  if public.customer_record_keep('ae', repeat('a', 64), 'SA-9100001', box1)->>'why' <> 'no_order' then raise exception 'kept in another store'; end if;
  if exists (select 1 from public.customer_records) then raise exception 'a refused keep wrote something'; end if;
  -- Two orders of one phone are one customer; the newest details stand, the first day stays.
  if public.customer_record_keep('sa', repeat('a', 64), 'SA-9100001', box1, p_now => t)->>'kept' <> 'true' then raise exception 'first keep'; end if;
  if public.customer_record_keep('sa', repeat('a', 64), 'SA-9100002', box2)->>'kept' <> 'true' then raise exception 'second keep'; end if;
  select * into r from public.customer_records c where c.store_code = 'sa';
  if (select count(*) from public.customer_records) <> 1 or r.service_box <> box2 or r.first_order_at <> t or r.last_order_at <= t then raise exception 'one customer, newest details: %', r; end if;
  -- The same phone in another store is another customer.
  perform public.customer_record_keep('ae', repeat('a', 64), 'AE-9100001', box1);
  if (select count(*) from public.customer_records) <> 2 or (select count(distinct c.id) from public.customer_records c) <> 2 then raise exception 'each store on its own'; end if;
  -- The database takes closed boxes only: a name, a number or an address in plain words is refused.
  foreach v in array array['Noura Test', '+966512345678', '{"name":"x"}', 'v1.zz.short.x', 'v1.0a1b2c3d.' || repeat('A', 16) || '. plain words'] loop
    begin update public.customer_records set service_box = v where store_code = 'sa'; raise exception 'plain words were taken: %', v; exception when check_violation then null; end;
  end loop;
  begin insert into public.customer_records(store_code, phone_hash) values ('sa', '966512345678'); raise exception 'a raw phone was taken as the key'; exception when check_violation then null; end;
  -- Closed to a visitor, to a signed-in stranger and to the website's keys; the old plain list is gone.
  if has_table_privilege('anon', 'public.customer_records', 'select,insert,update,delete') or has_table_privilege('authenticated', 'public.customer_records', 'select,insert,update,delete')
     or has_function_privilege('anon', 'public.customer_record_keep(text,text,text,text,text,jsonb,timestamptz)', 'execute') or has_function_privilege('authenticated', 'public.customer_record_keep(text,text,text,text,text,jsonb,timestamptz)', 'execute')
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.customer_records'::regclass) then raise exception 'the record is open to visitors'; end if;
  if to_regclass('public.customers') is not null or exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'orders' and c.column_name = 'customer_id') then raise exception 'the old list is still there'; end if;
  -- No column of the record can hold a name, a phone or an address outside a box.
  if exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'customer_records' and c.column_name ~ 'name|phone$|address|city|region|email') then raise exception 'a plain column'; end if;
end $$;
rollback;
