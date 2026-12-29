-- Rollback-only test: the 9:00 message comes only after a day with an order, a customer message or a problem (owner, 29 Dec 2026).
begin;
do $$
declare u uuid; h text := repeat('a', 64); d date := (now() at time zone 'Asia/Beirut')::date + 40; nine timestamptz; y timestamptz; n integer;
begin
 nine := (d + time '09:01') at time zone 'Asia/Beirut'; y := (d - 1 + time '15:00') at time zone 'Asia/Riyadh';
 select user_id into u from public.dashboard_members group by user_id order by count(*) desc limit 1;
 update public.owner_channel set tg_user = 1, tg_chat = 1, linked_at = now() - interval '1 day', linked_by = u where one;
 delete from public.owner_channel_problems where true; delete from public.owner_channel_outbox where kind in ('summary', 'products_lost', 'checks_failed', 'move_failed');
 -- A quiet day: silence, all morning.
 perform public.owner_channel_collect(nine); perform public.owner_channel_collect(nine + interval '3 hours');
 if exists (select 1 from public.owner_channel_outbox where kind = 'summary') then raise exception 'a message after a quiet day'; end if;
 delete from public.owner_channel_problems where true; delete from public.owner_channel_outbox where kind in ('products_lost', 'checks_failed');
 if public.owner_channel_news(nine) then raise exception 'news from nothing'; end if;
 -- A customer wrote yesterday; the day before or this morning is not yesterday.
 insert into public.customer_messages(id, store_code, message, contact, contact_kind, topic, caller_hash, contact_hash, created_at) values (gen_random_uuid(), 'sa', 'رسالة للتجربة', '+966500000000', 'phone', 'other', h, h, y);
 if not public.owner_channel_news(nine) or public.owner_channel_news(nine - interval '1 day') or public.owner_channel_news(nine + interval '1 day') then raise exception 'a customer message'; end if;
 perform public.owner_channel_collect(nine); perform public.owner_channel_collect(nine + interval '1 minute');
 select count(*) into n from public.owner_channel_outbox where kind = 'summary'; if n <> 1 then raise exception 'one message, not %', n; end if;
 delete from public.owner_channel_outbox where message_id in (select id from public.customer_messages where created_at = y); delete from public.customer_messages where created_at = y;
 delete from public.owner_channel_problems where true; delete from public.owner_channel_outbox where kind in ('products_lost', 'checks_failed');
 -- An order.
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, created_at) values ('sa', 'SA-9999901', gen_random_uuid(), 'sent', 'allow', 1, 1, 2, '[]', h, h, y);
 if not public.owner_channel_news(nine) or public.owner_channel_news(nine + interval '1 day') then raise exception 'an order'; end if;
 delete from public.store_orders where order_number = 'SA-9999901'; if public.owner_channel_news(nine) then raise exception 'still news'; end if;
 -- A problem: still open, over since yesterday afternoon, over since the day before, or new after nine.
 insert into public.owner_channel_problems(key, kind, store_code, opened_at, seen_at) values ('t', 'nightly', 'sa', y - interval '5 days', y);
 if not public.owner_channel_news(nine) then raise exception 'an open problem'; end if;
 update public.owner_channel_problems set closed_at = y where key = 't'; if not public.owner_channel_news(nine) then raise exception 'over yesterday'; end if;
 update public.owner_channel_problems set closed_at = y - interval '1 day' where key = 't'; if public.owner_channel_news(nine) then raise exception 'over long ago'; end if;
 update public.owner_channel_problems set opened_at = nine, closed_at = null where key = 't'; if public.owner_channel_news(nine + interval '1 hour') then raise exception 'a summary at ten'; end if;
 raise notice 'owner channel summary ok';
end $$;
rollback;
