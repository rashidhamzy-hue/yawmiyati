-- Undo of 20270112100000_one_rate.sql: the dollar rates without a source, order risk at the rate of the prices again.
CREATE OR REPLACE FUNCTION public.order_risk(p_store text, p_phone_hash text, p_browser_hash text, p_basket_hash text, p_facts jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r jsonb; strong integer; medium integer; weak integer; v_refused integer; v_points integer := 0; v_false integer := 0; v_signs text[] := '{}'; v_usd numeric;
  v_since timestamptz; v_n integer; v_bad integer; v_done integer; v_conn text := p_facts->>'connection'; v_first timestamptz; v_flood boolean := false; v_busy boolean := false;
begin
  if not exists (select 1 from public.stores where code = p_store) then raise exception 'unknown_store' using errcode = '22023'; end if;
  select jsonb_object_agg(x.key, x.value) into r from public.order_safety_rules x;
  strong := (r->>'weight_strong')::integer; medium := (r->>'weight_medium')::integer; weak := (r->>'weight_weak')::integer;
  v_refused := public.customer_undelivered(p_phone_hash);
  if v_refused >= 2 then return jsonb_build_object('action', 'refuse', 'reasons', '["refused_twice"]'::jsonb, 'undelivered_90d', v_refused); end if;
  select coalesce(x.unblocked_at, '-infinity') into v_since from public.customer_risk x where x.phone_hash = p_phone_hash;
  v_since := greatest(coalesce(v_since, '-infinity'), now() - interval '90 days');

  -- This phone's own history. A delivered order after the refused one clears it.
  if v_refused = 1 and not exists (select 1 from public.order_tracking o where o.phone_hash = p_phone_hash and o.status = 'delivered'
       and coalesce(o.closed_at, o.modified_at) > (select max(coalesce(x.closed_at, x.modified_at)) from public.order_tracking x where x.phone_hash = p_phone_hash and x.status = 'refused')) then
    v_signs := v_signs || 'refused_before'::text; v_points := v_points + medium; end if;
  select count(*) filter (where o.status = 'unreachable') into v_n from public.order_tracking o where o.phone_hash = p_phone_hash and coalesce(o.closed_at, o.modified_at) > v_since;
  if v_n >= 2 then v_signs := v_signs || 'no_answer_before'::text; v_points := v_points + weak; end if;
  if exists (select 1 from public.order_quality_queue q where q.phone_hash = p_phone_hash and q.status = 'cancelled' and q.decided_by is not null and q.decided_at > v_since) then
    v_signs := v_signs || 'cancelled_before'::text; v_points := v_points + medium; end if;

  -- How many, how fast. An order that was refused, or surely never reached the order site, is not counted.
  select count(*), min(a.created_at) filter (where a.basket_hash = p_basket_hash and a.store_code = p_store and a.created_at > now() - make_interval(mins => (r->>'repeat_minutes')::integer))
    into v_n, v_first
    from public.order_attempts a left join public.store_orders o on (o.store_code, o.order_number) = (a.store_code, a.order_ref)
   where a.phone_hash = p_phone_hash and a.created_at > now() - interval '1 hour' and a.decision in ('allow', 'confirm_whatsapp', 'hold') and (coalesce(o.status, 'sent') <> 'failed' or o.failure like 'unknown%' or exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (o.store_code, o.order_number)));
  if v_first is not null then v_signs := v_signs || 'duplicate_order'::text; v_points := v_points + strong; end if;
  if v_n >= (r->>'phone_hour')::integer then v_signs := v_signs || 'too_many_orders_phone'::text; v_points := v_points + strong; end if;
  -- Pieces this phone keeps from others: its reserved ones that Taager has not taken yet, and the ones of this order. Per phone only, never per connection.
  if coalesce((select k.enabled from public.stock_rules k where k.store_code = p_store), false) then
    select coalesce(sum(h.pieces), 0) into v_n from public.stock_holds h join public.store_orders o on (o.store_code, o.order_number) = (h.store_code, h.order_number)
     where o.phone_hash = p_phone_hash and h.released_at is null and h.taken_at is null;
    if v_n + coalesce((p_facts->>'pieces')::integer, 0) >= (r->>'phone_pieces')::integer then v_signs := v_signs || 'too_many_pieces_phone'::text; v_points := v_points + strong; end if;
  end if;
  if v_conn ~ '^[0-9a-f]{64}$' then
    select count(*) into v_n from public.order_attempts a where a.connection_hash = v_conn and a.created_at > now() - interval '1 hour';
    if v_n >= (r->>'connection_flood')::integer then v_flood := true; v_signs := v_signs || 'connection_flood'::text; v_points := v_points + strong;
    elsif v_n >= (r->>'connection_hour')::integer then v_signs := v_signs || 'many_orders_connection'::text; v_points := v_points + weak; v_busy := true; end if;
    -- The same connection's orders of the week that ended badly, when they are most of those that ended.
    select count(*) filter (where t.status in ('refused', 'unreachable') or (q.status = 'cancelled' and q.decided_by is not null)), count(*) filter (where t.status in ('refused', 'unreachable', 'delivered', 'returned', 'confirmed', 'shipped') or q.status = 'cancelled')
      into v_bad, v_done
      from public.order_attempts a join public.store_orders o on (o.store_code, o.order_number) = (a.store_code, a.order_ref)
      left join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id)
      left join public.order_quality_queue q on (q.store_code, q.order_ref) = (a.store_code, a.order_ref)
     where a.connection_hash = v_conn and a.created_at > now() - interval '7 days';
    if v_bad >= (r->>'trouble_orders')::integer and v_bad * 2 > v_done then v_signs := v_signs || 'trouble_connection'::text; v_points := v_points + medium; end if;
  end if;
  -- One phone model on that connection says the same thing as a busy connection: it is never counted twice.
  if not v_flood and not v_busy and p_browser_hash is not null and (select count(*) from public.order_attempts a where a.browser_hash = p_browser_hash and a.created_at > now() - interval '1 hour') >= (r->>'browser_hour')::integer then
    v_signs := v_signs || 'too_many_orders_browser'::text; v_points := v_points + weak; end if;

  -- What was ordered. Size alone never holds an order; only an extreme amount does.
  select (p_facts->>'total_minor')::numeric / nullif(power(10::numeric, s.minor_digits) * f.per_usd, 0) into v_usd from public.stores s join public.store_commerce_facts f on f.store_code = s.code where s.code = p_store;
  if v_usd >= (r->>'very_large_usd')::integer then v_signs := v_signs || 'very_large_order'::text; v_points := v_points + strong;
  elsif v_usd >= (r->>'large_usd')::integer or (p_facts->>'pieces')::integer >= (r->>'large_pieces')::integer then v_signs := v_signs || 'large_order'::text; v_points := v_points + weak; end if;

  -- What was typed, and the robot check. No answer from Cloudflare ('unavailable') is no sign at all.
  if p_facts->>'name' = 'unreal' then v_signs := v_signs || 'unreal_name'::text; v_points := v_points + strong; v_false := v_false + strong; end if;
  if p_facts->>'phone' = 'unreal' then v_signs := v_signs || 'unreal_phone'::text; v_points := v_points + strong; v_false := v_false + strong; end if;
  if p_facts->>'robot' = 'failed' then v_signs := v_signs || 'robot'::text; v_points := v_points + medium; v_false := v_false + medium;
  elsif p_facts->>'robot' = 'missing' then v_signs := v_signs || 'robot_unproved'::text; v_points := v_points + weak; end if;
  -- Nothing about the connection or the kind of phone is counted here: neighbours share both.
  -- Weak signs never hold an order by themselves, however many there are: a big family order on a busy connection with the
  -- robot check blocked by the browser is still a customer.
  if not v_signs && array['refused_before', 'cancelled_before', 'duplicate_order', 'too_many_orders_phone', 'too_many_pieces_phone', 'connection_flood', 'trouble_connection', 'very_large_order', 'unreal_name', 'unreal_phone', 'robot'] then v_points := 0; end if;
  return jsonb_build_object('action', case when v_false >= (r->>'refuse_at')::integer then 'refuse' when v_points >= (r->>'hold_at')::integer then 'hold' else 'allow' end,
    'reasons', to_jsonb(v_signs), 'undelivered_90d', v_refused);
end $function$;
CREATE OR REPLACE FUNCTION public.owner_payout_rate_proven(p_store text, p_per_usd numeric, p_as_of date)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_per_usd is not null then perform public.owner_rate_set(p_store, p_per_usd, p_as_of); end if;
  update public.store_smart_pricing set payout_proven = p_per_usd is not null, payout_per_usd = p_per_usd, set_by = auth.uid(), set_at = now() where store_code = p_store;
  if not found then raise exception 'unknown_store' using errcode = '22023'; end if;
  insert into public.owner_channel_log(who, via, store_code, what, subject) values (auth.uid(), 'admin', p_store, 'Payout rate', coalesce(p_per_usd::text || ' proven from ' || p_as_of, 'not proven'));
  return true;
end $function$;
CREATE OR REPLACE FUNCTION public.owner_rate_set(p_store text, p_per_usd numeric, p_as_of date)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v numeric := (select f.per_usd from public.store_commerce_facts f where f.store_code = p_store);
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if v is null or p_per_usd is null or p_per_usd < v * 0.6 or p_per_usd > v * 1.4 or p_as_of is null or p_as_of > current_date + 1 or p_as_of < current_date - 365 then raise exception 'invalid_rate' using errcode = '22023'; end if;
  update public.reporting_rates r set per_usd = p_per_usd, as_of = p_as_of, set_by = auth.uid(), set_at = now() where r.store_code = p_store;
  -- The kept Analytics answers were worked out at the old rate.
  delete from public.owner_analytics_cache c where p_store = any(string_to_array(split_part(c.key, ':', 2), ','));
  insert into public.owner_channel_log(who, via, store_code, what, subject) values (auth.uid(), 'admin', p_store, 'Dollar rate', p_per_usd::text || ' from ' || p_as_of);
  return true;
end $function$;
CREATE OR REPLACE FUNCTION public.owner_rates()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_agg(jsonb_build_object('store', r.store_code, 'per_usd', r.per_usd, 'as_of', r.as_of, 'price_per_usd', f.per_usd) order by r.store_code)
            from public.reporting_rates r join public.store_commerce_facts f on f.store_code = r.store_code);
end $function$;
CREATE OR REPLACE FUNCTION public.public_tracking_settings()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_object_agg(k, public.tracking_on(k)) from unnest(array['tiktok', 'ga4', 'feed_snapchat', 'feed_tiktok', 'feed_google']) k $function$;
CREATE OR REPLACE FUNCTION public.reporting_per_usd(p_store text)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((select r.per_usd from public.reporting_rates r where r.store_code = p_store), (select f.per_usd from public.store_commerce_facts f where f.store_code = p_store))
$function$;
update public.reporting_rates set per_usd = 54, as_of = date '2026-12-28' where store_code = 'eg' and per_usd = 53.82;
update public.reporting_rates set as_of = date '2026-12-28' where as_of = date '2026-12-30' and source <> 'Typed by the owner';
alter table public.reporting_rates drop column if exists kind, drop column if exists source, drop column if exists second_source, drop column if exists second_per_usd;
comment on column public.store_commerce_facts.per_usd is null;
