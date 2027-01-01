-- Message limits (20270118090000): a flood gives the owner a handful of messages, and no real customer in the middle of it is lost. Rollback only.
begin;
do $$
declare i int; r jsonb; v_case text; v_same text; n int; t timestamptz := date_trunc('day', now()) + interval '9 hours'; v_owner uuid; h text := repeat('a', 64); s text; v_real uuid := gen_random_uuid();
begin
  select user_id into v_owner from public.dashboard_members group by user_id having count(*) = 5 limit 1; perform set_config('request.jwt.claim.sub', v_owner::text, true);
  update public.owner_channel set tg_user = 7, tg_chat = 7, linked_by = v_owner, form_enabled = true where one;
  delete from public.owner_channel_outbox where true; delete from public.customer_messages where true; delete from public.support_cases where true;
  -- 1. One real customer writes seven times in a day: all kept, one case, nothing refused.
  for i in 1..7 loop r := public.customer_case_save('sa', gen_random_uuid(), 'رسالة رقم ' || i, '+966501234576', 'phone', null, 'damaged', 'home', 'person'); if r->>'state' <> 'saved' then raise exception '1: message % was %', i, r; end if;
    v_case := coalesce(v_case, r->>'case'); if r->>'case' <> v_case then raise exception '1: two cases'; end if; perform public.support_tick(t + i * interval '1 minute'); end loop;
  if (select count(*) from public.customer_messages m join public.support_cases c on c.id = m.case_id where c.number = v_case) <> 7 then raise exception '1: not all in the case'; end if;
  select count(*) into n from public.owner_channel_outbox where kind = 'case'; if n not between 1 and 4 then raise exception '1: % messages to the owner', n; end if;
  -- One person without end is stopped at last.
  for i in 8..30 loop r := public.customer_case_save('sa', gen_random_uuid(), 'رسالة رقم ' || i, '+966501234576', 'phone', null, 'damaged', 'home', 'person'); end loop;
  if r->>'state' <> 'limited' or (select count(*) from public.customer_messages) <> 15 then raise exception '1: no end: %', r; end if;

  -- 2. A machine behind one connection, a new number each time; a customer with a real order uses the same mobile network.
  delete from public.owner_channel_outbox where true;
  insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash) values ('sa', 'SA-1000009', gen_random_uuid(), 'sent', 'allow', 1, 1, 2, '[]', h, h);
  for i in 1..60 loop r := public.customer_case_save('sa', gen_random_uuid(), 'spam ' || i, '+96650100' || lpad(i::text, 4, '0'), 'phone', null, 'other', 'machine', 'm' || i);
    if i = 20 then s := public.customer_case_save('sa', v_real, 'المنتج وصل مكسورا', '+966509998887', 'phone', 'SA-1000009', 'damaged', 'machine', 'real', h)::text; end if; end loop;
  if r->>'state' <> 'limited' then raise exception '2: the machine goes on: %', r; end if;
  if s not like '%saved%' or (select quiet from public.customer_messages where id = v_real) then raise exception '2: the real customer: %', s; end if;
  for i in 1..90 loop perform public.support_tick(t + interval '1 hour' + i * interval '1 minute'); end loop;
  if not exists (select 1 from public.owner_channel_outbox o where o.kind = 'case' and o.message_id = v_real) then raise exception '2: the owner is not told of the real customer'; end if;
  select count(*) into n from public.owner_channel_outbox; if n > 9 then raise exception '2: % messages to the owner', n; end if;
  if (select count(*) from public.owner_channel_outbox where kind = 'cases_quiet') <> 1 then raise exception '2: the quiet ones are not told as one'; end if;

  -- 3. Many connections into one store: a customer of that evening is still kept, and the owner still gets few messages.
  delete from public.owner_channel_outbox where true;
  for i in 1..120 loop perform public.customer_case_save('ae', gen_random_uuid(), 'spam ' || i, '+97150100' || lpad(i::text, 4, '0'), 'phone', null, 'other', 'net' || i, 'n' || i); end loop;
  r := public.customer_case_save('ae', gen_random_uuid(), 'أين طلبي؟', '+971509998887', 'phone', null, 'late', 'own', 'real2'); if r->>'state' <> 'saved' then raise exception '3: refused: %', r; end if;
  if public.customer_case_save('om', gen_random_uuid(), 'أين طلبي؟', '+96890000000', 'phone', null, 'late', 'own2', 'real3')->>'state' <> 'saved' then raise exception '3: another store'; end if;
  for i in 1..60 loop perform public.support_tick(t + interval '4 hours' + i * interval '1 minute'); end loop;
  select count(*) into n from public.owner_channel_outbox; if n > 26 then raise exception '3: % messages in an hour', n; end if;
  if (select count(*) from public.support_cases where store_code = 'ae' and state <> 'closed') <> 121 then raise exception '3: not all kept'; end if;
  set local role anon; begin perform count(*) from public.message_limits; raise exception 'anon reads the limits'; exception when insufficient_privilege then null; end; reset role;

  -- 4. Three connections of one stranger, each up to its own end: they use only their usual share of the store's day, and a customer is still heard (20270130110000).
  delete from public.customer_messages where true; delete from public.support_cases where true;
  for i in 1..360 loop perform public.customer_case_save('eg', gen_random_uuid(), 'spam ' || i, '+2010' || lpad(i::text, 8, '0'), 'phone', null, 'other', 'stranger' || i % 4, 'p' || i); end loop;
  r := public.customer_case_save('eg', gen_random_uuid(), 'أين طلبي؟', '+201099998887', 'phone', null, 'late', 'own', 'real4');
  if r->>'state' <> 'saved' or (select m.quiet from public.customer_messages m where m.contact_hash = 'real4') then raise exception '4: one stranger used up the day: %', r; end if;
  raise notice 'PASSED message limits';
end $$;
rollback;
