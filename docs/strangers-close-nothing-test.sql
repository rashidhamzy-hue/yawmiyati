-- Rollback-only test for 20270129100000_strangers_close_nothing.sql: what a stranger can do with the public key closes no store and locks no customer out; a hidden store
-- comes back with ordering off.
begin;
do $$
declare u uuid := gen_random_uuid(); h text := repeat('ab', 32); c text := repeat('cd', 32); ev uuid := gen_random_uuid(); g integer; why text; r jsonb; f text;
begin
  insert into auth.users(id) values (u); insert into public.dashboard_members(store_code, user_id) values ('sa', u);
  update public.stores set catalog_release_enabled = true where code = 'sa'; update public.catalogue_pause set since = null where one; delete from public.owner_channel_problems where true;
  -- 1. A hundred made-up reports of page errors.
  for g in 1..100 loop perform public.public_error_note('sa'); end loop;
  insert into public.owner_channel_problems(key, kind, store_code, detail, bad, opened_at, seen_at) values ('store_errors:sa', 'store_errors', 'sa', '{}', 2, now(), now());
  insert into public.watch_state(kind, store_code, at, taken_at, ok) values ('pages', 'sa', now(), now(), true) on conflict (kind, store_code) do update set at = now(), ok = true, why = null;
  select l.why into why from public.launch_lines_now('sa') l where l.line = 'problems'; if why is not null then raise exception 'strangers made the gate red: %', why; end if;
  update public.watch_state set ok = false, why = 'down' where kind = 'pages' and store_code = 'sa';
  select l.why into why from public.launch_lines_now('sa') l where l.line = 'problems'; if why is distinct from 'store_errors' then raise exception 'real page errors are not seen: %', why; end if;

  -- 2. A stranger tries her order number with other phones, and her phone with made-up numbers.
  insert into public.store_orders(event_id, store_code, order_number, status, gate_action, phone_hash, subtotal_minor, delivery_minor, total_minor, items, basket_hash, region) values (ev, 'sa', 'SA-7700001', 'sent', 'allow', h, 100, 0, 100, '[]', repeat('1', 64), 'Riyadh');
  foreach f in array array['order_status_by_phone', 'customer_take_back'] loop
    delete from public.order_lookup_attempts where true;
    for g in 1..12 loop
      if f = 'customer_take_back' then r := public.customer_take_back('sa', 'SA-7700001', lpad(g::text, 64, 'e'), c, 'what'); perform public.customer_take_back('sa', 'SA-78' || lpad(g::text, 5, '0'), h, c, 'what');
      else r := public.order_status_by_phone('sa', 'SA-7700001', lpad(g::text, 64, 'e'), c); perform public.order_status_by_phone('sa', 'SA-78' || lpad(g::text, 5, '0'), h, c); end if;
      if (r->>'result' = 'limited') <> (g > 5) then raise exception '%: wrong try % of one stranger: %', f, g, r; end if;
    end loop;
    -- She comes from elsewhere, and looks forty times.
    for g in 1..40 loop
      r := case f when 'customer_take_back' then public.customer_take_back('sa', 'SA-7700001', h, repeat('12', 32), 'what') else public.order_status_by_phone('sa', 'SA-7700001', h, repeat('12', 32)) end;
      if r->>'result' not in ('found', 'done') then raise exception '%: the customer is locked out at look %: %', f, g, r; end if;
    end loop;
    -- Many strangers together still meet a limit.
    for g in 1..60 loop perform public.order_status_by_phone('sa', 'SA-7700002', lpad(g::text, 64, 'd'), lpad(g::text, 64, 'f')); end loop;
    if public.order_status_by_phone('sa', 'SA-7700002', h, repeat('34', 32))->>'result' <> 'limited' then raise exception 'guessing by many is not limited'; end if;
  end loop;

  -- 3. Hidden and shown again: ordering is off until the gate is asked.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true), set_config('request.jwt.claim.sub', u::text, true);
  alter table public.stores disable trigger user; update public.stores set checkout_enabled = true where code = 'sa'; alter table public.stores enable trigger user;
  perform public.brain_set_release('sa', false); perform public.brain_set_release('sa', true);
  if (select s.checkout_enabled from public.stores s where s.code = 'sa') or not (select s.catalog_release_enabled from public.stores s where s.code = 'sa') then raise exception 'shown again with ordering on'; end if;
  if (select x.enabled from public.ordering_switch_log x where x.store_code = 'sa' order by x.id desc limit 1) is distinct from false then raise exception 'not written down'; end if;
  if has_function_privilege('anon', 'public.order_status_by_phone(text,text,text,text)', 'execute') or has_function_privilege('anon', 'public.customer_take_back(text,text,text,text,text,timestamptz)', 'execute') then raise exception 'open to visitors'; end if;
end $$;
rollback;
