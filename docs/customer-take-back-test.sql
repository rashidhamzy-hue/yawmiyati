-- Taking it back (20270119110000): what we hold, each tick, deletion, with the order number and the phone. Invented people, moved clocks. Rolled back.
begin;
insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, region, connector_order_id, created_at)
values ('sa', 'SA-9300001', gen_random_uuid(), 'sent', 'allow', 9000, 1000, 10000, '[]', repeat('a', 64), repeat('1', 64), 'Riyadh', 930001, now() - interval '20 days'),   -- a: delivered
       ('sa', 'SA-9300002', gen_random_uuid(), 'sent', 'allow', 9000, 1000, 10000, '[]', repeat('b', 64), repeat('2', 64), 'Riyadh', 930002, now() - interval '2 days'),    -- b: on its way
       ('sa', 'SA-9300003', gen_random_uuid(), 'sent', 'allow', 9000, 1000, 10000, '[]', repeat('c', 64), repeat('3', 64), 'Jeddah', 930003, now() - interval '20 days'),   -- c: another customer
       ('sa', 'SA-9300004', gen_random_uuid(), 'refused', 'refuse', 9000, 1000, 10000, '[]', repeat('d', 64), repeat('4', 64), 'Jeddah', null, now() - interval '3 days');  -- d: an order the store refused
insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, closed_at, delivered_at, phone_hash)
values ('sa', 930001, '930001', 'delivered', now() - interval '20 days', now() - interval '15 days', now() - interval '15 days', now() - interval '15 days', repeat('a', 64)),
       ('sa', 930002, '930002', 'shipped', now() - interval '2 days', now() - interval '1 day', null, null, repeat('b', 64)),
       ('sa', 930003, '930003', 'delivered', now() - interval '20 days', now() - interval '15 days', now() - interval '15 days', now() - interval '15 days', repeat('c', 64));
do $$
declare box text := 'v1.0a1b2c3d.' || repeat('A', 16) || '.' || repeat('b', 60); mbox text := 'v1.0a1b2c3d.' || repeat('M', 16) || '.' || repeat('m', 40);
  a text := repeat('a', 64); b text := repeat('b', 64); c text := repeat('c', 64); d text := repeat('d', 64); who text := repeat('9', 64); other text := repeat('8', 64);
  wo text := 'I agree to receive offers by message, version one.'; wa text := 'I agree to a hashed list for ads, version one.';
  two jsonb; v jsonb; t0 timestamptz := now() - interval '20 days'; i integer;
begin
  two := jsonb_build_array(jsonb_build_object('kind', 'offers', 'version', 1, 'wording', wo), jsonb_build_object('kind', 'ads', 'version', 1, 'wording', wa));
  perform public.customer_record_keep('sa', a, 'SA-9300001', box, mbox, two, t0);
  perform public.customer_record_keep('sa', b, 'SA-9300002', box, mbox, two, now() - interval '2 days');
  perform public.customer_record_keep('sa', c, 'SA-9300003', box, mbox, two, t0);
  insert into public.order_copies(store_code, order_number, box, delete_after) values ('sa', 'SA-9300001', box, now() + interval '7 days');

  -- A stranger with a stolen order number and the wrong phone, another customer with her own phone, a refused order: one answer, nothing changed.
  if public.customer_take_back('sa', 'SA-9300001', repeat('e', 64), who, 'what')->>'result' <> 'not_found' then raise exception 'a stolen order number opened something'; end if;
  if public.customer_take_back('sa', 'SA-9300001', c, who, 'delete')->>'result' <> 'not_found' then raise exception 'another customer deleted her'; end if;
  if public.customer_take_back('sa', 'SA-9300004', d, who, 'what')->>'result' <> 'not_found' then raise exception 'a refused order opened something'; end if;
  if public.customer_take_back('ae', 'SA-9300001', a, who, 'what')->>'result' <> 'not_found' then raise exception 'another store opened it'; end if;
  if public.customer_take_back('sa', 'nonsense', a, who, 'what')->>'result' <> 'not_found' then raise exception 'a number that cannot be right'; end if;
  begin perform public.customer_take_back('sa', 'SA-9300001', a, who, 'everything'); raise exception 'an unknown request'; exception when invalid_parameter_value then null; end;
  if (select count(*) from public.customer_consents k where k.phone_hash = a and k.ended_at is null) <> 2 or (select r.service_box from public.customer_records r where r.phone_hash = a) is null then raise exception 'a wrong try changed something'; end if;

  -- What we hold: kinds and dates, the ticks with their sentences, never a value.
  v := public.customer_take_back('sa', 'SA-9300001', a, other, 'what');
  if v->>'result' <> 'done' or (v->'held'->>'details')::boolean is not true or (v->'held'->>'marketing_phone')::boolean is not true or (v->'held'->>'orders')::integer <> 1 or (v->'held'->>'under_way')::integer <> 0
     or jsonb_array_length(v->'ticks') <> 2 or v->'ticks'->0->>'wording' <> wa or v->'ticks'->1->>'wording' <> wo then raise exception 'what we hold: %', v; end if;
  if v::text like '%' || box || '%' or v::text like '%' || mbox || '%' or v::text like '%' || a || '%' then raise exception 'the answer carries a box or a hash'; end if;

  -- One tick back: it ends now, the other stands, the marketing phone stays for it. The second: the marketing phone goes.
  v := public.customer_take_back('sa', 'SA-9300001', a, other, 'stop_offers');
  if v->>'result' <> 'done' or jsonb_array_length(v->'ticks') <> 1 or v->'ticks'->0->>'kind' <> 'ads' or (v->'held'->>'marketing_phone')::boolean is not true then raise exception 'offers taken back: %', v; end if;
  if not exists (select 1 from public.customer_consents k where k.phone_hash = a and k.kind = 'offers' and k.ended_why = 'withdrawn' and k.ended_at is not null) then raise exception 'the tick did not end'; end if;
  if public.customer_take_back('sa', 'SA-9300001', a, other, 'stop_offers')->>'result' <> 'nothing' then raise exception 'taking back twice'; end if;
  v := public.customer_take_back('sa', 'SA-9300001', a, other, 'stop_ads');
  if v->>'result' <> 'done' or jsonb_array_length(v->'ticks') <> 0 or (v->'held'->>'marketing_phone')::boolean is not false or (v->'held'->>'details')::boolean is not true then raise exception 'ads taken back: %', v; end if;
  if (select count(*) from public.customer_consents k where k.phone_hash = c and k.ended_at is null) <> 2 then raise exception 'another customer lost her ticks'; end if;

  -- Deletion with no order under way: emptied now, the order's figures stay.
  v := public.customer_take_back('sa', 'SA-9300001', a, other, 'delete');
  if v->>'result' <> 'done' or (v->'held'->>'details')::boolean is not false or v->'held'->>'emptied_at' is null then raise exception 'deletion: %', v; end if;
  if (select r.service_box is not null or r.marketing_box is not null or r.delete_asked_at is null from public.customer_records r where r.phone_hash = a) then raise exception 'the record was not emptied'; end if;
  if exists (select 1 from public.order_copies k where k.order_number = 'SA-9300001') then raise exception 'her safe copy stayed'; end if;
  if (select s.total_minor from public.store_orders s where s.order_number = 'SA-9300001') <> 10000 then raise exception 'the figures of the order went'; end if;
  -- A tick is still found by its order after the record is empty: taking back works later too.
  if public.customer_take_back('sa', 'SA-9300001', a, other, 'what')->>'result' <> 'done' then raise exception 'not found after deletion'; end if;

  -- Deletion with an order under way: the ticks end today, the delivery details wait, she is told so.
  v := public.customer_take_back('sa', 'SA-9300002', b, other, 'delete');
  if v->>'result' <> 'waiting' or (v->'held'->>'details')::boolean is not true or (v->'held'->>'marketing_phone')::boolean is not false or (v->'held'->>'under_way')::integer <> 1 or jsonb_array_length(v->'ticks') <> 0 then raise exception 'deletion under way: %', v; end if;
  if (select count(*) from public.customer_consents k where k.phone_hash = b and k.ended_why = 'deleted') <> 2 then raise exception 'ticks of a waiting deletion'; end if;
  -- That night nothing is emptied; the night after delivery it is.
  if public.customer_deletions_finish('sa') <> 0 then raise exception 'emptied while the order was on its way'; end if;
  update public.order_tracking t set status = 'delivered', delivered_at = now(), closed_at = now() where t.woo_order_id = 930002;
  if public.customer_deletions_finish('sa', 50, now() + interval '1 day') <> 1 then raise exception 'the waiting deletion was not finished'; end if;
  if (select r.service_box is not null from public.customer_records r where r.phone_hash = b) then raise exception 'the waiting record was not emptied'; end if;
  if public.customer_deletions_finish('sa', 50, now() + interval '2 days') <> 0 then raise exception 'emptied twice'; end if;
  -- An order placed after a finished request is a new record: the old request does not empty it.
  insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, region, connector_order_id, created_at)
  values ('sa', 'SA-9300005', gen_random_uuid(), 'sent', 'allow', 9000, 1000, 10000, '[]', a, repeat('5', 64), 'Riyadh', 930005, now() + interval '30 days');
  insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, closed_at, delivered_at, phone_hash)
  values ('sa', 930005, '930005', 'delivered', now() + interval '30 days', now() + interval '33 days', now() + interval '33 days', now() + interval '33 days', a);
  perform public.customer_record_keep('sa', a, 'SA-9300005', box, null, '[]', now() + interval '30 days');
  if public.customer_deletions_finish('sa', 50, now() + interval '40 days') <> 0 or (select r.service_box is null from public.customer_records r where r.phone_hash = a) then raise exception 'an old request emptied a new order''s record'; end if;

  -- The log names nobody.
  if (select count(*) from public.customer_request_log l where l.store_code = 'sa') < 8 or exists (select 1 from information_schema.columns where table_name = 'customer_request_log' and column_name in ('phone_hash', 'order_number')) then raise exception 'the request log'; end if;

  -- Guessing is counted with the order look-up: after forty wrong phones on one order number, from many callers, the answer is "limited", also for the right one.
  for i in 1..40 loop perform public.customer_take_back('sa', 'SA-9300003', md5(i::text) || md5(i::text), md5('caller' || i) || md5('caller' || i), 'what'); end loop;
  if public.customer_take_back('sa', 'SA-9300003', c, other, 'delete')->>'result' <> 'limited' then raise exception 'no limit on guessing'; end if;
  if (select count(*) from public.customer_consents k where k.phone_hash = c and k.ended_at is null) <> 2 then raise exception 'a limited try changed something'; end if;

  -- Closed to every visitor.
  if has_function_privilege('anon', 'public.customer_take_back(text,text,text,text,text,timestamptz)', 'execute') or has_function_privilege('authenticated', 'public.customer_take_back(text,text,text,text,text,timestamptz)', 'execute')
     or has_function_privilege('anon', 'public.customer_record_empty(text,text,text,timestamptz)', 'execute') or has_function_privilege('authenticated', 'public.customer_deletions_finish(text,integer,timestamptz)', 'execute')
     or has_table_privilege('anon', 'public.customer_request_log', 'select') or has_table_privilege('authenticated', 'public.customer_request_log', 'select') then raise exception 'open to visitors'; end if;
end $$;
rollback;
