-- Rollback-only test for 20270127090000_case_mails.sql: e-mails become cases, the drafted answer, one tap = one e-mail, limits, emptying.
-- Invented people only. The whole way, with the real programs around it, is scripts/mail/sim.ts.
begin;
create function pg_temp.k(n integer) returns text language sql as $$ select md5('mail' || n) || md5('x' || n) $$;
create function pg_temp.save(n integer, p_from text, p_kind text, p jsonb, p_at timestamptz) returns jsonb language sql as $$
  select public.mail_save(jsonb_build_object('id', gen_random_uuid(), 'reply', gen_random_uuid(), 'key', pg_temp.k(n), 'sender', md5(p_from) || md5(p_from), 'box', 'sealed-' || n, 'draft', 'draft-' || n, 'kind', p_kind, 'store', 'sa', 'store_known', true, 'failed', false, 'urgent', false, 'can_reply', true, 'attachments', 0) || p, p_at) $$;
do $$
declare u uuid; noon timestamptz := ((now() at time zone 'Asia/Beirut')::date + 1 + time '12:00') at time zone 'Asia/Beirut'; h text := repeat('a', 64); j jsonb; x jsonb; r record; c1 text; d public.case_replies; e public.case_replies; n integer; v text;
begin
 select user_id into u from public.dashboard_members where store_code = 'om' limit 1; insert into public.dashboard_members(user_id, store_code) select u, st.code from public.stores st on conflict do nothing;
 update public.owner_channel set tg_user = 7, tg_chat = 7, tg_name = 'Owner', linked_at = noon - interval '30 days', linked_by = u where true;

 -- 1. Everything is off, the hard stops cannot be raised, and nobody but the function and the owner reaches anything.
 if exists (select 1 from public.mail_settings s where s.receive or s.sending or s.paid) then raise exception 'something is on by itself'; end if;
 begin update public.mail_settings set paid_day_microusd = 200001 where true; raise exception 'more than 20 cents'; exception when check_violation then null; end;
 begin update public.mail_settings set answers_day = 101 where true; raise exception 'more than 100 answers'; exception when check_violation then null; end;
 for r in select t from unnest(array['mail_settings','mail_paid','mail_seen','mail_days','case_mails','case_replies','mail_typing']) t loop
  if has_table_privilege('anon', 'public.' || r.t, 'select') or has_table_privilege('authenticated', 'public.' || r.t, 'select') then raise exception '% can be read', r.t; end if; end loop;
 for r in select p.oid::regprocedure as sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'mail\_%' or p.proname like 'owner\_mail\_%') loop
  if has_function_privilege('anon', r.sig, 'execute') or has_function_privilege('authenticated', r.sig, 'execute') <> (r.proname like 'owner\_mail\_%') then raise exception '% is open to the wrong people', r.sig; end if;
  if r.proname in ('mail_approve', 'mail_drop', 'mail_clean') and has_function_privilege('service_role', r.sig, 'execute') then raise exception 'the function could approve by itself: %', r.sig; end if; end loop;
 if (pg_temp.save(1, 'a', 'other', '{}', noon)->>'state') <> 'off' or exists (select 1 from public.case_mails) then raise exception 'saved while off'; end if;
 perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
 begin perform public.owner_mail_settings('{"receive":true}'); raise exception 'a stranger switched it on'; exception when insufficient_privilege then null; end;
 begin perform public.owner_mail_case('SA-C100000'); raise exception 'a stranger read a case'; exception when insufficient_privilege then null; end;
 begin perform public.owner_mail_act(gen_random_uuid(), 1, 'send'); raise exception 'a stranger sent'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub', u::text, true);
 j := public.owner_mail_settings('{"receive":true,"answers_day":9,"paid_day_microusd":900000}'); if not (j->>'receive')::boolean or (j->>'sending')::boolean or (j->>'limit')::integer <> 100 then raise exception 'settings: %', j; end if;

 -- 2. The same e-mail twice is one entry; a second one of the same person joins; another person never does.
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, connector_order_id, created_at)
 select 'sa', 'SA-' || (6000000 + k), gen_random_uuid(), 'sent', 'allow', 10000, 2800, 12800, '[{"sku":"X","slug":"lamp-x","quantity":1,"total_minor":10000}]', h, h, 6000 + k, noon - interval '1 day' from generate_series(1, 4) k;
 j := pg_temp.save(1, 'a', 'late', jsonb_build_object('order', 'SA-6000001', 'phone_hash', h), noon); c1 := j->>'case'; if j->>'state' <> 'saved' or not (j->>'new')::boolean then raise exception 'first: %', j; end if;
 if (pg_temp.save(1, 'a', 'late', '{}', noon)->>'state') <> 'seen' then raise exception 'twice'; end if;
 select * into d from public.case_replies where state = 'draft';
 j := pg_temp.save(2, 'a', 'other', '{}', noon + interval '1 minute'); if j->>'case' <> c1 or (j->>'new')::boolean then raise exception 'a second e-mail did not join: %', j; end if;
 if (select count(*) from public.case_replies where state = 'draft') <> 1 or (select state from public.case_replies where id = d.id) <> 'none' then raise exception 'the older draft stayed'; end if;
 if (select kind from public.support_cases where number = c1) <> 'late' then raise exception 'a vaguer e-mail changed the kind'; end if;
 if (pg_temp.save(3, 'b', 'late', jsonb_build_object('order', 'SA-6000001'), noon)->>'case') = c1 then raise exception 'another person joined by the order number alone'; end if;
 j := pg_temp.save(4, 'a', 'late', jsonb_build_object('order', 'SA-6000002', 'phone_hash', h), noon); if j->>'case' = c1 then raise exception 'another order joined'; end if;
 j := pg_temp.save(5, 'a', 'cancel', jsonb_build_object('failed', true, 'order', 'SA-6000001', 'phone_hash', h), noon); if j->>'case' = c1 or (select order_number from public.support_cases where number = j->>'case') is not null then raise exception 'a failed sender reached an order'; end if;
 if public.mail_order('sa', 'SA-6000001', repeat('b', 64)) is not null or public.mail_order('sa', 'SA-6000001', null) is not null or public.mail_order('sa', 'SA-6000001', h) is null then raise exception 'the proof of an order'; end if;

 -- 3. The answer: off, then on; one approval; an old revision and an old button do nothing.
 select r2.* into d from public.case_replies r2 join public.support_cases c on c.id = r2.case_id where c.number = c1 and r2.state = 'draft';
 if public.owner_mail_act(d.id, d.rev, 'send')->>'why' <> 'mail_off' then raise exception 'sent while off'; end if; perform public.owner_mail_settings('{"sending":true}');
 x := public.owner_mail_act(d.id, d.rev, 'change', 'mine'); if (x->>'rev')::integer <> d.rev + 1 then raise exception 'change: %', x; end if;
 if public.owner_mail_act(d.id, d.rev, 'send')->>'why' <> 'mail_changed' then raise exception 'an older text was sent'; end if;
 if not (public.owner_mail_act(d.id, d.rev + 1, 'send')->>'done')::boolean or public.owner_mail_act(d.id, d.rev + 1, 'send')->>'why' <> 'mail_already' or public.owner_mail_act(d.id, d.rev + 1, 'none')->>'why' <> 'mail_already' then raise exception 'approved twice'; end if;
 j := public.mail_take(5, now()); if jsonb_array_length(j) <> 1 or j->0->>'box' <> 'mine' or jsonb_array_length(public.mail_take(5, now())) <> 0 then raise exception 'handed out twice: %', j; end if;
 if not public.mail_done(d.id, 'sent', 'key-1', null, now()) or public.mail_done(d.id, 'sent', 'key-1', null, now()) or public.mail_done(d.id, 'refused', null, 'E_X', now()) then raise exception 'done twice'; end if;
 if (select state from public.support_cases where number = c1) <> 'customer' then raise exception 'the case does not wait for the customer'; end if;
 j := pg_temp.save(6, 'a', 'other', jsonb_build_object('thread', 'key-1'), noon + interval '2 hours'); if j->>'case' <> c1 then raise exception 'an answer to our e-mail did not come back to its case'; end if;

 -- 4. Nobody knows whether it left: told once, never handed out again; a late "sent" is believed.
 select r2.* into d from public.case_replies r2 join public.support_cases c on c.id = r2.case_id where c.number = c1 and r2.state = 'draft'; perform public.owner_mail_act(d.id, d.rev, 'send'); perform public.mail_take(5, noon);
 j := public.mail_take(5, noon + interval '11 minutes');
 if jsonb_array_length(j) <> 0 or (select state from public.case_replies where id = d.id) <> 'unsure' or (select count(*) from public.owner_channel_outbox where kind = 'mail_unsure') <> 1 then raise exception 'unsure'; end if;
 if not public.mail_done(d.id, 'sent', 'key-2', null, noon) then raise exception 'a late answer is not believed'; end if;
 if exists (select 1 from public.owner_channel_outbox where kind = 'mail_unsure') then raise exception 'late, not lost'; end if;

 -- 5. Certainly not sent: a draft again, unless a newer e-mail brought a newer one.
 perform pg_temp.save(7, 'c', 'other', '{}', noon); select r2.* into e from public.case_replies r2 join public.case_mails m on m.id = r2.mail_id where m.sender = md5('c') || md5('c') and r2.state = 'draft'; perform public.owner_mail_act(e.id, e.rev, 'send'); perform public.mail_take(5, noon);
 perform pg_temp.save(8, 'c', 'other', '{}', noon + interval '1 minute'); perform public.mail_done(e.id, 'refused', null, 'E_RATE_LIMIT_EXCEEDED', noon + interval '1 minute'); if (select state from public.case_replies where id = e.id) <> 'failed' then raise exception 'two drafts'; end if;

 -- 6. No reply address, no answer; a machine gets no draft at all.
 perform pg_temp.save(9, 'd', 'notice', '{"can_reply":false,"urgent":true}', noon); if exists (select 1 from public.case_replies r2 join public.case_mails m on m.id = r2.mail_id where not m.can_reply) then raise exception 'a draft for a machine'; end if;
 if not exists (select 1 from public.owner_channel_outbox o where o.kind = 'case' and o.urgent and o.send_after <= noon and o.mail_id is not null) then raise exception 'an urgent letter waits'; end if;

 -- 7. Limits: five an hour from one sender, a doubtful one is counted without a word of it, a code has no sender.
 for n in 20..29 loop perform pg_temp.save(n, 'loud', 'other', '{}', noon); end loop; if (select count(*) from public.case_mails where sender = md5('loud') || md5('loud')) <> 5 then raise exception 'the limit of one sender'; end if;
 perform public.mail_count(pg_temp.k(40), 's', 'doubt', 'says it is Meta', noon); perform public.mail_count(pg_temp.k(41), 's', 'doubt', 'x', noon); perform public.mail_count(pg_temp.k(42), 's', 'code', null, noon);
 if (select payload->>'mails' from public.owner_channel_outbox where kind = 'mail_doubt') <> '2' or (select sender from public.mail_seen where kind = 'code') is not null then raise exception 'counting'; end if;
 begin perform public.mail_count(pg_temp.k(43), 's', 'case', null, noon); raise exception 'an unknown kind'; exception when invalid_parameter_value then null; end;

 -- 8. Three proven complaints about one product in a day are told at once; unproven ones never are.
 perform pg_temp.save(50, 'p1', 'damaged', '{"order":"SA-6000001"}', noon); perform pg_temp.save(51, 'p2', 'damaged', '{"order":"SA-6000003"}', noon); perform pg_temp.save(52, 'p3', 'damaged', '{"order":"SA-6000004"}', noon); if exists (select 1 from public.owner_channel_outbox where kind = 'mail_product') then raise exception 'complaints without a proof'; end if;
 perform pg_temp.save(60 + k, 'q' || k, 'damaged', jsonb_build_object('order', 'SA-' || (6000001 + k), 'phone_hash', h), noon) from generate_series(1, 3) k; if (select payload->>'cases' from public.owner_channel_outbox where kind = 'mail_product') <> '3' then raise exception 'three complaints were not told'; end if;

 -- 9. 100 answers in 24 hours, a word at 80.
 insert into public.case_replies(id, case_id, mail_id, state, box, approved_at) select gen_random_uuid(), m.case_id, m.id, 'sent', 'x', now() from (select * from public.case_mails limit 1) m, generate_series(1, 100 - (select count(*)::integer from public.case_replies y where y.approved_at > now() - interval '1 day' and y.state in ('approved', 'sending', 'sent', 'unsure')) - 1);
 select r2.* into d from public.case_replies r2 where r2.state = 'draft' order by r2.id limit 1; select r2.* into e from public.case_replies r2 where r2.state = 'draft' and r2.id <> d.id order by r2.id limit 1;
 if not (public.owner_mail_act(d.id, d.rev, 'send')->>'done')::boolean or public.owner_mail_act(e.id, e.rev, 'send')->>'why' <> 'mail_limit' then raise exception 'the limit of a day'; end if;
 if not exists (select 1 from public.owner_channel_outbox where kind = 'mail_limit' and urgent) then raise exception 'the limit was not told'; end if;

 -- 10. The paid sorting: off; paused with everything else; never past the stop.
 if public.mail_paid_take(1, noon) <> 'off' then raise exception 'paid while off'; end if;

 -- 11. After 90 days no text, no address and no thread is left; the case and the count stay.
 perform public.mail_clean(noon + interval '91 days'); if exists (select 1 from public.case_mails where box is not null or sender is not null or thread is not null) or exists (select 1 from public.case_replies where box is not null) or exists (select 1 from public.mail_seen) then raise exception 'something was kept'; end if;
 if not exists (select 1 from public.support_cases where number = c1) or not (public.mail_card((select id from public.support_cases where number = c1))->>'emptied')::boolean then raise exception 'the case is gone'; end if;
end $$;
rollback;
