-- Order safety (owner, 27 Dec 2026, docs/handoff/ORDER-SAFETY-2026-12-27.md): one decision from several signs instead of
-- one rule for all; one order can never be sent twice; a held order does not wait for ever; the free robot check is
-- prepared, off. Ordering stays off: nothing here switches it on. Apply AFTER 20261231110000_owner_channel.sql.
--
-- The repository is public. The signs are described here; their exact limits and weights are NOT: each is drawn at random
-- inside a safe range when this file is applied, lives only in order_safety_rules, and only the owner can read or change it.
-- The ranges are chosen so that every value in them lets an honest customer pass (scripts/order-safety-sim.ts runs both ends).

-- ------------------------------------------------------------------ limits and weights
create table public.order_safety_rules (
  key text primary key check (key ~ '^[a-z_]{3,40}$'),
  what text not null, low integer not null, high integer not null, value integer not null,
  changed_at timestamptz not null default now(), check (low >= 0 and value between low and high)
);
insert into public.order_safety_rules(key, what, low, high, value)
select k, w, l, h, l + floor(random() * (h - l + 1))::integer from (values
  ('phone_hour', 'Orders from one phone in an hour that are too many', 5, 7),
  ('browser_hour', 'Orders from one phone model on one connection in an hour that are a sign', 8, 12),
  ('connection_hour', 'Orders from one internet connection in an hour that are a sign', 10, 14),
  ('connection_flood', 'Orders from one internet connection in an hour that are held', 25, 35),
  ('repeat_minutes', 'Minutes in which the same basket from the same phone is one order sent twice', 20, 40),
  ('large_pieces', 'Pieces in one order that are a sign', 14, 20),
  ('large_usd', 'Dollars in one order that are a sign', 250, 350),
  ('very_large_usd', 'Dollars in one order that are held', 900, 1200),
  ('messages_unproved', 'Messages a day taken from browsers without a robot proof', 8, 14),
  ('trouble_orders', 'Bad orders from one connection in a week that are a sign', 3, 5),
  ('weight_strong', 'Points of a sign that is enough alone', 100, 110),
  ('weight_medium', 'Points of a sign that needs a second one', 62, 75),
  ('weight_weak', 'Points of a sign that needs a strong or medium one', 40, 48),
  ('hold_at', 'Points at which an order is held', 98, 100),
  ('refuse_at', 'Points of false-order signs at which an order is refused', 196, 200)) v(k, w, l, h);

create table public.order_safety (
  one boolean primary key default true check (one),
  -- The owner has to say yes to this one: until then a held order is only reminded about.
  decide_unanswered boolean not null default false,
  remind_hours integer not null default 6 check (remind_hours between 1 and 48),
  decide_hours integer not null default 24 check (decide_hours between 2 and 72), check (decide_hours > remind_hours),
  -- Cloudflare's free invisible check (Turnstile). The site key is public by design; the secret key is a function secret.
  robot_orders boolean not null default false, robot_messages boolean not null default false,
  robot_site_key text check (robot_site_key ~ '^[0-9A-Za-z_-]{10,60}$'),
  check (robot_site_key is not null or not (robot_orders or robot_messages)),
  -- When a product, a city or an ad may be judged, and what is too much. Shares are in percent.
  judge_orders integer not null default 20 check (judge_orders between 10 and 500),
  refused_share integer not null default 35 check (refused_share between 10 and 90),
  false_share integer not null default 40 check (false_share between 10 and 90),
  judged_at timestamptz
);
insert into public.order_safety default values;

-- ------------------------------------------------------------------ what is remembered with an order
-- The region is one of Taager's fixed list (order/regions.ts), not an address.
alter table public.store_orders add column region text check (length(region) <= 60), add column sending_until timestamptz, add column send_tries integer not null default 0;
-- A keyed hash of the internet connection, kept 7 days with the attempt like the phone's and the browser's.
alter table public.order_attempts add column connection_hash text check (connection_hash ~ '^[0-9a-f]{64}$'), add column order_ref text, add column robot text check (robot in ('ok', 'failed', 'missing', 'unavailable'));
create index order_attempts_connection on public.order_attempts(connection_hash, created_at) where connection_hash is not null;
alter table public.order_quality_queue add column reminded_at timestamptz;
alter table public.order_quality_queue drop constraint order_quality_queue_reasons_check;
alter table public.order_quality_queue add constraint order_quality_queue_reasons_check check (cardinality(reasons) between 1 and 12);

-- Only a parcel refused at the door counts towards "two refused orders stay blocked". A return after delivery is the
-- customer's right, and a call nobody answered is a sign (order_risk), not a refusal.
create or replace function public.customer_undelivered(p_phone_hash text) returns integer
language sql stable security definer set search_path = '' as $function$
  select count(*)::integer from public.order_tracking o
   where o.phone_hash = p_phone_hash and o.status = 'refused'
     and coalesce(o.closed_at, o.modified_at) > now() - interval '90 days'
     and coalesce(o.closed_at, o.modified_at) > coalesce((select r.unblocked_at from public.customer_risk r where r.phone_hash = p_phone_hash), '-infinity'::timestamptz)
$function$;

-- ------------------------------------------------------------------ the decision: reads only, used by the gate and by the owner's test orders
create function public.order_safety_rule(p_key text) returns integer
language sql stable security definer set search_path = '' as $function$ select r.value from public.order_safety_rules r where r.key = p_key $function$;

/* p_facts, all optional and all made by the server: connection (keyed hash), total_minor, pieces, phone and name
   ('unreal'), robot ('ok', 'failed', 'missing', 'unavailable'). A strong sign holds alone, a medium one needs any second
   sign, and weak signs alone never hold: a big family order on a busy connection passes. */
create function public.order_risk(p_store text, p_phone_hash text, p_browser_hash text, p_basket_hash text, p_facts jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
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
   where a.phone_hash = p_phone_hash and a.created_at > now() - interval '1 hour' and a.decision in ('allow', 'confirm_whatsapp', 'hold') and (coalesce(o.status, 'sent') <> 'failed' or o.failure like 'unknown%');
  if v_first is not null then v_signs := v_signs || 'duplicate_order'::text; v_points := v_points + strong; end if;
  if v_n >= (r->>'phone_hour')::integer then v_signs := v_signs || 'too_many_orders_phone'::text; v_points := v_points + strong; end if;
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
  if v_flood then v_false := v_false + strong; end if;
  -- Weak signs never hold an order by themselves, however many there are: a big family order on a busy connection with the
  -- robot check blocked by the browser is still a customer.
  if not v_signs && array['refused_before', 'cancelled_before', 'duplicate_order', 'too_many_orders_phone', 'connection_flood', 'trouble_connection', 'very_large_order', 'unreal_name', 'unreal_phone', 'robot'] then v_points := 0; end if;
  return jsonb_build_object('action', case when v_false >= (r->>'refuse_at')::integer then 'refuse' when v_points >= (r->>'hold_at')::integer then 'hold' else 'allow' end,
    'reasons', to_jsonb(v_signs), 'undelivered_90d', v_refused);
end $function$;

drop function public.order_gate_preview(text, text, text, text, text);
create function public.order_gate_preview(p_store text, p_phone_hash text, p_browser_hash text, p_basket_hash text, p_name_problem text, p_facts jsonb default '{}') returns jsonb
language sql stable security definer set search_path = '' as $function$
  select public.order_risk(p_store, p_phone_hash, p_browser_hash, p_basket_hash, coalesce(p_facts, '{}') || case when p_name_problem is null then '{}'::jsonb else '{"name":"unreal"}'::jsonb end)
$function$;

drop function public.order_gate(text, text, text, text, text, text, jsonb);
create function public.order_gate(p_store text, p_phone_hash text, p_browser_hash text, p_basket_hash text, p_order_ref text, p_name_problem text, p_summary jsonb default '{}', p_facts jsonb default '{}') returns jsonb
language plpgsql volatile security definer set search_path = '' as $function$
declare v jsonb; v_reasons text[];
begin
  -- One at a time per phone: orders sent in the same second are counted one after the other.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('order_phone:' || p_phone_hash, 0));
  v := public.order_gate_preview(p_store, p_phone_hash, p_browser_hash, p_basket_hash, p_name_problem, p_facts);
  v_reasons := array(select jsonb_array_elements_text(v->'reasons'));
  insert into public.order_attempts(store_code, phone_hash, browser_hash, basket_hash, decision, connection_hash, order_ref, robot)
  values (p_store, p_phone_hash, p_browser_hash, p_basket_hash, v->>'action', case when p_facts->>'connection' ~ '^[0-9a-f]{64}$' then p_facts->>'connection' end, left(p_order_ref, 120),
          case when p_facts->>'robot' in ('ok', 'failed', 'missing', 'unavailable') then p_facts->>'robot' end);
  if v->>'action' = 'hold' then
    insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, summary)
    values (p_store, left(p_order_ref, 120), p_phone_hash, v_reasons, coalesce(p_summary, '{}'::jsonb) - 'name' - 'phone' - 'address' - 'email')
    on conflict (store_code, order_ref) do update set reasons = excluded.reasons, summary = excluded.summary;
  end if;
  delete from public.order_attempts where created_at < now() - interval '7 days';
  return v;
end $function$;

-- ------------------------------------------------------------------ one attempt is one order
/* The answer to an attempt that already succeeded, before anything is priced again: a customer whose connection dropped
   gets her order number even if a price changed meanwhile. Needs the attempt's secret id AND the same phone. */
create function public.order_attempt_state(p_store text, p_event_id uuid, p_phone_hash text) returns jsonb
language sql stable security definer set search_path = '' as $function$
  select jsonb_build_object('order_number', o.order_number, 'action', o.gate_action, 'subtotal_minor', o.subtotal_minor, 'saving_minor', o.saving_minor, 'delivery_minor', o.delivery_minor, 'total_minor', o.total_minor,
           'free_delivery', coalesce(o.free_delivery, ''), 'items', (select jsonb_agg(jsonb_build_object('slug', i->>'slug', 'quantity', (i->>'quantity')::integer)) from jsonb_array_elements(o.items) i))
    from public.store_orders o where o.store_code = p_store and o.event_id = p_event_id and o.phone_hash = p_phone_hash and o.status = 'sent'
$function$;

drop function public.order_begin(text, uuid, text, text, text, text, jsonb, jsonb);
create function public.order_begin(p_store text, p_event_id uuid, p_phone_hash text, p_browser_hash text, p_basket_hash text,
                                   p_name_problem text, p_quote jsonb, p_source jsonb default '{}'::jsonb, p_facts jsonb default '{}'::jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $function$
declare v_row public.store_orders; v_gate jsonb; v_action text; v_number text; v_try integer := 0; v_pieces integer;
begin
  if not exists (select 1 from public.stores s where s.code = p_store and s.checkout_enabled and s.catalog_release_enabled) then
    raise exception 'checkout_off' using errcode = '42501';
  end if;
  if p_event_id is null or p_phone_hash !~ '^[0-9a-f]{64}$' or p_basket_hash !~ '^[0-9a-f]{64}$' or jsonb_typeof(p_quote) <> 'object'
     or jsonb_typeof(p_quote->'items') <> 'array' or jsonb_array_length(p_quote->'items') not between 1 and 60 then
    raise exception 'invalid_order' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store || ':' || p_event_id::text, 0));
  select * into v_row from public.store_orders o where o.store_code = p_store and o.event_id = p_event_id;
  if found then
    -- The id belongs to one basket, one total and one phone. Anything else is a new order and needs a new id and a new check.
    if (v_row.phone_hash, v_row.basket_hash, v_row.total_minor) is distinct from (p_phone_hash, p_basket_hash, (p_quote->>'total_minor')::bigint) then return jsonb_build_object('conflict', true); end if;
    return jsonb_build_object('order_number', v_row.order_number, 'action', v_row.gate_action, 'reasons', to_jsonb(v_row.gate_reasons), 'status', v_row.status,
                              'connector_order_id', v_row.connector_order_id, 'total_minor', v_row.total_minor, 'existing', true);
  end if;
  loop
    -- Short enough to read out on the confirmation call: market + 7 digits, never starting with 0.
    v_number := upper(p_store) || '-' || (1000000 + floor(random() * 9000000))::bigint::text;
    exit when not exists (select 1 from public.store_orders o where o.store_code = p_store and o.order_number = v_number);
    v_try := v_try + 1;
    if v_try > 20 then raise exception 'order_number_unavailable'; end if;
  end loop;
  select sum((i->>'quantity')::integer) into v_pieces from jsonb_array_elements(p_quote->'items') i;
  v_gate := public.order_gate(p_store, p_phone_hash, p_browser_hash, p_basket_hash, v_number, p_name_problem,
              jsonb_build_object('total_minor', p_quote->'total_minor', 'items', jsonb_array_length(p_quote->'items'), 'source', p_source->>'source'),
              coalesce(p_facts, '{}') || jsonb_build_object('total_minor', p_quote->'total_minor', 'pieces', v_pieces));
  v_action := v_gate->>'action';
  insert into public.store_orders(store_code, order_number, event_id, status, gate_action, gate_reasons, subtotal_minor, delivery_minor, total_minor, saving_minor,
                                  free_delivery, items, phone_hash, basket_hash, source, region)
  values (p_store, v_number, p_event_id, case when v_action = 'refuse' then 'refused' else 'received' end, v_action,
          coalesce((select array_agg(x) from jsonb_array_elements_text(v_gate->'reasons') x), '{}'),
          (p_quote->>'subtotal_minor')::bigint, (p_quote->>'delivery_minor')::bigint, (p_quote->>'total_minor')::bigint, coalesce((p_quote->>'saving_minor')::bigint, 0),
          nullif(p_quote->>'free_delivery', ''), p_quote->'items', p_phone_hash, p_basket_hash,
          coalesce(p_source, '{}'::jsonb) - 'name' - 'phone' - 'address' - 'email', left(nullif(p_facts->>'region', ''), 60));
  return jsonb_build_object('order_number', v_number, 'action', v_action, 'reasons', v_gate->'reasons', 'status', case when v_action = 'refuse' then 'refused' else 'received' end,
                            'connector_order_id', null, 'total_minor', (p_quote->>'total_minor')::bigint, 'existing', false);
end $function$;

/* Who may send this order to the order site now: one at a time. "look" = it was tried before, so the site is searched for it
   first. The lease is longer than the search and the sending together may take. */
create function public.order_send_claim(p_store text, p_order_number text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $function$
declare v public.store_orders;
begin
  select * into v from public.store_orders o where o.store_code = p_store and o.order_number = p_order_number for update;
  if not found or v.status = 'refused' then return '{"state":"no"}'; end if;
  if v.status = 'sent' then return '{"state":"sent"}'; end if;
  if v.sending_until > now() then return '{"state":"busy"}'; end if;
  update public.store_orders o set sending_until = now() + interval '90 seconds', send_tries = o.send_tries + 1 where o.store_code = p_store and o.order_number = p_order_number;
  return jsonb_build_object('state', 'send', 'look', v.send_tries > 0, 'placed_at', v.created_at);
end $function$;
create or replace function public.order_finish(p_store text, p_order_number text, p_connector_order_id bigint, p_failure text default null) returns boolean
language plpgsql volatile security definer set search_path = '' as $function$
begin
  update public.store_orders o
     set status = case when p_connector_order_id is not null then 'sent' else 'failed' end,
         connector_order_id = coalesce(p_connector_order_id, o.connector_order_id),
         -- 'unknown': the site gave no clear answer and may still be making it. Nobody sends again before the lease ends.
         sending_until = case when p_connector_order_id is null and p_failure like 'unknown%' then o.sending_until end,
         sent_at = case when p_connector_order_id is not null then now() else o.sent_at end, failure = left(p_failure, 200)
   where o.store_code = p_store and o.order_number = p_order_number and o.status in ('received', 'failed');
  return found;
end $function$;

create or replace function public.brain_order_quality(p_store text) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'queue', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'order_ref', q.order_ref, 'reasons', to_jsonb(q.reasons), 'summary', q.summary, 'created_at', q.created_at,
                 'customer', left(q.phone_hash, 8), 'undelivered_90d', public.customer_undelivered(q.phone_hash)) order by q.created_at)
               from public.order_quality_queue q where q.store_code = p_store and q.status = 'waiting'), '[]'::jsonb),
    'blacklist', coalesce((select jsonb_agg(to_jsonb(b) order by b.undelivered_90d desc, b.last_at desc) from (
        select left(o.phone_hash, 8) as customer, o.phone_hash as key, public.customer_undelivered(o.phone_hash) as undelivered_90d, max(coalesce(o.closed_at, o.modified_at)) as last_at,
               count(*) filter (where o.status = 'delivered') as delivered_all_time, bool_or(o.store_code = p_store) as this_store
          from public.order_tracking o where o.phone_hash is not null and o.status in ('refused', 'delivered')
         group by o.phone_hash having public.customer_undelivered(o.phone_hash) >= 1 limit 500) b where b.this_store), '[]'::jsonb),
    'rule', jsonb_build_object('window_days', 90, 'refuse_at', 2));
end $function$;

-- ------------------------------------------------------------------ the robot check
/* What the browser needs: the public site key, and where the check is on. Null while it is off everywhere. */
create function public.public_robot_check() returns jsonb
language sql stable security definer set search_path = '' as $function$
  select case when s.robot_orders or s.robot_messages then jsonb_build_object('key', s.robot_site_key, 'orders', s.robot_orders, 'messages', s.robot_messages) end from public.order_safety s
$function$;
-- Messages without a proof are still taken, a few a day: a customer whose browser blocks the check can still write.
create table public.robot_message_days (day date primary key, unproved integer not null default 0);
create function public.robot_message_allowed(p_state text) returns boolean
language plpgsql volatile security definer set search_path = '' as $function$
declare n integer;
begin
  if p_state in ('ok', 'unavailable') then return true; end if;
  if p_state = 'failed' then return false; end if;
  insert into public.robot_message_days as d(day, unproved) values (current_date, 1) on conflict (day) do update set unproved = d.unproved + 1 returning unproved into n;
  delete from public.robot_message_days d where d.day < current_date - 30;
  return n <= public.order_safety_rule('messages_unproved');
end $function$;

-- ------------------------------------------------------------------ the owner reads and changes it
create function public.owner_order_safety() returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_build_object('decide_unanswered', s.decide_unanswered, 'remind_hours', s.remind_hours, 'decide_hours', s.decide_hours, 'robot_orders', s.robot_orders, 'robot_messages', s.robot_messages, 'robot_site_key', s.robot_site_key,
      'judge_orders', s.judge_orders, 'refused_share', s.refused_share, 'false_share', s.false_share,
      'rules', (select jsonb_agg(jsonb_build_object('key', r.key, 'what', r.what, 'value', r.value, 'low', r.low, 'high', r.high) order by r.key) from public.order_safety_rules r),
      'week', (select jsonb_build_object('orders', count(*), 'held', count(*) filter (where a.decision = 'hold'), 'refused', count(*) filter (where a.decision = 'refuse'), 'robot_ok', count(*) filter (where a.robot = 'ok'),
                 'robot_failed', count(*) filter (where a.robot = 'failed'), 'robot_missing', count(*) filter (where a.robot = 'missing'), 'robot_down', count(*) filter (where a.robot = 'unavailable')) from public.order_attempts a)) from public.order_safety s);
end $function$;
create function public.owner_order_safety_set(p_what text, p_value text) returns boolean
language plpgsql volatile security definer set search_path = '' as $function$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_what in ('robot_orders', 'robot_messages') and p_value = 'true' and (select s.robot_site_key is null from public.order_safety s) then raise exception 'site_key_first' using errcode = '22023'; end if;
  case p_what
    when 'decide_unanswered' then update public.order_safety set decide_unanswered = p_value::boolean where one;
    when 'robot_orders' then update public.order_safety set robot_orders = p_value::boolean where one;
    when 'robot_messages' then update public.order_safety set robot_messages = p_value::boolean where one;
    when 'robot_site_key' then update public.order_safety set robot_site_key = nullif(trim(p_value), ''), robot_orders = robot_orders and trim(p_value) <> '', robot_messages = robot_messages and trim(p_value) <> '' where one;
    else
      update public.order_safety_rules r set value = p_value::integer, changed_at = now() where r.key = p_what;
      if not found then raise exception 'unknown' using errcode = '22023'; end if;
  end case;
  insert into public.owner_channel_log(who, via, what, subject) values (auth.uid(), 'admin', 'Order protection', p_what || case when p_value in ('true', 'false') then case p_value when 'true' then ' on' else ' off' end else ' changed' end);
  return true;
end $function$;
