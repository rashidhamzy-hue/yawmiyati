-- Rollback-only fixture test for supabase/migrations/20261229080000_order_status_lookup.sql.
-- Proves: the order number TOGETHER WITH the phone the order was placed with opens one order's steps, in the shape
-- public_order_status gives (order_number, status, steps; no person, item, amount, cost, event id or hash); a wrong
-- phone, an unknown order number, another store, an order that was never placed and a malformed input all get the
-- same answer; tries are limited per order number (5 failed an hour), per phone (10 failed an hour) and per caller
-- (20 an hour), a limited try is refused even with the right phone, and the limit ends with the hour; tries older
-- than a day are deleted; visitors and signed-in users can neither call the function nor read the tries.
begin;
do $$
declare res jsonb; miss jsonb := '{"result":"not_found"}'; lim jsonb := '{"result":"limited"}'; n integer; g integer; denied boolean;
  h text := repeat('ab', 32); h2 text := repeat('cd', 32); ev uuid := 'aaaaaaaa-2222-4222-8333-444444444444';
  c text := repeat('01', 32); t0 timestamptz := date_trunc('hour', now()) - interval '10 days'; o jsonb;
  caller text;
begin
 -- Three orders of one phone in Saudi Arabia: one shipped, one not yet read from the order site, one the filter refused.
 insert into public.store_orders(store_code,order_number,event_id,status,gate_action,subtotal_minor,delivery_minor,total_minor,items,phone_hash,basket_hash,connector_order_id,created_at) values
  ('sa','SA-8100001',ev,'sent','allow',10000,2800,12800,'[{"sku":"OL-sa-1","slug":"ol-one","quantity":1,"total_minor":10000}]',h,h,920001,t0),
  ('sa','SA-8100002','bbbbbbbb-2222-4222-8333-444444444444','sent','allow',10000,2800,12800,'[{"sku":"OL-sa-1","slug":"ol-one","quantity":2,"total_minor":10000}]',h,h,null,t0),
  ('sa','SA-8100003','cccccccc-2222-4222-8333-444444444444','refused','refuse',10000,2800,12800,'[]',h,h,null,t0);
 o := jsonb_build_object('woo_order_id',920001,'order_number','8101','status','placed','raw_status','processing','placed_at',t0,'modified_at',t0,'total_minor',12800,'delivery_minor',2800,
        'items',jsonb_build_array(jsonb_build_object('sku','OL-sa-1','quantity',1,'total_minor',10000)),'source',jsonb_build_object('source','snapchat'),'phone_hash',h);
 perform public.order_tracking_upsert('sa', jsonb_build_array(o));
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('status','confirmed','raw_status','wc-confirmed','modified_at',t0+interval '1 day')));
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('status','shipped','raw_status','wc-shipped','modified_at',t0+interval '2 days')));

 -- 1. A match: the same answer the browser that placed the order gets, and nothing else.
 res := public.order_status_by_phone('sa','SA-8100001',h,c);
 if res->>'result'<>'found' or res->'order' is distinct from public.public_order_status('sa','SA-8100001',ev) then raise exception 'match %', res; end if;
 if res->'order'->>'status'<>'shipped' or (select jsonb_agg(s->>'status') from jsonb_array_elements(res->'order'->'steps') s)<>'["placed","confirmed","shipped"]'::jsonb then raise exception 'steps %', res; end if;
 if (select array_agg(k order by k) from jsonb_object_keys(res) k)<>array['order','result']
    or (select array_agg(k order by k) from jsonb_object_keys(res->'order') k)<>array['order_number','status','steps']
    or exists(select 1 from jsonb_array_elements(res->'order'->'steps') s, jsonb_object_keys(s) k where k not in ('status','at'))
    or res::text ~* 'phone|profit|cost|sku|total|snapchat|920001|8101|abab|aaaaaaaa|event|hash|name|address' then raise exception 'the answer carries too much %', res; end if;
 -- An order not read from the order site yet: placed.
 res := public.order_status_by_phone('sa','SA-8100002',h,c);
 if res->>'result'<>'found' or res->'order'->>'status'<>'placed' or jsonb_array_length(res->'order'->'steps')<>1 then raise exception 'placed only %', res; end if;

 -- 2. One answer for every way of not matching: another phone, an unknown number, another store, an order that was
 --    never placed, malformed input, a store that does not exist. Each caller differs so that no limit is in play.
 for g in 1..9 loop
   caller := lpad(g::text, 64, '0');
   res := case g when 1 then public.order_status_by_phone('sa','SA-8100002',h2,caller)          -- the phone is not this order's
                 when 2 then public.order_status_by_phone('sa','SA-8199999',repeat('ef',32),caller) -- no such order
                 when 3 then public.order_status_by_phone('ae','SA-8100002',repeat('12',32),caller) -- another store
                 when 4 then public.order_status_by_phone('sa','SA-8100003',repeat('34',32),caller) -- refused, wrong phone
                 when 5 then public.order_status_by_phone('sa','8101',h,caller)                    -- the order site's own number
                 when 6 then public.order_status_by_phone('sa','SA-8100002','not-a-hash',caller)
                 when 7 then public.order_status_by_phone('sa','SA-8100002',h,null)
                 when 8 then public.order_status_by_phone('xx','SA-8100002',h,caller)
                 else public.order_status_by_phone('sa',null,h,caller) end;
   if res is distinct from miss then raise exception 'case %: % is not the one neutral answer', g, res; end if;
 end loop;
 -- A refused order is "not found" for its own phone too (it was never placed).
 if public.order_status_by_phone('sa','SA-8100003',h,repeat('02',32)) is distinct from miss then raise exception 'a refused order opened'; end if;
 -- Malformed tries are not written down; the others are, with no phone number and no address.
 if (select count(*) from public.order_lookup_attempts)<>7 or (select count(*) from public.order_lookup_attempts where matched)<>2 then raise exception 'tries written: %', (select count(*) from public.order_lookup_attempts); end if;

 -- 3. The limit per order number for everybody together: 40 failed tries in an hour, from different callers with different phones
 --    (one caller alone: 5, docs/strangers-close-nothing-test.sql).
 delete from public.order_lookup_attempts where true;
 for g in 1..40 loop
   if public.order_status_by_phone('sa','SA-8100001',lpad(g::text,64,'a'),lpad(g::text,64,'b')) is distinct from miss then raise exception 'try % on the order', g; end if;
 end loop;
 -- The next is refused, with a wrong phone AND with the right one: the limit must not tell them apart.
 if public.order_status_by_phone('sa','SA-8100001',lpad('46',64,'a'),lpad('46',64,'b')) is distinct from lim
    or public.order_status_by_phone('sa','SA-8100001',h,lpad('47',64,'b')) is distinct from lim then raise exception 'the order number is not limited'; end if;
 -- An order number that does not exist is limited the same way (the limit says nothing about existence).
 for g in 1..40 loop perform public.order_status_by_phone('sa','SA-8199998',lpad(g::text,64,'c'),lpad(g::text,64,'d')); end loop;
 if public.order_status_by_phone('sa','SA-8199998',lpad('46',64,'c'),lpad('46',64,'d')) is distinct from lim then raise exception 'an unknown number is not limited'; end if;
 -- Limited tries are not counted again; other orders of the same store still open.
 if (select count(*) from public.order_lookup_attempts)<>80 then raise exception 'limited tries were counted: %', (select count(*) from public.order_lookup_attempts); end if;
 if public.order_status_by_phone('sa','SA-8100002',h,lpad('48',64,'b'))->>'result'<>'found' then raise exception 'another order was locked too'; end if;
 -- The hour passes: the order opens again.
 update public.order_lookup_attempts set created_at = now() - interval '61 minutes' where order_number='SA-8100001';
 if public.order_status_by_phone('sa','SA-8100001',h,lpad('49',64,'b'))->>'result'<>'found' then raise exception 'the limit did not end with the hour'; end if;

 -- 4. The limit per phone: one phone tried against many order numbers (someone who knows a phone and guesses numbers).
 delete from public.order_lookup_attempts where true;
 for g in 1..60 loop
   if public.order_status_by_phone('sa','SA-82'||lpad(g::text,5,'0'),h,lpad(g::text,64,'e')) is distinct from miss then raise exception 'phone try %', g; end if;
 end loop;
 if public.order_status_by_phone('sa','SA-8200061',h,lpad('71',64,'e')) is distinct from lim
    or public.order_status_by_phone('sa','SA-8100001',h,lpad('72',64,'e')) is distinct from lim then raise exception 'the phone is not limited'; end if;
 -- Successful looks do not use up the phone's or the order's failed tries.
 delete from public.order_lookup_attempts where true;
 for g in 1..12 loop
   if public.order_status_by_phone('sa','SA-8100001',h,lpad(g::text,64,'f'))->>'result'<>'found' then raise exception 'look %', g; end if;
 end loop;

 -- 5. The limit per caller: 30 wrong tries in an hour, then nothing, right or wrong. Right ones are not counted: a whole mobile network can be behind one address.
 delete from public.order_lookup_attempts where true;
 for g in 1..59 loop
   res := public.order_status_by_phone('sa', case when g % 2 = 0 then 'SA-8100001' else 'SA-83'||lpad(g::text,5,'0') end, case when g % 2 = 0 then h else lpad(g::text,64,'9') end, c);
   if res->>'result' <> (case when g % 2 = 0 then 'found' else 'not_found' end) then raise exception 'caller try %: %', g, res; end if;
 end loop;
 if public.order_status_by_phone('sa','SA-8100001',h,c) is distinct from lim or public.order_status_by_phone('sa','SA-8399999',h2,c) is distinct from lim then raise exception 'the caller is not limited'; end if;
 if public.order_status_by_phone('sa','SA-8100001',h,repeat('03',32))->>'result'<>'found' then raise exception 'another caller was locked too'; end if;

 -- 6. Tries older than a day are deleted by the next call.
 update public.order_lookup_attempts set created_at = now() - interval '25 hours' where true;
 n := (select count(*) from public.order_lookup_attempts);
 perform public.order_status_by_phone('sa','SA-8100001',h,c);
 if n < 20 or (select count(*) from public.order_lookup_attempts)<>1 then raise exception 'old tries stay: % then %', n, (select count(*) from public.order_lookup_attempts); end if;

 -- 7. Nothing existing changed: the device-bound view answers as before.
 if public.public_order_status('sa','SA-8100001',ev)->>'status'<>'shipped' or public.public_order_status('sa','SA-8100001','bbbbbbbb-2222-4222-8333-444444444444') is not null then raise exception 'public_order_status changed'; end if;

 -- 8. Who may call it: the service role, nobody else.
 if has_function_privilege('anon','public.order_status_by_phone(text,text,text,text)','execute') or has_function_privilege('authenticated','public.order_status_by_phone(text,text,text,text)','execute')
    or not has_function_privilege('service_role','public.order_status_by_phone(text,text,text,text)','execute')
    or has_table_privilege('anon','public.order_lookup_attempts','select') or has_table_privilege('authenticated','public.order_lookup_attempts','select')
    or has_table_privilege('anon','public.order_lookup_attempts','insert') or has_table_privilege('authenticated','public.order_lookup_attempts','delete')
    or not (select relrowsecurity from pg_class where oid='public.order_lookup_attempts'::regclass) then raise exception 'grants'; end if;
 -- And in practice: a visitor's call is refused by the database itself.
 denied := false;
 begin
   set local role anon;
   perform public.order_status_by_phone('sa','SA-8100001',h,c);
 exception when insufficient_privilege then denied := true;
 end;
 reset role;
 if not denied then raise exception 'a visitor called the inner function'; end if;
 denied := false;
 begin
   set local role authenticated;
   perform count(*) from public.order_lookup_attempts;
 exception when insufficient_privilege then denied := true;
 end;
 reset role;
 if not denied then raise exception 'a signed-in user read the tries'; end if;
end $$;
rollback;
