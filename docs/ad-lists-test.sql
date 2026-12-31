-- Lists for ads (20270120120000): off by default; only people whose second tick stands; taken off each day. Invented people. Rolled back.
begin;
insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, region)
select 'sa', 'SA-970000' || n, gen_random_uuid(), 'received', 'allow', 9000, 1000, 10000, '[]', repeat(substr('abcdcd', n, 1), 64), repeat(n::text, 64), 'Riyadh' from generate_series(1, 6) n;
do $$
declare box text := 'v1.0a1b2c3d.' || repeat('A', 16) || '.' || repeat('b', 60); mbox text := 'v1.0a1b2c3d.' || repeat('M', 16) || '.' || repeat('m', 40);
  a text := repeat('a', 64); b text := repeat('b', 64); c text := repeat('c', 64); d text := repeat('d', 64); v jsonb; u uuid;
  ads jsonb := '[{"kind":"ads","version":1,"wording":"I agree to a hashed list for ads, version one."}]'; offers jsonb := '[{"kind":"offers","version":1,"wording":"I agree to offers by message, version one."}]';
begin
  -- a: second tick, bought 40 days ago. b: second tick, bought 3 days ago. c: only the first tick. d: no tick.
  perform public.customer_record_keep('sa', a, 'SA-9700001', box, mbox, ads, now() - interval '40 days');
  perform public.customer_record_keep('sa', b, 'SA-9700002', box, mbox, ads, now() - interval '3 days');
  perform public.customer_record_keep('sa', c, 'SA-9700003', box, mbox, offers, now() - interval '3 days');
  perform public.customer_record_keep('sa', d, 'SA-9700004', box, null, '[]', now() - interval '3 days');

  -- Off, as applied: nobody is handed out, whatever they ticked.
  if (select enabled from public.ad_list_rule) then raise exception 'the lists are on after the migration'; end if;
  if exists (select 1 from public.ad_list_people('sa')) then raise exception 'people handed out while the lists are off'; end if;
  if has_function_privilege('anon', 'public.ad_list_people(text,timestamptz)', 'execute') or has_function_privilege('authenticated', 'public.ad_list_people(text,timestamptz)', 'execute')
     or has_table_privilege('authenticated', 'public.ad_list_sent', 'select') or has_function_privilege('anon', 'public.owner_ad_lists()', 'execute') then raise exception 'open to visitors'; end if;

  -- On (only inside this test): the two people with the second tick. Never the first tick alone, never no tick.
  update public.ad_list_rule set enabled = true where id;
  if (select array_agg(p.phone_hash order by p.phone_hash) from public.ad_list_people('sa') p) is distinct from array[a, b] then raise exception 'the people of the list'; end if;
  if (select p.recent_buyer from public.ad_list_people('sa') p where p.phone_hash = a) is not false or (select p.recent_buyer from public.ad_list_people('sa') p where p.phone_hash = b) is not true then raise exception 'buyers of the last 14 days'; end if;
  if exists (select 1 from public.ad_list_people('ae')) then raise exception 'another store''s people'; end if;

  -- Pretend both were given to a platform. Nothing to remove while their ticks stand.
  insert into public.ad_list_sent(store_code, platform, phone_hash, platform_hash, list) values ('sa', 'meta', a, repeat('1', 64), 'show'), ('sa', 'snapchat', a, repeat('1', 64), 'show'), ('sa', 'meta', b, repeat('2', 64), 'leave_out');
  v := public.ad_list_night('sa');
  if (v->>'to_remove')::integer <> 0 then raise exception 'removed with standing ticks: %', v; end if;

  -- She takes it back: marked at once on every platform, before any night.
  update public.customer_consents k set ended_at = now(), ended_why = 'withdrawn' where k.phone_hash = a and k.kind = 'ads';
  if (select count(*) from public.ad_list_sent s where s.phone_hash = a and s.remove_due_at is not null and s.remove_why = 'withdrawn') <> 2 then raise exception 'not marked at once'; end if;
  if exists (select 1 from public.ad_list_people('sa') p where p.phone_hash = a) then raise exception 'still on the list after taking it back'; end if;

  -- The recent buyer is no longer recent after 14 days: off the "leave out" list. A deletion request takes her off everything.
  v := public.ad_list_night('sa', now() + interval '12 days');
  if (v->>'to_remove')::integer <> 1 or (select s.remove_why from public.ad_list_sent s where s.phone_hash = b) is distinct from 'no_longer_recent' then raise exception 'recent buyer: %', v; end if;
  update public.ad_list_sent s set remove_due_at = null, remove_why = null, list = 'show' where s.phone_hash = b;
  perform public.customer_record_empty('sa', b, 'deleted');
  if (select s.remove_why from public.ad_list_sent s where s.phone_hash = b) is distinct from 'deleted' or exists (select 1 from public.ad_list_people('sa')) then raise exception 'deletion did not take her off'; end if;

  -- 24 months: the nightly emptying ends the tick as "too old", and the list follows.
  perform public.customer_record_keep('sa', c, 'SA-9700005', box, mbox, ads, now() - interval '3 days');
  insert into public.ad_list_sent(store_code, platform, phone_hash, platform_hash, list) values ('sa', 'tiktok', c, repeat('3', 64), 'show');
  perform public.customer_records_night('sa', 200, now() + interval '25 months');
  if (select s.remove_why from public.ad_list_sent s where s.phone_hash = c) is distinct from 'too_old' then raise exception '24 months did not take her off: %', (select s.remove_why from public.ad_list_sent s where s.phone_hash = c); end if;

  -- Switched off again: everybody a platform still holds is marked.
  perform public.customer_record_keep('sa', d, 'SA-9700006', box, mbox, ads, now());
  insert into public.ad_list_sent(store_code, platform, phone_hash, platform_hash, list) values ('sa', 'meta', d, repeat('4', 64), 'show');
  update public.ad_list_rule set enabled = false where id;
  perform public.ad_list_night('sa');
  if (select s.remove_why from public.ad_list_sent s where s.phone_hash = d) is distinct from 'switched_off' or exists (select 1 from public.ad_list_sent s where s.remove_due_at is null) then raise exception 'switching off left people at a platform'; end if;

  -- The owner sees figures only; a stranger nothing. Nothing here can reach outside the database.
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true), set_config('request.jwt.claims', '{"role":"authenticated"}', true);
  begin perform public.owner_ad_lists(); raise exception 'a stranger read the lists'; exception when insufficient_privilege then null; end;
  select user_id into u from public.dashboard_members group by user_id having count(*) = 5 limit 1;
  perform set_config('request.jwt.claim.sub', u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
  v := public.owner_ad_lists();
  if (v->>'enabled')::boolean or (v->>'leave_out_days')::integer <> 14 or v::text ~ '[0-9a-f]{64}' or not exists (select 1 from jsonb_array_elements(v->'stores') x where x->>'store' = 'sa' and (x->>'ticked')::integer = 1 and (x->>'waiting_removal')::integer = 5) then raise exception 'the owner''s figures: %', v; end if;
  if exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'ad_list%' and pg_get_functiondef(p.oid) ~* 'http|pg_net|dblink|cron\.|pg_notify|vault') then raise exception 'a list function reaches outside the database'; end if;
end $$;
rollback;
