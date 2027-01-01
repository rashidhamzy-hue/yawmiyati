-- Takes back 20270130090000_test_orders_whole.sql. Deploy the older `submit.ts` with it: the newer one sends the phone's mark, which the older function does not take.
CREATE OR REPLACE FUNCTION public.order_status_by_phone(p_store text, p_order_number text, p_phone_hash text, p_caller_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_order public.store_orders; v_answer jsonb; v_match boolean := false;
  c_per_order constant integer := 5; c_per_phone constant integer := 10; c_per_caller constant integer := 30; c_order_all constant integer := 40; c_phone_all constant integer := 60;
begin
  if coalesce(p_order_number, '') !~ '^[A-Z]{2}-[0-9]{7}$' or coalesce(p_phone_hash, '') !~ '^[0-9a-f]{64}$' or coalesce(p_caller_hash, '') !~ '^[0-9a-f]{64}$'
     or not exists (select 1 from public.stores s where s.code = p_store) then
    return jsonb_build_object('result', 'not_found');
  end if;
  -- One try at a time per order number and per phone: a burst of parallel tries cannot slip past the counts.
  perform pg_advisory_xact_lock(hashtextextended('order_lookup:' || p_store || ':' || p_order_number, 0));
  perform pg_advisory_xact_lock(hashtextextended('order_lookup_phone:' || p_phone_hash, 0));
  delete from public.order_lookup_attempts a where a.created_at < now() - interval '1 day';
  -- Only wrong tries count, and a stranger's wrong tries close the door to the stranger, not to her: the limit for everybody together is far higher.
  if exists (select 1 from (select count(*) as n, count(*) filter (where a.caller_hash = p_caller_hash) as mine from public.order_lookup_attempts a where a.store_code = p_store and a.order_number = p_order_number and not a.matched and a.created_at > now() - interval '1 hour') x where x.mine >= c_per_order or x.n >= c_order_all)
     or exists (select 1 from (select count(*) as n, count(*) filter (where a.caller_hash = p_caller_hash) as mine from public.order_lookup_attempts a where a.phone_hash = p_phone_hash and not a.matched and a.created_at > now() - interval '1 hour') x where x.mine >= c_per_phone or x.n >= c_phone_all)
     or (select count(*) from public.order_lookup_attempts a where a.caller_hash = p_caller_hash and not a.matched and a.created_at > now() - interval '1 hour') >= c_per_caller then
    return jsonb_build_object('result', 'limited');
  end if;
  -- The same read whether the order exists or not; the phone is compared as a whole (two 64-character hashes).
  select * into v_order from public.store_orders s where s.store_code = p_store and s.order_number = p_order_number;
  if found and v_order.phone_hash = p_phone_hash then
    -- The steps, exactly as the browser that placed the order gets them. Null for an order that was never placed
    -- (refused by the quality filter, or never reached the order site): that is "not found" too.
    v_answer := public.public_order_status(p_store, v_order.order_number, v_order.event_id);
    v_match := v_answer is not null;
  end if;
  insert into public.order_lookup_attempts(store_code, order_number, phone_hash, caller_hash, matched) values (p_store, p_order_number, p_phone_hash, p_caller_hash, v_match);
  if v_match then
    return jsonb_build_object('result', 'found', 'order', jsonb_build_object('order_number', v_answer->'order_number', 'status', v_answer->'status', 'steps', v_answer->'steps'));
  end if;
  return jsonb_build_object('result', 'not_found');
end $function$
;
CREATE OR REPLACE FUNCTION public.public_order_status(p_store text, p_order_number text, p_event_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_order public.store_orders; v_track public.order_tracking; v_steps jsonb; v_status text;
begin
  if p_event_id is null or coalesce(p_order_number, '') !~ '^[A-Z]{2}-[0-9]{7}$' then return null; end if;
  select * into v_order from public.store_orders s where s.store_code = p_store and s.event_id = p_event_id and s.order_number = p_order_number;
  -- An order the quality filter refused, or one that never reached the order site, was never placed.
  if not found or v_order.status = 'refused' then return null; end if;
  if v_order.status = 'failed' and not exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (v_order.store_code, v_order.order_number)) then return null; end if;
  if v_order.connector_order_id is not null then
    select * into v_track from public.order_tracking o where o.store_code = p_store and o.woo_order_id = v_order.connector_order_id;
  end if;
  if v_track.woo_order_id is null then
    return jsonb_build_object('order_number', v_order.order_number, 'status', 'placed', 'steps', jsonb_build_array(jsonb_build_object('status', 'placed', 'at', v_order.created_at)));
  end if;
  v_status := case when v_track.status = 'unknown' then 'placed' else v_track.status end;
  -- The steps on the way to where the order stands, each with the first time it was reported. A step nobody
  -- reported (the nightly read can miss one) is left out here; the page shows it as passed, without a date.
  select jsonb_agg(jsonb_build_object('status', x.to_status, 'at', x.at) order by x.at, x.id) into v_steps
    from (select e.to_status, min(e.at) as at, min(e.id) as id from public.order_status_events e
           where e.store_code = p_store and e.woo_order_id = v_track.woo_order_id and e.applied group by e.to_status) x
   where x.to_status = any(case v_status
           when 'confirmed' then array['confirmed'] when 'shipped' then array['confirmed', 'shipped'] when 'delivered' then array['confirmed', 'shipped', 'delivered']
           when 'returned' then array['confirmed', 'shipped', 'delivered', 'returned'] when 'refused' then array['confirmed', 'shipped', 'refused']
           when 'lost' then array['confirmed', 'shipped', 'lost'] when 'cancelled' then array['confirmed', 'cancelled'] when 'unreachable' then array['unreachable'] else array[]::text[] end);
  return jsonb_build_object('order_number', v_order.order_number, 'status', v_status,
    'steps', jsonb_build_array(jsonb_build_object('status', 'placed', 'at', v_order.created_at)) || coalesce(v_steps, '[]'::jsonb)) || coalesce(case when v_status = 'cancelled' then public.stock_order_note(p_store, v_order.order_number) end, '{}'::jsonb);
end $function$
;
drop function public.owner_test_orders();
drop function public.order_test_begin(text, uuid, uuid, jsonb, jsonb, text);
CREATE OR REPLACE FUNCTION public.order_test_begin(p_store text, p_event_id uuid, p_owner uuid, p_gate jsonb, p_quote jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_row public.store_test_orders; v_number text; v_try integer := 0; v_action text := p_gate->>'action';
begin
  if p_owner is null or not exists (select 1 from public.dashboard_members m where m.user_id = p_owner and m.store_code = p_store) then
    raise exception 'not_owner' using errcode = '42501';
  end if;
  if not exists (select 1 from public.stores s where s.code = p_store and s.catalog_release_enabled) then raise exception 'store_hidden' using errcode = '42501'; end if;
  if p_event_id is null or jsonb_typeof(p_quote) <> 'object' or jsonb_typeof(p_quote->'items') <> 'array' or jsonb_array_length(p_quote->'items') not between 1 and 60
     or v_action is null or v_action not in ('allow', 'confirm_whatsapp', 'hold', 'refuse') then
    raise exception 'invalid_order' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('test:' || p_store || ':' || p_event_id::text, 0));
  select * into v_row from public.store_test_orders o where o.store_code = p_store and o.event_id = p_event_id;
  if found then return jsonb_build_object('order_number', v_row.order_number, 'action', v_row.would_do, 'total_minor', v_row.total_minor, 'existing', true, 'test', true); end if;
  loop
    v_number := upper(p_store) || '-' || (1000000 + floor(random() * 9000000))::bigint::text;
    exit when not exists (select 1 from public.store_orders o where o.store_code = p_store and o.order_number = v_number)
          and not exists (select 1 from public.store_test_orders o where o.store_code = p_store and o.order_number = v_number);
    v_try := v_try + 1;
    if v_try > 20 then raise exception 'order_number_unavailable'; end if;
  end loop;
  insert into public.store_test_orders(store_code, order_number, event_id, created_by, would_do, would_reasons, subtotal_minor, delivery_minor, total_minor, saving_minor, free_delivery, items)
  values (p_store, v_number, p_event_id, p_owner, v_action, coalesce((select array_agg(x) from jsonb_array_elements_text(p_gate->'reasons') x), '{}'),
          (p_quote->>'subtotal_minor')::bigint, (p_quote->>'delivery_minor')::bigint, (p_quote->>'total_minor')::bigint, coalesce((p_quote->>'saving_minor')::bigint, 0),
          nullif(p_quote->>'free_delivery', ''),
          -- Only what was ordered: slug, SKU, quantity, line total. Nothing a person typed.
          (select coalesce(jsonb_agg(jsonb_build_object('slug', i->>'slug', 'sku', i->>'sku', 'quantity', (i->>'quantity')::integer, 'total_minor', (i->>'total_minor')::bigint)), '[]'::jsonb)
             from jsonb_array_elements(p_quote->'items') i));
  return jsonb_build_object('order_number', v_number, 'action', v_action, 'total_minor', (p_quote->>'total_minor')::bigint, 'existing', false, 'test', true);
end $function$;
revoke all on function public.order_test_begin(text, uuid, uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.order_test_begin(text, uuid, uuid, jsonb, jsonb) to service_role;
alter table public.store_test_orders drop column phone_hash;
