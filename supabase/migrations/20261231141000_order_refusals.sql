-- Refused and false orders per store, product, city, campaign and ad (owner, 27 Dec 2026, docs/handoff/ORDER-SAFETY-2026-12-27.md), the
-- rule for a held order nobody answers, and the list of what the ads system must stop. Apply AFTER 20261231140000.
--
-- Two shares, each compared like with like, so that a young order never makes a product look bad:
--   at the door:     refused / (delivered + returned + refused)
--   on the phone:    (no answer + false) / (confirmed + cancelled on the call + no answer + false)
-- "False" = the owner cancelled it while it was held. A share is shown only once that many orders are finished
-- (order_safety.judge_orders). A warning needs more: the share must still be over the limit after allowing for chance.

create function public.order_refusal_low(p_bad bigint, p_all bigint) returns numeric
language sql immutable set search_path = '' as $function$
  -- The lower end of the 90% range of a share (Wilson), in percent: 9 of 20 may be luck, 45 of 100 is not.
  select case when p_all > 0 then round(100 * ((x.p + 1.353) - 1.645 * sqrt(x.p * (1 - p_bad::numeric / p_all) + 0.6765)) / (p_all + 2.706), 1) end
    from (select p_bad::numeric as p) x
$function$;

/* One row per store, product, city and ad. Real orders only: test orders live elsewhere, and an order the check refused never
   existed for Taager. A campaign is "source | campaign", an ad "source | campaign | ad", as the ad's own link names them. */
create function public.order_refusal_rows(p_store text, p_from timestamptz, p_to timestamptz)
returns table (kind text, key text, title text, placed bigint, confirmed bigint, delivered bigint, refused bigint, returned bigint, no_answer bigint, cancelled bigint, false_orders bigint, door bigint, called bigint)
language sql stable security definer set search_path = '' as $function$
  with o as (
    select o.order_number, o.items, o.region, t.status, coalesce(t.confirmed_at is not null, false) as confirmed, coalesce(q.status = 'cancelled' and q.decided_by is not null, false) as fake,
           case when coalesce(o.source->>'campaign', '') <> '' and (coalesce(o.source->>'paid_click', '') <> '' or o.source->>'medium' ~* '(cpc|paid|ads?$|social)') then coalesce(nullif(o.source->>'source', ''), 'ad') || ' | ' || (o.source->>'campaign') end as campaign,
           nullif(o.source->>'content', '') as content
      from public.store_orders o
      left join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id)
      left join public.order_quality_queue q on (q.store_code, q.order_ref) = (o.store_code, o.order_number)
     where o.store_code = p_store and o.status = 'sent' and o.created_at >= p_from and o.created_at < p_to
  ), k as (
    select 'store' as kind, p_store as key, o.* from o
    union all select 'product', x.slug, o.* from o cross join lateral (select distinct i->>'slug' as slug from jsonb_array_elements(o.items) i where i->>'slug' is not null) x
    union all select 'city', o.region, o.* from o where o.region is not null
    union all select 'campaign', o.campaign, o.* from o where o.campaign is not null
    union all select 'ad', o.campaign || ' | ' || o.content, o.* from o where o.campaign is not null and o.content is not null
  ), c as (
    select k.kind, k.key, count(*) as placed, count(*) filter (where k.confirmed and not k.fake) as confirmed, count(*) filter (where k.status = 'delivered') as delivered, count(*) filter (where k.status = 'refused') as refused,
           count(*) filter (where k.status = 'returned') as returned, count(*) filter (where k.status = 'unreachable' and not k.fake) as no_answer, count(*) filter (where k.status = 'cancelled' and not k.fake) as cancelled, count(*) filter (where k.fake) as false_orders,
           -- The call is over once the customer said yes or no, or never answered. An order that was confirmed and then missed counts once.
           count(*) filter (where k.confirmed or k.status in ('delivered', 'refused', 'returned', 'unreachable', 'cancelled') or k.fake) as called
      from k group by 1, 2
  )
  select c.kind, c.key, case c.kind when 'product' then coalesce((select l.title from public.country_listings l where l.store_code = p_store and l.slug = c.key), c.key) else c.key end,
         c.placed, c.confirmed, c.delivered, c.refused, c.returned, c.no_answer, c.cancelled, c.false_orders, c.delivered + c.returned + c.refused, c.called from c
$function$;

create function public.owner_refusals(p_store text, p_days integer default 60) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
declare s public.order_safety;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_days is null or p_days not between 1 and 365 then raise exception 'invalid_period' using errcode = '22023'; end if;
  select * into s from public.order_safety;
  return jsonb_build_object('store', p_store, 'days', p_days, 'judge_orders', s.judge_orders, 'refused_limit', s.refused_share, 'false_limit', s.false_share,
    'rows', coalesce((select jsonb_agg(jsonb_build_object('kind', r.kind, 'key', r.key, 'title', r.title, 'placed', r.placed, 'confirmed', r.confirmed, 'delivered', r.delivered, 'refused', r.refused, 'returned', r.returned,
        'no_answer', r.no_answer, 'cancelled', r.cancelled, 'false_orders', r.false_orders,
        -- No share before there are enough orders: the page says "too early".
        'refused_share', case when r.door >= s.judge_orders then round(100.0 * r.refused / r.door) end, 'false_share', case when r.called >= s.judge_orders then round(100.0 * (r.no_answer + r.false_orders) / r.called) end,
        'stopped', exists (select 1 from public.order_refusal_flags f where (f.store_code, f.kind, f.key) = (p_store, r.kind, r.key) and f.ended_at is null)) order by array_position(array['store', 'product', 'city', 'campaign', 'ad'], r.kind), r.placed desc, r.key)
      from (select x.*, row_number() over (partition by x.kind order by x.placed desc, x.key) as n from public.order_refusal_rows(p_store, now() - make_interval(days => p_days), now() + interval '1 minute') x) r where r.n <= 100), '[]'::jsonb));
end $function$;

-- What brings too many refused or false orders now. Open until the share is back under the limit.
create table public.order_refusal_flags (
  store_code text not null references public.stores(code), kind text not null check (kind in ('store', 'product', 'city', 'campaign', 'ad')), key text not null, title text not null,
  why text not null check (why in ('refused', 'false')), share integer not null, orders integer not null,
  since timestamptz not null default now(), seen_at timestamptz not null default now(), ended_at timestamptz, primary key (store_code, kind, key)
);

/* For the ads system: what must not be advertised in this store now. It asks before it starts or continues an ad.
   {"store":bool,"products":[slug],"campaigns":["source | campaign"],"ads":["source | campaign | ad"],"cities":[region]} */
create function public.order_ad_stops(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $function$
  select jsonb_build_object('store', coalesce(bool_or(f.kind = 'store'), false), 'products', coalesce(jsonb_agg(f.key order by f.key) filter (where f.kind = 'product'), '[]'),
    'campaigns', coalesce(jsonb_agg(f.key order by f.key) filter (where f.kind = 'campaign'), '[]'), 'ads', coalesce(jsonb_agg(f.key order by f.key) filter (where f.kind = 'ad'), '[]'),
    'cities', coalesce(jsonb_agg(f.key order by f.key) filter (where f.kind = 'city'), '[]'))
    from public.order_refusal_flags f where f.store_code = p_store and f.ended_at is null
$function$;

create function public.order_refusals_judge(p_now timestamptz) returns integer
language plpgsql volatile security definer set search_path = '' as $function$
declare s public.order_safety; st record; r record; v_why text; v_share integer; v_n integer; v_new jsonb := '[]'; v_known boolean;
begin
  select * into s from public.order_safety;
  for st in select code from public.stores order by code loop
    for r in select x.*, public.order_refusal_low(x.refused, x.door) as door_low, public.order_refusal_low(x.no_answer + x.false_orders, x.called) as call_low
               from public.order_refusal_rows(st.code, p_now - interval '60 days', p_now + interval '1 minute') x loop
      v_why := case when r.door >= s.judge_orders and r.door_low > s.refused_share then 'refused' when r.called >= s.judge_orders and r.call_low > s.false_share then 'false' end;
      if v_why is null then
        -- Back under the limit itself, not only inside the range of chance: a flag does not blink.
        update public.order_refusal_flags f set ended_at = p_now where (f.store_code, f.kind, f.key) = (st.code, r.kind, r.key) and f.ended_at is null
           and (r.door = 0 or 100.0 * r.refused / r.door <= s.refused_share) and (r.called = 0 or 100.0 * (r.no_answer + r.false_orders) / r.called <= s.false_share);
        continue;
      end if;
      v_share := round(case v_why when 'refused' then 100.0 * r.refused / r.door else 100.0 * (r.no_answer + r.false_orders) / r.called end); v_n := case v_why when 'refused' then r.door else r.called end;
      v_known := exists (select 1 from public.order_refusal_flags f where (f.store_code, f.kind, f.key) = (st.code, r.kind, r.key) and f.ended_at is null);
      insert into public.order_refusal_flags as f(store_code, kind, key, title, why, share, orders, since, seen_at) values (st.code, r.kind, r.key, left(r.title, 200), v_why, v_share, v_n, p_now, p_now)
      on conflict (store_code, kind, key) do update set title = excluded.title, why = excluded.why, share = excluded.share, orders = excluded.orders, seen_at = p_now, since = case when f.ended_at is null then f.since else p_now end, ended_at = null;
      if not v_known then v_new := v_new || jsonb_build_object('store', st.code, 'kind', r.kind, 'title', left(r.title, 80), 'why', v_why, 'share', v_share, 'orders', v_n); end if;
    end loop;
    -- Nothing ordered for 60 days: nothing left to judge.
    update public.order_refusal_flags f set ended_at = p_now where f.store_code = st.code and f.ended_at is null and f.seen_at < p_now - interval '60 days';
  end loop;
  if jsonb_array_length(v_new) > 0 and (select c.tg_user is not null from public.owner_channel c) then
    perform public.owner_channel_put(p_now, 'refusals', null, 'refusals:' || extract(epoch from p_now)::bigint, jsonb_build_object('rows', (select jsonb_agg(x) from (select x from jsonb_array_elements(v_new) x limit 8) y), 'all', jsonb_array_length(v_new)));
  end if;
  return jsonb_array_length(v_new);
end $function$;

-- ------------------------------------------------------------------ a held order nobody answers
/* Reminded once. Then, only when the owner has said yes to the rule (order_safety.decide_unanswered): an order that is only
   unusual goes to Taager, whose call is the last check; one that looks false or repeated is cancelled. */
create function public.order_unanswered(p_now timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $function$
declare s public.order_safety; q record; v_do text; v_linked boolean := (select c.tg_user is not null from public.owner_channel c); v_n integer; v_done jsonb := '[]';
begin
  select * into s from public.order_safety;
  for q in select x.*, o.status as sent from public.order_quality_queue x left join public.store_orders o on (o.store_code, o.order_number) = (x.store_code, x.order_ref)
            where s.decide_unanswered and x.status = 'waiting' and x.created_at <= p_now - make_interval(hours => s.decide_hours) order by x.created_at limit 200 for update of x skip locked loop
    -- Sent only when nothing about it looks false or repeated, and when it did reach the order site.
    v_do := case when coalesce(q.sent, '') = 'sent' and not q.reasons && array['duplicate_order', 'refused_before', 'cancelled_before', 'no_answer_before', 'unreal_name', 'unreal_phone', 'robot', 'robot_unproved', 'connection_flood', 'trouble_connection', 'invalid_name'] then 'released' else 'cancelled' end;
    perform set_config('ym.owner_via', 'telegram', true); -- the trigger's own line would say "admin"
    update public.order_quality_queue x set status = v_do, decided_by = null, decided_at = p_now where x.id = q.id and x.status = 'waiting';
    perform set_config('ym.owner_via', '', true);
    update public.owner_actions a set choice = v_do, decided_at = p_now where a.type = 'order_held' and a.payload->>'queue' = q.id::text and a.choice is null;
    insert into public.owner_channel_log(at, via, store_code, what, subject) values (p_now, 'rule', q.store_code, 'Held order: ' || case v_do when 'released' then 'Send to Taager' else 'Cancel' end, q.order_ref);
    v_done := v_done || jsonb_build_object('store', q.store_code, 'order', q.order_ref, 'done', v_do);
  end loop;
  if v_linked and jsonb_array_length(v_done) > 0 then
    perform public.owner_channel_put(p_now, 'held_decided', null, 'held_decided:' || extract(epoch from p_now)::bigint, jsonb_build_object('rows', (select jsonb_agg(x) from (select x from jsonb_array_elements(v_done) x limit 10) y), 'all', jsonb_array_length(v_done))); end if;
  if v_linked then
    with r as (update public.order_quality_queue x set reminded_at = p_now where x.status = 'waiting' and x.reminded_at is null and x.created_at <= p_now - make_interval(hours => s.remind_hours) returning 1) select count(*) into v_n from r;
    if v_n > 0 then perform public.owner_channel_put(p_now, 'held_reminder', null, 'held_reminder:' || extract(epoch from p_now)::bigint, jsonb_build_object('orders', (select count(*) from public.order_quality_queue x where x.status = 'waiting'),
      'hours', case when s.decide_unanswered then s.decide_hours - s.remind_hours end)); end if;
  end if;
  return v_done;
end $function$;

create function public.order_safety_tick(p_now timestamptz default now()) returns void
language plpgsql volatile security definer set search_path = '' as $function$
begin
  perform public.order_unanswered(p_now);
  -- The privacy page says 7 days: also when no new order comes in to clear the old attempts.
  delete from public.order_attempts a where a.created_at < p_now - interval '7 days';
  if (select s.judged_at is null or s.judged_at <= p_now - interval '1 hour' from public.order_safety s) then
    update public.order_safety set judged_at = p_now where one;
    perform public.order_refusals_judge(p_now);
  end if;
end $function$;
select cron.schedule('yawmiyati-order-safety', '7-59/10 * * * *', 'select public.order_safety_tick();');

-- ------------------------------------------------------------------ who may read and call what
do $$
declare t text; f record;
begin
  foreach t in array array['order_safety', 'order_safety_rules', 'order_refusal_flags', 'robot_message_days'] loop
    execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
  end loop;
  for f in select p.oid::regprocedure as sig, p.proname as name from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname in ('order_safety_rule', 'order_risk', 'order_gate_preview', 'order_gate', 'order_attempt_state', 'order_begin', 'order_send_claim', 'order_finish', 'public_robot_check', 'robot_message_allowed', 'owner_order_safety', 'owner_order_safety_set',
                               'order_refusal_low', 'order_refusal_rows', 'owner_refusals', 'order_ad_stops', 'order_refusals_judge', 'order_unanswered', 'order_safety_tick', 'customer_undelivered', 'brain_order_quality') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.name in ('owner_order_safety', 'owner_order_safety_set', 'owner_refusals', 'brain_order_quality') then execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.name = 'public_robot_check' then execute format('grant execute on function %s to anon, authenticated, service_role', f.sig);
    elsif f.name in ('order_gate_preview', 'order_gate', 'order_attempt_state', 'order_begin', 'order_send_claim', 'order_finish', 'robot_message_allowed', 'order_ad_stops', 'customer_undelivered') then execute format('grant execute on function %s to service_role', f.sig); end if;
  end loop;
end $$;
notify pgrst, 'reload schema';
