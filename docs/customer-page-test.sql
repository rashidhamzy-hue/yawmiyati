-- The customer page (20270120100000): only the signed-in owner, one customer at a time, every look written down, no list. Invented people. Rolled back.
begin;
insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, region, connector_order_id, created_at)
values ('sa', 'SA-9500001', gen_random_uuid(), 'sent', 'allow', 9000, 1000, 10000, '[{"sku":"A","quantity":2}]', repeat('a', 64), repeat('1', 64), 'Riyadh', 950001, now() - interval '40 days'),
       ('sa', 'SA-9500002', gen_random_uuid(), 'sent', 'allow', 9000, 1000, 10000, '[{"sku":"A","quantity":1}]', repeat('a', 64), repeat('2', 64), 'Riyadh', 950002, now() - interval '20 days'),
       ('sa', 'SA-9500003', gen_random_uuid(), 'sent', 'allow', 9000, 1000, 10000, '[{"sku":"B","quantity":1}]', repeat('b', 64), repeat('3', 64), 'Jeddah', 950003, now() - interval '20 days');
insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, closed_at, phone_hash)
values ('sa', 950001, '950001', 'refused', now() - interval '40 days', now() - interval '35 days', now() - interval '35 days', repeat('a', 64)),
       ('sa', 950002, '950002', 'refused', now() - interval '20 days', now() - interval '15 days', now() - interval '15 days', repeat('a', 64)),
       ('sa', 950003, '950003', 'delivered', now() - interval '20 days', now() - interval '15 days', now() - interval '15 days', repeat('b', 64));
do $$
declare u uuid; box text := 'v1.0a1b2c3d.' || repeat('A', 16) || '.' || repeat('b', 60); note text := 'v1.0a1b2c3d.' || repeat('N', 16) || '.' || repeat('n', 30);
  a text := repeat('a', 64); b text := repeat('b', 64); v jsonb; i integer; id_a uuid; looks integer;
begin
  perform public.customer_record_keep('sa', a, 'SA-9500001', box, null, '[{"kind":"offers","version":1,"wording":"I agree to receive offers by message, version one."}]', now() - interval '40 days');
  perform public.customer_record_keep('sa', b, 'SA-9500003', box, null, '[]', now() - interval '20 days');
  insert into public.support_cases(number, store_code, kind, source, order_number, opened_at, due_at)
    select 'SA-C950001', 'sa', (select kind from public.support_rules order by kind limit 1), 'customer', 'SA-9500002', now(), now() + interval '1 day';

  -- Signed out, and a signed-in stranger who is no owner: nothing, and nothing is written as a look.
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin perform public.owner_customer('sa', a); raise exception 'a signed-out browser read a customer'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  begin perform public.owner_customer('sa', a); raise exception 'a stranger read a customer'; exception when insufficient_privilege then null; end;
  begin perform public.owner_customer('sa', null, 'SA-9500001'); raise exception 'a stranger read a customer by a stolen order number'; exception when insufficient_privilege then null; end;
  begin perform public.owner_customer_note('sa', (select r.id from public.customer_records r where r.phone_hash = a), note); raise exception 'a stranger wrote a note'; exception when insufficient_privilege then null; end;
  if exists (select 1 from public.owner_channel_log l where l.what like 'Customer:%') then raise exception 'a refused look was written as a look'; end if;
  if has_function_privilege('anon', 'public.owner_customer(text,text,text)', 'execute') or has_function_privilege('anon', 'public.owner_customer_note(text,uuid,text)', 'execute')
     or has_table_privilege('authenticated', 'public.customer_records', 'select') or has_table_privilege('anon', 'public.customer_records', 'select') then raise exception 'open to visitors'; end if;

  -- The owner, by phone: her sealed details, her two orders with their state, two refused parcels in 90 days, the open case, her tick. Nobody else's.
  select user_id into u from public.dashboard_members group by user_id having count(*) = 5 limit 1;
  perform set_config('request.jwt.claim.sub', u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
  v := public.owner_customer('sa', a);
  id_a := (v->'record'->>'id')::uuid;
  if (v->>'found')::boolean is not true or v->'record'->>'box' <> box or jsonb_array_length(v->'orders') <> 2 or (v->>'refused_90d')::integer <> 2 or jsonb_array_length(v->'cases') <> 1 or v->'cases'->0->>'number' <> 'SA-C950001'
     or jsonb_array_length(v->'ticks') <> 1 or v->'orders'->0->>'order' <> 'SA-9500002' or v->'orders'->0->>'state' <> 'refused' or (v->'orders'->1->>'pieces')::integer <> 2 then raise exception 'by phone: %', v; end if;
  if v::text like '%SA-9500003%' or v::text like '%' || b || '%' then raise exception 'another customer is in the answer'; end if;
  -- By order number: the same customer. An order of the other customer: her, not the first.
  if (public.owner_customer('sa', null, 'SA-9500001')->'record'->>'id')::uuid <> id_a then raise exception 'by order number'; end if;
  if (public.owner_customer('sa', null, 'SA-9500003')->'record'->>'id')::uuid = id_a then raise exception 'the wrong customer by order number'; end if;
  -- Nobody: "not found", and no way to ask for everybody.
  if public.owner_customer('sa', repeat('c', 64)) <> '{"found":false}' or public.owner_customer('sa', null, 'SA-9599999') <> '{"found":false}' or public.owner_customer('ae', a) <> '{"found":false}' then raise exception 'not found'; end if;
  begin perform public.owner_customer('sa'); raise exception 'a question for everybody'; exception when invalid_parameter_value then null; end;
  begin perform public.owner_customer('sa', a, 'SA-9500001'); raise exception 'two questions at once'; exception when invalid_parameter_value then null; end;
  begin perform public.owner_customer('sa', '%'); raise exception 'a pattern as a phone'; exception when invalid_parameter_value then null; end;
  if exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'owner_customer%' and p.proname not in ('owner_customer', 'owner_customer_note', 'owner_customer_reminders')) then raise exception 'a second way to read customers'; end if;
  -- owner_customer_reminders (31 Dec 2026) counts planned messages: figures only, checked in customer-reminders-test.sql.

  -- Every look is written down: who, when, how, found or not. Never the phone code, the order number or the customer.
  select count(*) into looks from public.owner_channel_log l where l.who = u and l.what like 'Customer: looked%';
  if looks <> 6 or (select count(*) from public.owner_channel_log l where l.what = 'Customer: looked by phone' and l.subject = 'found') <> 1 or (select count(*) from public.owner_channel_log l where l.what like 'Customer: looked%' and l.subject = 'not found') <> 3
     or exists (select 1 from public.owner_channel_log l where l.what like 'Customer:%' and (l.subject ~ '[0-9a-f]{16}' or l.subject like '%SA-%')) then raise exception 'the looks: %', looks; end if;

  -- The one note: sealed, written down as changed, never what it says. Plain words are refused. It goes when the record is emptied.
  if not public.owner_customer_note('sa', id_a, note) or public.owner_customer('sa', a)->'record'->>'note_box' <> note then raise exception 'the note'; end if;
  begin perform public.owner_customer_note('sa', id_a, 'refuses every parcel'); raise exception 'a note in plain words'; exception when check_violation then null; end;
  if public.owner_customer_note('sa', gen_random_uuid(), note) or public.owner_customer_note('ae', id_a, note) then raise exception 'a note on nobody'; end if;
  if (select count(*) from public.owner_channel_log l where l.what = 'Customer: note changed' and l.subject = 'written') <> 1 then raise exception 'the note was not written down'; end if;
  perform public.customer_record_empty('sa', a, 'deleted');
  if (select r.note_box from public.customer_records r where r.phone_hash = a) is not null then raise exception 'the note outlived the record'; end if;
  begin
    update public.customer_records r set note_box = note where r.phone_hash = a;
    if (select r.note_box from public.customer_records r where r.phone_hash = a) is not null then raise exception 'a note on an emptied record'; end if;
  end;
  -- After the emptying the page still shows her orders and refused parcels (figures), with no details.
  v := public.owner_customer('sa', a);
  if (v->>'found')::boolean is not true or v->'record'->>'box' is not null or jsonb_array_length(v->'orders') <> 2 or (v->>'refused_90d')::integer <> 2 then raise exception 'after the emptying: %', v; end if;

  -- No download of all people: after 60 looks in an hour the next one is refused.
  for i in 1..52 loop perform public.owner_customer('sa', repeat('d', 64)); end loop;
  begin perform public.owner_customer('sa', a); raise exception 'no limit on looks'; exception when sqlstate 'PT429' then null; end;
end $$;
rollback;
