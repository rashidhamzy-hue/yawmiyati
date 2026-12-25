-- Rollback-only fixture test for supabase/migrations/20261229070000_order_status_tracking.sql.
-- Proves: the allowed moves (a late "confirmed" after "shipped" changes nothing; a closed order is not reopened by a
-- report; a cancellation or a return of a parcel that left and was never delivered counts as refused); the same
-- report twice adds nothing; the history is append-only and says who reported what; a status name nobody mapped is
-- recorded "to confirm" and follows the owner's mapping later; the owner corrects one order by hand, with a reason;
-- the customer reads one order's steps only with the order number AND its event id, and gets no person, item, amount,
-- cost or profit; the owner's report counts 381 seeded orders in three stores correctly, sorts by the worst refusal
-- rate above a minimum of orders, and shows the money of refused parcels only once their cost is known; the outcome
-- rows for the ad platforms appear once per order and outcome. Nobody but the owner and the service role reads any of it.
begin;
do $$
declare u uuid; res jsonb; r record; n integer; h text := repeat('cd', 32); ev uuid := 'aaaaaaaa-1111-4222-8333-444444444444';
  t0 timestamptz := date_trunc('hour', now()) - interval '10 days'; old0 timestamptz := date_trunc('hour', now()) - interval '60 days';
  fin jsonb := '{"price":80,"originalPrice":60,"profit":20}'; p jsonb; st text; vd text;
  -- One order as the reader hands it over.
  o jsonb;
begin
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;

 -- 1. The allowed moves, one by one: from, reported, resulting status, verdict.
 for r in select * from (values
   (null,'placed','placed','same'), (null,'confirmed','confirmed','forward'), (null,'delivered','delivered','forward'), (null,'returned','refused','as_refused'),
   (null,'unknown','placed','unknown'), ('unknown','placed','placed','forward'), ('unknown','shipped','shipped','forward'), ('placed','unknown','placed','unknown'),
   ('placed','confirmed','confirmed','forward'), ('placed','shipped','shipped','forward'), ('placed','cancelled','cancelled','forward'), ('placed','unreachable','unreachable','forward'),
   ('unreachable','confirmed','confirmed','forward'), ('unreachable','cancelled','cancelled','forward'), ('unreachable','placed','unreachable','late'),
   ('confirmed','placed','confirmed','late'), ('confirmed','unreachable','confirmed','late'), ('confirmed','shipped','shipped','forward'), ('confirmed','cancelled','cancelled','forward'),
   ('confirmed','returned','refused','as_refused'), ('confirmed','confirmed','confirmed','same'),
   ('shipped','confirmed','shipped','late'), ('shipped','placed','shipped','late'), ('shipped','delivered','delivered','forward'), ('shipped','refused','refused','forward'),
   ('shipped','cancelled','refused','as_refused'), ('shipped','returned','refused','as_refused'), ('shipped','unreachable','shipped','late'),
   ('delivered','returned','returned','forward'), ('delivered','shipped','delivered','late'), ('delivered','confirmed','delivered','late'),
   ('delivered','refused','delivered','conflict'), ('delivered','cancelled','delivered','conflict'),
   ('refused','delivered','refused','conflict'), ('refused','returned','refused','covered'), ('refused','cancelled','refused','covered'), ('refused','shipped','refused','late'),
   ('cancelled','confirmed','cancelled','late'), ('cancelled','shipped','cancelled','conflict'), ('cancelled','delivered','cancelled','conflict'), ('cancelled','refused','cancelled','conflict'),
   ('returned','delivered','returned','late'), ('returned','refused','returned','covered'), ('returned','placed','returned','late')
 ) v(f, t, want_status, want_verdict) loop
   select y.status, y.verdict into st, vd from public.order_status_next(r.f, r.t) y;
   if st is distinct from r.want_status or vd is distinct from r.want_verdict then raise exception 'move % -> %: got % (%), want % (%)', r.f, r.t, st, vd, r.want_status, r.want_verdict; end if;
 end loop;

 -- 2. The guard, through the nightly read's own function. Order 910001: placed, shipped (the confirmation was missed),
 --    then a LATE "confirmed", then delivered, then a "cancelled" that must not reopen it, then returned.
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials)
 select 'sa', 'OS-sa-'||g, 900000500+g, 0, 'product', 'p'||g, jsonb_build_object('financials',fin), '{}'::jsonb, fin from generate_series(1,5) g;
 o := jsonb_build_object('woo_order_id',910001,'order_number','7001','status','placed','raw_status','processing','placed_at',t0,'modified_at',t0,'total_minor',12800,'delivery_minor',2800,
        'items',jsonb_build_array(jsonb_build_object('sku','OS-sa-1','quantity',1,'total_minor',10000)),'source',jsonb_build_object('source','snapchat'),'phone_hash',h);
 perform public.order_tracking_upsert('sa', jsonb_build_array(o));
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('status','shipped','raw_status','wc-shipped','modified_at',t0+interval '2 days')));
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('status','confirmed','raw_status','wc-confirmed','modified_at',t0+interval '2 days 1 hour')));
 select * into r from public.order_tracking where store_code='sa' and woo_order_id=910001;
 if r.status<>'shipped' or r.raw_status<>'wc-shipped' or r.shipped_at<>t0+interval '2 days' or r.closed_at is not null then raise exception 'late confirmed moved the order: %', to_jsonb(r); end if;
 if (select count(*) from public.order_status_events where woo_order_id=910001 and status='confirmed' and verdict='late' and not applied and to_status='shipped')<>1 then raise exception 'late report not written down'; end if;
 -- The same reports again: no new history.
 n := (select count(*) from public.order_status_events where woo_order_id=910001);
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('status','confirmed','raw_status','wc-confirmed','modified_at',t0+interval '2 days 1 hour')));
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('status','shipped','raw_status','wc-shipped','modified_at',t0+interval '2 days')));
 if (select count(*) from public.order_status_events where woo_order_id=910001)<>n or n<>3 then raise exception 'history not idempotent: % then %', n, (select count(*) from public.order_status_events where woo_order_id=910001); end if;
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('status','delivered','raw_status','completed','modified_at',t0+interval '4 days')));
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('status','cancelled','raw_status','cancelled','modified_at',t0+interval '5 days')));
 select * into r from public.order_tracking where store_code='sa' and woo_order_id=910001;
 if r.status<>'delivered' or r.delivered_at<>t0+interval '4 days' or r.closed_at<>t0+interval '4 days' or r.raw_status<>'completed' then raise exception 'closed order reopened: %', to_jsonb(r); end if;
 if (select count(*) from public.order_status_events where woo_order_id=910001 and verdict='conflict' and status='cancelled' and not applied)<>1 then raise exception 'conflict not written down'; end if;
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('status','returned','raw_status','refunded','modified_at',t0+interval '8 days')));
 select * into r from public.order_tracking where store_code='sa' and woo_order_id=910001;
 if r.status<>'returned' or r.delivered_at<>t0+interval '4 days' then raise exception 'return after delivery: %', to_jsonb(r); end if;
 -- Order 910002 left and was then cancelled: the parcel comes back unpaid, so it is refused, not cancelled.
 -- Order 910003 is first seen as "returned" without ever being delivered: refused too.
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('woo_order_id',910002,'order_number','7002','status','shipped','raw_status','wc-shipped','modified_at',t0+interval '2 days')));
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('woo_order_id',910002,'order_number','7002','status','cancelled','raw_status','cancelled','modified_at',t0+interval '3 days')));
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('woo_order_id',910003,'order_number','7003','status','returned','raw_status','wc-returned','modified_at',t0+interval '6 days')));
 if (select array_agg(status order by woo_order_id) from public.order_tracking where woo_order_id in (910002,910003))<>array['refused','refused']
    or (select count(*) from public.order_status_events where woo_order_id in (910002,910003) and verdict='as_refused' and applied and to_status='refused')<>2
    or (select delivered_at from public.order_tracking where woo_order_id=910003) is not null then raise exception 'as_refused'; end if;
 -- The history is append-only, and says where each report came from.
 begin update public.order_status_events set verdict='forward' where woo_order_id=910001; raise exception 'history was changed';
 exception when insufficient_privilege then null; end;
 begin delete from public.order_status_events where woo_order_id=910001; raise exception 'history was deleted';
 exception when insufficient_privilege then null; end;
 if exists(select 1 from public.order_status_events where woo_order_id=910001 and source<>'order_site') then raise exception 'source'; end if;
 -- The names the order site used were written to the mapping table: WooCommerce's own are settled, the others wait.
 if (select status from public.order_status_map where raw_status='completed')<>'delivered'
    or (select jsonb_build_object('s',status,'g',guess,'b',basis) from public.order_status_map where raw_status='shipped')<>'{"s":null,"g":"shipped","b":"seen"}'::jsonb then
   raise exception 'mapping table %', (select jsonb_agg(to_jsonb(m)) from public.order_status_map m);
 end if;

 -- 3. The sync side's own function: service role only; an order nobody read yet is not invented.
 if has_function_privilege('anon','public.order_status_report(text,bigint,text,timestamptz,text,text,text)','execute')
    or has_function_privilege('authenticated','public.order_status_report(text,bigint,text,timestamptz,text,text,text)','execute')
    or not has_function_privilege('service_role','public.order_status_report(text,bigint,text,timestamptz,text,text,text)','execute') then raise exception 'order_status_report grants'; end if;
 res := public.order_status_report('sa', 999999, 'completed', now());
 if (res->>'known')::boolean or exists(select 1 from public.order_tracking where woo_order_id=999999) then raise exception 'unknown order %', res; end if;
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('woo_order_id',910004,'order_number','7004')));
 res := public.order_status_report('sa', 910004, 'wc-confirmed', t0+interval '1 day', 'confirmed');
 if not (res->>'applied')::boolean or res->>'verdict'<>'forward' or res->>'status'<>'confirmed' then raise exception 'report 1 %', res; end if;
 res := public.order_status_report('sa', 910004, 'wc-confirmed', t0+interval '1 day', 'confirmed');
 if (res->>'applied')::boolean or res->>'verdict'<>'same' then raise exception 'report twice %', res; end if;
 -- "completed" is settled by the mapping table, whatever the reader guessed.
 res := public.order_status_report('sa', 910004, 'completed', t0+interval '4 days', 'unknown', 'order_site_hourly');
 if res->>'status'<>'delivered' or (select confirmed_at from public.order_tracking where woo_order_id=910004)<>t0+interval '1 day'
    or (select delivered_at from public.order_tracking where woo_order_id=910004)<>t0+interval '4 days' then raise exception 'report 2 %', res; end if;
 -- A report that is older than what we hold does not move the order's clock back.
 res := public.order_status_report('sa', 910004, 'wc-shipped', t0+interval '2 days', 'shipped');
 if (res->>'applied')::boolean or res->>'verdict'<>'late' or (select modified_at from public.order_tracking where woo_order_id=910004)<>t0+interval '4 days' then raise exception 'older report %', res; end if;
 begin perform public.order_status_report('sa', 910004, 'completed', now(), 'delivered', 'owner'); raise exception 'a report posed as the owner';
 exception when invalid_parameter_value then null; end;

 -- 4. A name nobody knows: the order waits as "unknown"; the owner says what the name means and the order follows.
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('woo_order_id',910005,'order_number','7005','status','unknown','raw_status','wc-taager-x1','modified_at',t0+interval '1 day')));
 if (select status from public.order_tracking where woo_order_id=910005)<>'unknown' or (select status from public.order_status_map where raw_status='taager-x1') is not null then raise exception 'unknown name'; end if;
 begin perform public.brain_order_status_map_set('wc-taager-x1','shipped'); raise exception 'anyone set a mapping';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 res := public.brain_order_status_map_set('wc-taager-x1','shipped','seen on the G1 order');
 if (res->>'orders_changed')::int<>1 or (select status from public.order_tracking where woo_order_id=910005)<>'shipped'
    or (select shipped_at from public.order_tracking where woo_order_id=910005)<>t0+interval '1 day'
    or (select basis from public.order_status_map where raw_status='taager-x1')<>'owner'
    or not exists(select 1 from public.order_status_events where woo_order_id=910005 and verdict='remapped' and actor=u) then raise exception 'mapping %', res; end if;
 -- From now on the name is settled for every reading.
 perform public.order_tracking_upsert('sa', jsonb_build_array(o || jsonb_build_object('woo_order_id',910006,'order_number','7006','status','unknown','raw_status','wc-taager-x1','modified_at',t0+interval '1 day')));
 if (select status from public.order_tracking where woo_order_id=910006)<>'shipped' then raise exception 'settled name not used'; end if;

 -- 5. The owner corrects one order by hand: a reason is required; the correction is in the history with his id.
 begin perform public.brain_order_status_correct('sa','7002','delivered','x'); raise exception 'correction without a reason';
 exception when invalid_parameter_value then null; end;
 begin perform public.brain_order_status_correct('sa','no-such-order','delivered','the courier confirmed delivery'); raise exception 'correction of nothing';
 exception when invalid_parameter_value then null; end;
 res := public.brain_order_status_correct('sa','7002','delivered','the courier confirmed delivery on the second visit');
 select * into r from public.order_tracking where woo_order_id=910002;
 if not (res->>'changed')::boolean or r.status<>'delivered' or r.delivered_at is null
    or not exists(select 1 from public.order_status_events where woo_order_id=910002 and verdict='corrected' and actor=u and from_status='refused' and to_status='delivered' and reason like 'the courier%') then
   raise exception 'correction % %', res, to_jsonb(r); end if;
 -- A correction can step back: the order is open again and the times of the steps it is no longer past are cleared.
 perform public.brain_order_status_correct('sa','910002','confirmed','entered on the wrong order');
 select * into r from public.order_tracking where woo_order_id=910002;
 if r.status<>'confirmed' or r.closed_at is not null or r.delivered_at is not null or r.shipped_at is not null or r.confirmed_at is null then raise exception 'step back %', to_jsonb(r); end if;
 -- Another store's owner, or nobody, corrects nothing.
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid(),'role','authenticated')::text,true);
 begin perform public.brain_order_status_correct('sa','7002','delivered','not my store at all'); raise exception 'a stranger corrected an order';
 exception when insufficient_privilege then null; end;
 begin perform public.brain_order_status_report('sa', 30); raise exception 'a stranger read the report';
 exception when insufficient_privilege then null; end;
 begin perform public.brain_set_refused_parcel_cost('sa', 100); raise exception 'a stranger set a cost';
 exception when insufficient_privilege then null; end;
 if has_function_privilege('anon','public.brain_order_status_report(text,integer,integer)','execute') or has_function_privilege('anon','public.brain_order_status_correct(text,text,text,text)','execute')
    or has_function_privilege('anon','public.brain_order_status_map_set(text,text,text)','execute') or has_function_privilege('anon','public.order_outcomes_pending(text,text,integer)','execute')
    or has_function_privilege('authenticated','public.order_outcomes_pending(text,text,integer)','execute') or has_function_privilege('authenticated','public.order_status_mapping()','execute')
    or has_function_privilege('anon','public.order_status_next(text,text)','execute') or has_function_privilege('authenticated','public.order_status_key(text)','execute')
    or has_table_privilege('anon','public.order_status_events','select') or has_table_privilege('authenticated','public.order_status_events','select')
    or has_table_privilege('anon','public.order_status_map','select') or has_table_privilege('authenticated','public.order_outcome_events','select') then raise exception 'grants'; end if;

 -- 6. The customer's order page. The order was placed through the storefront (store_orders) and reached the order
 --    site as 910001; only the order number TOGETHER WITH the order's event id opens it.
 insert into public.store_orders(store_code,order_number,event_id,status,gate_action,subtotal_minor,delivery_minor,total_minor,items,phone_hash,basket_hash,connector_order_id,created_at) values
  ('sa','SA-7000001',ev,'sent','allow',10000,2800,12800,'[{"sku":"OS-sa-1","slug":"os-one","quantity":1,"total_minor":10000}]',h,h,910001,t0),
  ('sa','SA-7000002','bbbbbbbb-1111-4222-8333-444444444444','sent','allow',10000,2800,12800,'[{"sku":"OS-sa-1","slug":"os-one","quantity":2,"total_minor":10000}]',h,h,null,t0),
  ('sa','SA-7000003','cccccccc-1111-4222-8333-444444444444','refused','refuse',10000,2800,12800,'[]',h,h,null,t0);
 if not has_function_privilege('anon','public.public_order_status(text,text,uuid)','execute') then raise exception 'anon cannot read an order status'; end if;
 if public.public_order_status('sa','SA-7000001','bbbbbbbb-1111-4222-8333-444444444444') is not null    -- another order's id
    or public.public_order_status('sa','SA-7000002',ev) is not null                                        -- another order's number
    or public.public_order_status('ae','SA-7000001',ev) is not null or public.public_order_status('sa','SA-7000001',null) is not null
    or public.public_order_status('sa','7001',ev) is not null
    or public.public_order_status('sa','SA-7000003','cccccccc-1111-4222-8333-444444444444') is not null then raise exception 'an order opened without both keys'; end if;
 res := public.public_order_status('sa','SA-7000001',ev);
 if res->>'status'<>'returned' or res->>'order_number'<>'SA-7000001'
    or (select jsonb_agg(s->>'status') from jsonb_array_elements(res->'steps') s)<>'["placed","shipped","delivered","returned"]'::jsonb
    or (res->'steps'->2->>'at')::timestamptz<>t0+interval '4 days' then raise exception 'customer steps %', res; end if;
 -- Nothing but the number, the status and the steps: no person, item, amount, cost, profit, source or site id.
 if (select array_agg(k order by k) from jsonb_object_keys(res) k)<>array['order_number','status','steps']
    or exists(select 1 from jsonb_array_elements(res->'steps') s, jsonb_object_keys(s) k where k not in ('status','at'))
    or res::text ~* 'phone|profit|cost|sku|total|snapchat|910001|7001|cdcdcd' then raise exception 'customer answer carries too much %', res; end if;
 -- An order the order site has not been read for yet: placed, at the time it was sent.
 res := public.public_order_status('sa','SA-7000002','bbbbbbbb-1111-4222-8333-444444444444');
 if res->>'status'<>'placed' or jsonb_array_length(res->'steps')<>1 or (res->'steps'->0->>'at')::timestamptz<>t0 then raise exception 'placed only %', res; end if;

 -- 7. For the ad platforms: one row per order and outcome, offered only for orders placed through the storefront.
 if (select array_agg(status order by id) from public.order_outcome_events where woo_order_id=910001)<>array['delivered','returned'] then raise exception 'outcomes of 910001'; end if;
 res := public.order_outcomes_pending('sa','meta');
 if jsonb_array_length(res)<>2 or res->0->>'order_number'<>'SA-7000001' or res->0->>'status'<>'delivered' or (res->0->>'total_minor')::int<>12800
    or res->0->'slugs'<>'["os-one"]'::jsonb or (res->0->>'pieces')::int<>1 or res::text ~* 'phone|profit|cost' then raise exception 'outcomes pending %', res; end if;
 n := public.order_outcomes_sent(array[(res->0->>'id')::bigint],'meta');
 if n<>1 or jsonb_array_length(public.order_outcomes_pending('sa','meta'))<>1 or jsonb_array_length(public.order_outcomes_pending('sa','snap'))<>2 then raise exception 'outcomes sent'; end if;

 -- 8. The owner's report on a seeded dataset: 360 orders in three stores (120 each: 5 products x 8 outcomes x 3),
 --    one product with a single refused order, and 20 old orders outside the 30-day window.
 --    Outcomes per product: 0-2 delivered, 3 refused, 4 cancelled, 5 delivered then returned, 6 shipped (on its way),
 --    7 no answer. Product 1 of each store is the bad one: its outcomes 0 and 1 are refused too.
 delete from public.order_outcome_events where store_code='sa';
 -- (the orders of parts 2-5 stay out of the numbers below: they are older than the window used here)
 update public.order_tracking set placed_at = now() - interval '200 days' where store_code='sa' and woo_order_id between 910001 and 910006;
 for st in select unnest(array['sa','ae','eg']) loop
   create temp table seed on commit drop as
   select 920000 + g as id, 'OS-'||st||'-'||(1 + g % 5) as sku, g % 5 as a, (g / 5) % 8 as b from generate_series(0, 119) g;
   -- Reading 1: every order placed.
   perform public.order_tracking_upsert(st, (select jsonb_agg(jsonb_build_object('woo_order_id',id,'order_number',id::text,'status','placed','raw_status','processing','placed_at',t0,'modified_at',t0,
     'total_minor',12800,'delivery_minor',2800,'items',jsonb_build_array(jsonb_build_object('sku',sku,'quantity',1,'total_minor',10000)),'source',jsonb_build_object('source','snapchat'))) from seed));
   -- Reading 2: the confirmation call. Confirmed, cancelled or no answer.
   perform public.order_tracking_upsert(st, (select jsonb_agg(jsonb_build_object('woo_order_id',id,'order_number',id::text,'placed_at',t0,'modified_at',t0+interval '1 day',
     'status',case b when 4 then 'cancelled' when 7 then 'unreachable' else 'confirmed' end,'raw_status',case b when 4 then 'cancelled' when 7 then 'wc-no-answer' else 'wc-confirmed' end)) from seed));
   -- Reading 3: shipped. Reading 4: the door. Reading 5: returns.
   perform public.order_tracking_upsert(st, (select jsonb_agg(jsonb_build_object('woo_order_id',id,'order_number',id::text,'placed_at',t0,'modified_at',t0+interval '2 days','status','shipped','raw_status','wc-shipped')) from seed where b not in (4,7)));
   perform public.order_tracking_upsert(st, (select jsonb_agg(jsonb_build_object('woo_order_id',id,'order_number',id::text,'placed_at',t0,'modified_at',t0+interval '4 days',
     'status',case when b = 3 or (a = 0 and b in (0,1)) then 'refused' else 'delivered' end,'raw_status',case when b = 3 or (a = 0 and b in (0,1)) then 'wc-refused' else 'completed' end)) from seed where b not in (4,6,7)));
   perform public.order_tracking_upsert(st, (select jsonb_agg(jsonb_build_object('woo_order_id',id,'order_number',id::text,'placed_at',t0,'modified_at',t0+interval '8 days','status','returned','raw_status','refunded')) from seed where b = 5));
   drop table seed;
 end loop;
 perform public.order_tracking_upsert('sa', jsonb_build_array(jsonb_build_object('woo_order_id',930001,'order_number','930001','status','refused','raw_status','wc-refused','placed_at',t0,'modified_at',t0+interval '4 days',
   'total_minor',12800,'delivery_minor',2800,'items',jsonb_build_array(jsonb_build_object('sku','OS-sa-solo','quantity',1,'total_minor',10000)))));
 perform public.order_tracking_upsert('sa', (select jsonb_agg(jsonb_build_object('woo_order_id',940000+g,'order_number',(940000+g)::text,'status','delivered','raw_status','completed','placed_at',old0,'modified_at',old0+interval '4 days',
   'total_minor',12800,'delivery_minor',2800,'items',jsonb_build_array(jsonb_build_object('sku','OS-sa-old','quantity',1,'total_minor',10000)))) from generate_series(1,20) g));
 if (select count(*) from public.order_tracking where woo_order_id >= 920000)<>381 then raise exception 'seed size %', (select count(*) from public.order_tracking where woo_order_id >= 920000); end if;

 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 res := public.brain_order_status_report('sa', 30);
 -- Totals of the 121 Saudi orders in the window. Per product of 24: delivered and kept 9, refused 3, cancelled 3,
 -- returned 3, on its way 3, no answer 3. The bad product: delivered and kept 3, refused 9.
 --   placed 121; confirmed 90 + 1; shipped 90 + 1; delivered (ever) 4 x 12 + 6 = 54; refused 4 x 3 + 9 + 1 = 22;
 --   cancelled 15 + 15 no answer = 30; returned 15; still open 15.
 p := res->'totals';
 if (p->>'placed')::int<>121 or (p->>'confirmed')::int<>91 or (p->>'shipped')::int<>91 or (p->>'delivered')::int<>54 or (p->>'refused')::int<>22
    or (p->>'cancelled')::int<>30 or (p->>'no_answer')::int<>15 or (p->>'returned')::int<>15 or (p->>'open')::int<>15
    or (p->>'confirmation_rate')::numeric<>round(91/121.0,4) or (p->>'delivery_rate')::numeric<>round(54/91.0,4) or (p->>'refusal_rate')::numeric<>round(22/91.0,4)
    or (p->>'return_rate')::numeric<>round(15/54.0,4) then raise exception 'totals %', p; end if;
 -- Money. Delivered and kept: 39 orders x 100.00 SAR of products = 3,900 SAR = $1,040.00. Profit per order:
 -- 100 - 60 (Taager's cost) - 15% VAT on the 20 above Taager's minimum of 80 = 37.00 SAR; 39 x 37 = 1,443 SAR = $384.80.
 if (p->>'delivered_revenue_usd')::numeric<>1040.00 or (p->>'delivered_profit_usd')::numeric<>384.80 or (p->>'delivered_without_cost')::int<>0
    or p->'refused_cost_usd'<>'null'::jsonb or res->'refused_parcel_cost_usd'<>'null'::jsonb then raise exception 'money %', p; end if;
 -- The bad product leads; the single refused order (100% refused, but one order) does not top the list.
 p := res->'products'->0;
 if p->>'sku'<>'OS-sa-1' or not (p->>'enough')::boolean or (p->>'placed')::int<>24 or (p->>'confirmed')::int<>18 or (p->>'shipped')::int<>18 or (p->>'delivered')::int<>6
    or (p->>'refused')::int<>9 or (p->>'cancelled')::int<>6 or (p->>'no_answer')::int<>3 or (p->>'returned')::int<>3 or (p->>'open')::int<>3
    or (p->>'refusal_rate')::numeric<>0.5 or (p->>'delivery_rate')::numeric<>0.3333 or (p->>'return_rate')::numeric<>0.5 or (p->>'confirmation_rate')::numeric<>0.75
    or (p->>'delivered_revenue_usd')::numeric<>80.00 or (p->>'delivered_profit_usd')::numeric<>29.60 then raise exception 'worst product %', p; end if;
 p := res->'products'->1;
 if (p->>'placed')::int<>24 or (p->>'delivered')::int<>12 or (p->>'refused')::int<>3 or (p->>'refusal_rate')::numeric<>0.1667 or (p->>'delivery_rate')::numeric<>0.6667
    or (p->>'return_rate')::numeric<>0.25 or (p->>'delivered_revenue_usd')::numeric<>240.00 or (p->>'delivered_profit_usd')::numeric<>88.80 then raise exception 'ordinary product %', p; end if;
 if jsonb_array_length(res->'products')<>6 or res->'products'->5->>'sku'<>'OS-sa-solo' or (res->'products'->5->>'enough')::boolean or (res->'products'->5->>'refusal_rate')::numeric<>1 then
   raise exception 'one order topped the list: %', (select jsonb_agg(x->>'sku') from jsonb_array_elements(res->'products') x); end if;
 -- With the threshold at 1 the single order does lead: the threshold is what keeps it down.
 if public.brain_order_status_report('sa', 30, 1)->'products'->0->>'sku'<>'OS-sa-solo' then raise exception 'threshold'; end if;
 -- The names read in the window, the unsettled ones first; and the conflicts of the window (none in the seed).
 if res->'status_names'->0->'status'<>'null'::jsonb or not exists(select 1 from jsonb_array_elements(res->'status_names') x where x->>'raw_status'='completed' and x->>'status'='delivered' and x->>'basis'='woo_core')
    or not exists(select 1 from jsonb_array_elements(res->'status_names') x where x->>'raw_status'='no-answer' and x->>'guess'='unreachable' and x->'status'='null'::jsonb) then raise exception 'status names %', res->'status_names'; end if;
 if jsonb_array_length(res->'conflicts')<>1 or res->'conflicts'->0->>'reported'<>'cancelled' or res->'conflicts'->0->>'stands'<>'returned' then raise exception 'conflicts %', res->'conflicts'; end if;
 -- The report holds no customer: no phone hash, no traffic source.
 if res::text ~* 'phone|snapchat|cdcdcd' then raise exception 'report carries customer data'; end if;
 -- Periods: 7 days holds nothing (the seed is 10 days old), 90 days adds the 20 old delivered orders.
 if (public.brain_order_status_report('sa', 7)->'totals'->>'placed')::int<>0 or public.brain_order_status_report('sa', 7)->'totals'->'refusal_rate'<>'null'::jsonb
    or (public.brain_order_status_report('sa', 90)->'totals'->>'placed')::int<>141 or (public.brain_order_status_report('sa', 90)->'totals'->>'delivered')::int<>74 then raise exception 'periods'; end if;
 -- Another store: its own 120 orders, no profit (Taager's cost of these products is not in the fixture), counted as such.
 p := public.brain_order_status_report('ae', 30)->'totals';
 if (p->>'placed')::int<>120 or (p->>'refused')::int<>21 or (p->>'delivered')::int<>54 or p->'delivered_profit_usd'<>'null'::jsonb or (p->>'delivered_without_cost')::int<>39
    or (p->>'delivered_revenue_usd')::numeric<>round(3900/3.6725,2) then raise exception 'ae totals %', p; end if;
 -- Refused parcels in money, only once the owner records what one costs (here 28.00 SAR = $7.47 each).
 perform public.brain_set_refused_parcel_cost('sa', 2800);
 res := public.brain_order_status_report('sa', 30);
 if (res->>'refused_parcel_cost_usd')::numeric<>7.47 or (res->'totals'->>'refused_cost_usd')::numeric<>round(22*2800/375.0,2) or (res->'products'->0->>'refused_cost_usd')::numeric<>67.20
    or not exists(select 1 from public.store_commerce_facts_log where store_code='sa' and field='refused_parcel_cost_minor' and value='2800' and changed_by=u) then raise exception 'refused cost %', res->'totals'; end if;
 -- One outcome row per order and outcome in the seed: 54 delivered + 22 refused + 15 returned in Saudi Arabia.
 if (select jsonb_object_agg(x.status, x.cnt) from (select status, count(*) as cnt from public.order_outcome_events where store_code='sa' and woo_order_id between 920000 and 939999 group by status) x)
    <>'{"delivered":54,"refused":22,"returned":15}'::jsonb then raise exception 'seed outcomes'; end if;
 -- The older report still reads the same orders (its numbers are its own; it must not break).
 if (public.brain_order_report('sa', 30)->>'orders')::int<>121 then raise exception 'brain_order_report'; end if;
end $$;
rollback;
