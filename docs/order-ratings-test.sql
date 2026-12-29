-- Rollback-only test for 20270105100000_order_ratings.sql: the rating of a delivered order.
-- Proves: only a delivered order is rated, only with its number AND its event id, once, one to five, one plain line of at most
-- 200 letters; the owner gets one Telegram message, and none while no account is linked; nobody can read the table.
begin;
do $$
declare u uuid; e1 uuid := gen_random_uuid(); e2 uuid := gen_random_uuid(); e3 uuid := gen_random_uuid(); h text := repeat('a', 64); r record; p jsonb;
  function_is_open boolean;
begin
 select user_id into u from public.dashboard_members limit 1;
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, connector_order_id)
 values ('sa', 'SA-8800001', e1, 'sent', 'allow', 9000, 2800, 11800, '[]', h, h, 880001), ('sa', 'SA-8800002', e2, 'sent', 'allow', 9000, 2800, 11800, '[]', h, h, 880002), ('sa', 'SA-8800003', e3, 'refused', 'refuse', 9000, 2800, 11800, '[]', h, h, null);
 insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, closed_at)
 values ('sa', 880001, 'SA-8800001', 'delivered', now() - interval '3 days', now(), now()), ('sa', 880002, 'SA-8800002', 'shipped', now() - interval '1 day', now(), null);

 -- Not delivered, refused, another id, another store, no id, a number out of range: one answer, nothing kept.
 for r in select * from (values ('sa','SA-8800002',e2,5), ('sa','SA-8800003',e3,5), ('sa','SA-8800001',e2,5), ('ae','SA-8800001',e1,5), ('sa','SA-8800001',null::uuid,5), ('sa','SA-8800001',e1,0), ('sa','SA-8800001',e1,6), ('sa','SA-8800001',e1,null::integer), ('sa',null,e1,5)) v(s, n, e, k) loop
   if public.public_rate_order(r.s, r.n, r.e, r.k, 'x') <> 'no' then raise exception 'rated: %', r; end if;
 end loop;
 if public.public_rate_order('sa', 'SA-8800001', e1, 5, repeat('x', 2001)) <> 'no' then raise exception 'a flood of text'; end if;
 if exists (select 1 from public.order_ratings) then raise exception 'something was kept'; end if;

 -- The real database has the owner's account linked: taken off here, inside the test only (everything is rolled back).
 update public.owner_channel set tg_user = null, tg_chat = null, tg_name = null, linked_by = null, linked_at = null, form_enabled = false, questions_enabled = false, email_enabled = false where true;
 -- No Telegram account: kept, no message waits for whoever is linked later.
 if public.public_rate_order('sa', 'SA-8800001', e1, 4) <> 'ok' then raise exception 'not kept'; end if;
 if exists (select 1 from public.owner_channel_outbox where dedupe like 'rating:%') or (select words from public.order_ratings) is not null then raise exception 'unlinked or empty words'; end if;
 delete from public.order_ratings where true;

 -- Linked: one message, the words on one plain line, cut at 200 letters; the second rating changes nothing.
 update public.owner_channel set tg_user = 7, tg_chat = 7, linked_by = u, linked_at = now() where true;
 if public.public_rate_order('sa', 'SA-8800001', e1, 2, E'  وصل متأخرًا\n\u202e<b>قليلًا</b>  ' || repeat('ب', 300)) <> 'ok' or public.public_rate_order('sa', 'SA-8800001', e1, 5, 'آخر') <> 'already' then raise exception 'once'; end if;
 select * into r from public.order_ratings where order_number = 'SA-8800001';
 if r.stars <> 2 or r.words not like 'وصل متأخرًا <b>قليلًا</b> ب%' or length(r.words) <> 200 or r.words ~ '[[:cntrl:]\u202e]' then raise exception 'words: %', r; end if;
 if (select count(*) from public.owner_channel_outbox where dedupe = 'rating:SA-8800001') <> 1 then raise exception 'one message'; end if;
 select payload into p from public.owner_channel_outbox where dedupe = 'rating:SA-8800001';
 if p ->> 'title' <> 'A customer rated a delivered order' or p -> 'lines' ->> 0 <> 'Order SA-8800001: 2 of 5' or p -> 'lines' ->> 1 <> r.words or p::text ~ 'aaaa' then raise exception 'message: %', p; end if;

 -- Nobody but the service role reads ratings; a visitor may only send one.
 if has_table_privilege('anon', 'public.order_ratings', 'select') or has_table_privilege('authenticated', 'public.order_ratings', 'select') or has_table_privilege('anon', 'public.order_ratings', 'insert') then raise exception 'the table is open'; end if;
 function_is_open := has_function_privilege('anon', 'public.public_rate_order(text,text,uuid,integer,text)', 'execute');
 if not function_is_open then raise exception 'a visitor cannot rate'; end if;
end $$;
rollback;
