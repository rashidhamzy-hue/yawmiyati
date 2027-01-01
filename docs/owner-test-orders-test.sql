-- Rollback-only fixture test for supabase/migrations/20261204100000_owner_test_orders.sql (staging only).
-- Proves: only a signed-in member of the store's dashboard is an owner; a test order needs that owner and a visible
-- store, with checkout off; it is one order per attempt; it changes nothing that real orders are counted from
-- (orders, attempts, quality queue, WhatsApp confirmations, tracking, the owner's order list); the quality filter and
-- blacklist are read with nothing written and decide like the real gate; no personal column exists; the list shows it
-- with its total in US dollars; it is deleted after 7 days; the storefront's read problems are counted and shown.
begin;
do $$
declare u uuid; stranger uuid := '00000000-0000-4000-8000-0000000000aa'; res jsonb; a jsonb; b jsonb; ok boolean; n integer; counts jsonb; after jsonb;
  ev uuid := '12121212-1212-4212-8212-121212121212'; ev2 uuid := '34343434-1212-4212-8212-121212121212'; h text := repeat('a', 64); bh text := repeat('b', 64);
  quote jsonb := '{"subtotal_minor":16000,"saving_minor":2000,"delivery_minor":2800,"total_minor":18800,"free_delivery":"","items":[{"sku":"TG-A","slug":"glass-jar-set","quantity":2,"total_minor":16000,"name":"سارة","phone":"0512345678"}]}';
begin
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into auth.users(id,email) values (stranger,'stranger@local.test') on conflict do nothing;
 update public.stores set catalog_release_enabled=true, checkout_enabled=false where code='sa';

 -- 1. Who is an owner: decided from the session, on the server.
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 res:=public.order_test_owner('sa');
 if (res->>'owner')::boolean is not true or res->>'user_id'<>u::text or (res->>'checkout')::boolean then raise exception 'owner %',res; end if;
 perform set_config('request.jwt.claim.sub',stranger::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',stranger,'role','authenticated')::text,true);
 res:=public.order_test_owner('sa');
 if (res->>'owner')::boolean or res->>'user_id' is not null then raise exception 'a stranger is an owner: %',res; end if;
 perform set_config('request.jwt.claim.sub','',true);
 perform set_config('request.jwt.claims','{"role":"anon"}',true);
 if (public.order_test_owner('sa')->>'owner')::boolean then raise exception 'no session is an owner'; end if;
 set local role anon;
 begin perform public.order_test_owner('sa'); ok:=false; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'a visitor can ask'; end if;
 begin perform public.order_test_begin('sa',ev,u,'{"action":"allow","reasons":[]}',quote); ok:=false; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'a visitor can create a test order'; end if;
 begin perform 1 from public.store_test_orders; ok:=false; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'a visitor reads test orders'; end if;
 reset role;

 -- What real orders are counted from, before.
 select jsonb_build_object('orders',(select count(*) from public.store_orders),'attempts',(select count(*) from public.order_attempts),
   'queue',(select count(*) from public.order_quality_queue),'confirm',(select count(*) from public.order_confirmations),
   'tracking',(select count(*) from public.order_tracking),'undelivered',public.customer_undelivered(h)) into counts;

 -- 2. The gate, read only: same decision as the real gate would take, nothing written.
 a:=public.order_gate_preview('sa',h,bh,repeat('c',64),null);
 if a->>'action'<>'allow' then raise exception 'preview %',a; end if;
 if (public.order_gate_preview('sa',h,bh,repeat('c',64),'placeholder')->>'action')<>'hold' then raise exception 'preview does not hold a test name'; end if;

 -- 3. A test order needs the owner (checked again, by id) and a visible store.
 begin perform public.order_test_begin('sa',ev,stranger,a,quote); ok:=false; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'a stranger created a test order'; end if;
 begin perform public.order_test_begin('sa',ev,null,a,quote); ok:=false; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'nobody created a test order'; end if;
 update public.stores set catalog_release_enabled=false where code='sa';
 begin perform public.order_test_begin('sa',ev,u,a,quote); ok:=false; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'a hidden store took a test order'; end if;
 update public.stores set catalog_release_enabled=true where code='sa';
 begin perform public.order_test_begin('sa',ev,u,'{"action":"ship_it"}',quote); ok:=false; exception when others then ok:=true; end;
 if not ok then raise exception 'an unknown action was stored'; end if;

 res:=public.order_test_begin('sa',ev,u,a,quote);
 if res->>'order_number' !~ '^SA-[0-9]{7}$' or (res->>'test')::boolean is not true or (res->>'existing')::boolean or (res->>'total_minor')::bigint<>18800 then raise exception 'begin %',res; end if;
 b:=public.order_test_begin('sa',ev,u,a,quote);
 if b->>'order_number'<>res->>'order_number' or (b->>'existing')::boolean is not true then raise exception 'second attempt made a second order'; end if;
 if (select count(*) from public.store_test_orders where store_code='sa')<>1 then raise exception 'rows'; end if;

 -- 4. Nothing real moved, and checkout is still off.
 select jsonb_build_object('orders',(select count(*) from public.store_orders),'attempts',(select count(*) from public.order_attempts),
   'queue',(select count(*) from public.order_quality_queue),'confirm',(select count(*) from public.order_confirmations),
   'tracking',(select count(*) from public.order_tracking),'undelivered',public.customer_undelivered(h)) into after;
 if after<>counts then raise exception 'a test order was counted: % -> %',counts,after; end if;
 if (select checkout_enabled from public.stores where code='sa') then raise exception 'checkout was switched on'; end if;
 begin perform public.order_begin('sa',gen_random_uuid(),h,bh,repeat('c',64),null,quote,'{}'); ok:=false; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'a real order was accepted with checkout off'; end if;

 -- 5. Nothing a person typed is kept: no such column, and the items hold only slug, SKU, quantity and line total.
 if exists (select 1 from information_schema.columns where table_schema='public' and table_name='store_test_orders'
             and column_name ~ 'name|phone|address|city|email|notes|hash' and column_name <> 'phone_hash') then raise exception 'a personal column exists'; end if;
 if (select items::text from public.store_test_orders where store_code='sa') ~ 'سارة|0512345678|name|phone' then raise exception 'personal data in items'; end if;

 -- 5b. What comes after the order (20270130090000): the thank-you page's steps, the look-up by phone, one Telegram message, and /admin -> Orders.
 delete from public.owner_channel_outbox where true;
 update public.owner_channel set tg_user=7,tg_chat=7,linked_by=u,linked_at=now() where true;
 b:=public.order_test_begin('sa',ev2,u,'{"action":"hold","reasons":["first_order"]}',quote,h);
 if public.public_order_status('sa',b->>'order_number',ev2)->>'status'<>'placed' then raise exception 'thank-you page does not know it'; end if;
 if public.public_order_status('sa',b->>'order_number',ev) is not null or public.public_order_status('ae',b->>'order_number',ev2) is not null then raise exception 'another attempt or store reads it'; end if;
 if public.order_status_by_phone('sa',b->>'order_number',h,bh)->>'result'<>'found' then raise exception 'look-up: %',public.order_status_by_phone('sa',b->>'order_number',h,bh); end if;
 if public.order_status_by_phone('sa',b->>'order_number',repeat('9',64),bh)->>'result'<>'not_found' then raise exception 'another phone finds it'; end if;
 if (select count(*) from public.owner_channel_outbox where kind='order_test')<>1 then raise exception 'telegram: %',(select jsonb_agg(kind) from public.owner_channel_outbox); end if;
 if (select payload::text from public.owner_channel_outbox where kind='order_test') ~ 'سارة|0512345678|phone|address' then raise exception 'a person in the message'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 if (select count(*) from jsonb_array_elements(public.owner_test_orders()) s, jsonb_array_elements(s->'orders') o where o->>'order_number'=b->>'order_number')<>1 then raise exception 'admin list'; end if;
 perform set_config('request.jwt.claim.sub',stranger::text,true); perform set_config('request.jwt.claims',jsonb_build_object('sub',stranger,'role','authenticated')::text,true);
 begin perform public.owner_test_orders(); ok:=false; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'a stranger lists test orders'; end if;
 if exists (select 1 from public.store_orders) or exists (select 1 from public.order_copies) or exists (select 1 from public.stock_holds) then raise exception 'a test order left something a real order is sent from'; end if;
 delete from public.store_test_orders where event_id=ev2; delete from public.owner_channel_outbox where true;

 -- 6. The owner sees it (inside the owner page's one call), with the total in US dollars; real order list untouched.
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 res:=public.owner_home('sa');
 if jsonb_array_length(res->'test_orders')<>1 or res->'test_orders'->0->>'would_do'<>'allow' or (res->'test_orders'->0->>'total_usd')::numeric<>50.13
    or res->'test_orders'->0->'products'->0->>'quantity'<>'2' then raise exception 'owner list %',res->'test_orders'; end if;
 if res->'store_speed' is null or res->'store_speed'->>'serving' is null then raise exception 'store speed missing'; end if;
 if jsonb_array_length(public.brain_store_orders('sa')->'orders')<>0 then raise exception 'test order in the real order list'; end if;

 -- 7. Deleted after 7 days.
 if public.order_test_purge()<>0 then raise exception 'purged too early'; end if;
 update public.store_test_orders set created_at=now()-interval '7 days 1 minute' where store_code='sa';
 if jsonb_array_length(public.order_test_list('sa'))<>0 then raise exception 'an expired test order is listed'; end if;
 n:=public.order_test_purge();
 if n<>1 or exists (select 1 from public.store_test_orders) then raise exception 'not purged'; end if;
 if not exists (select 1 from cron.job where jobname='yawmiyati-test-orders-purge') then raise exception 'purge is not scheduled'; end if;

 -- 8. The storefront's read problems: counted by the hour, shown on the owner page, one per report.
 -- On the live store real visitors fill the same counter: this part starts from its own figures (everything here is rolled back).
 delete from public.public_read_incidents where store_code='sa';
 perform public.public_snapshot_refresh_due();
 if (public.public_read_health('sa')->>'ok')::boolean is not true then raise exception 'healthy store reported unhealthy: %',public.public_read_health('sa'); end if;
 perform set_config('request.jwt.claims','{"role":"anon"}',true);
 set local role anon;
 perform public.public_read_report('sa',true);
 perform public.public_read_report('sa',false);
 perform public.public_read_report('zz',false);
 begin perform 1 from public.public_read_incidents; ok:=false; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'a visitor reads the incident counts'; end if;
 reset role;
 res:=public.public_read_health('sa');
 if (res->>'last_good_served_24h')::int<>1 or (res->>'failed_24h')::int<>1 or not (res->>'ok')::boolean then raise exception 'incidents %',res; end if; -- one failed read is no alarm (owner, 30 Dec 2026)
 for i in 1..5 loop perform public.public_read_report('sa',false); end loop;
 if (public.public_read_health('sa')->>'ok')::boolean then raise exception 'six of seven failed and no alarm'; end if;
 if exists (select 1 from public.public_read_incidents where store_code not in (select code from public.stores)) then raise exception 'unknown store counted'; end if;
end $$;
rollback;
