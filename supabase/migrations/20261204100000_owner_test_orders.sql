-- Session 7 (30 Nov 2026): owner test orders, and the storefront's read problems where the owner can see them.
--
-- Owner test orders. While order submission is off in a market (stores.checkout_enabled, the owner's switch), a signed-in
-- owner of that store can still run the whole checkout. The server proves who is asking (the session's JWT and the
-- store membership; never a flag from the browser), prices and validates the order exactly like a real one, runs the
-- order-quality filter and the blacklist check WITHOUT writing to them, and keeps the result here.
--   * A test order lives in its own table. Real orders (store_orders), order tracking, scorecards, the blacklist, the
--     attempts counter, the quality queue and the morning brief never read it, so it cannot be counted anywhere.
--   * It is never handed to the back-office order system (the edge function does not call the connector for it).
--   * No name, phone number, address or phone hash is kept. Items, totals and what a real order would have done next.
--   * It is deleted after 7 days (hourly scheduler job; the list also hides anything older).
-- Nothing here switches order submission on.

create table public.store_test_orders (
  store_code text not null references public.stores(code),
  order_number text not null check (order_number ~ '^[A-Z]{2}-[0-9]{7}$'),
  event_id uuid not null,
  is_test boolean not null default true check (is_test),
  created_by uuid not null,
  would_do text not null check (would_do in ('allow', 'confirm_whatsapp', 'hold', 'refuse')),
  would_reasons text[] not null default '{}',
  subtotal_minor bigint not null check (subtotal_minor >= 0),
  delivery_minor bigint not null check (delivery_minor >= 0),
  total_minor bigint not null check (total_minor >= 0),
  saving_minor bigint not null default 0 check (saving_minor >= 0),
  free_delivery text check (free_delivery in ('included', 'threshold')),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  created_at timestamptz not null default now(),
  primary key (store_code, order_number),
  unique (store_code, event_id)
);
create index store_test_orders_created on public.store_test_orders (created_at);
alter table public.store_test_orders enable row level security;
revoke all on public.store_test_orders from public, anon, authenticated;

-- "Is this session an owner of this store?" Called with the visitor's own session: true only for a signed-in member.
create function public.order_test_owner(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('market', p_store, 'owner', public.brain_is_member(p_store), 'user_id', case when public.brain_is_member(p_store) then auth.uid() end,
    'store_visible', coalesce((select s.catalog_release_enabled from public.stores s where s.code = p_store), false),
    'checkout', coalesce((select s.checkout_enabled from public.stores s where s.code = p_store), false))
$$;
revoke all on function public.order_test_owner(text) from public, anon;
grant execute on function public.order_test_owner(text) to authenticated;

-- The order-quality filter and the blacklist, read only: the same decision order_gate would take, with nothing recorded
-- (no attempt, no queue entry, no confirmation request).
create function public.order_gate_preview(p_store text, p_phone_hash text, p_browser_hash text, p_basket_hash text, p_name_problem text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_undelivered integer; v_phone integer; v_browser integer; v_same integer; v_reasons text[] := '{}'; v_action text;
begin
  if not exists (select 1 from public.stores where code = p_store) then raise exception 'unknown_store' using errcode = '22023'; end if;
  v_undelivered := public.customer_undelivered(p_phone_hash);
  select count(*) into v_phone from public.order_attempts a where a.phone_hash = p_phone_hash and a.created_at > now() - interval '1 hour';
  select count(*) into v_browser from public.order_attempts a where p_browser_hash is not null and a.browser_hash = p_browser_hash and a.created_at > now() - interval '1 hour';
  select count(*) into v_same from public.order_attempts a where a.phone_hash = p_phone_hash and a.basket_hash = p_basket_hash and a.store_code = p_store
     and a.created_at > now() - interval '24 hours' and a.decision in ('allow', 'confirm_whatsapp', 'hold');
  if v_undelivered >= 2 then v_action := 'refuse';
  else
    if p_name_problem is not null then v_reasons := array_append(v_reasons, 'invalid_name'); end if;
    if v_same > 0 then v_reasons := array_append(v_reasons, 'duplicate_order'); end if;
    if v_phone >= 3 then v_reasons := array_append(v_reasons, 'too_many_orders_phone'); end if;
    if v_browser >= 4 then v_reasons := array_append(v_reasons, 'too_many_orders_browser'); end if;
    v_action := case when cardinality(v_reasons) > 0 then 'hold' when v_undelivered = 1 then 'confirm_whatsapp' else 'allow' end;
  end if;
  return jsonb_build_object('action', v_action, 'reasons', to_jsonb(v_reasons), 'undelivered_90d', v_undelivered);
end $$;
revoke all on function public.order_gate_preview(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.order_gate_preview(text, text, text, text, text) to service_role;

-- One call per test order, after the server priced it. The owner is checked again here, by id, against the store's members.
create function public.order_test_begin(p_store text, p_event_id uuid, p_owner uuid, p_gate jsonb, p_quote jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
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
end $$;
revoke all on function public.order_test_begin(text, uuid, uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.order_test_begin(text, uuid, uuid, jsonb, jsonb) to service_role;

create function public.order_test_purge() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.store_test_orders where created_at < now() - interval '7 days';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.order_test_purge() from public, anon, authenticated;

-- Owner: this store's test orders of the last 7 days (inside owner_home; no membership check of its own).
create function public.order_test_list(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
    select o.order_number, o.created_at, o.created_at + interval '7 days' as deleted_at, o.would_do, o.would_reasons, o.total_minor, o.delivery_minor, o.subtotal_minor,
           round(o.total_minor / power(10, s.minor_digits)::numeric / f.per_usd, 2) as total_usd,
           (select jsonb_agg(jsonb_build_object('quantity', (i->>'quantity')::integer,
                     'title', coalesce((select l.title from public.country_listings l where l.store_code = p_store and l.slug = i->>'slug'), i->>'slug')))
              from jsonb_array_elements(o.items) i) as products
      from public.store_test_orders o join public.stores s on s.code = o.store_code join public.store_commerce_facts f on f.store_code = o.store_code
     where o.store_code = p_store and o.created_at > now() - interval '7 days' order by o.created_at desc limit 20) x
$$;
revoke all on function public.order_test_list(text) from public, anon, authenticated;

select cron.schedule('yawmiyati-test-orders-purge', '23 * * * *', 'select public.order_test_purge();');

-- ---------------------------------------------------------------- the storefront's read problems, counted
-- The storefront Worker reports when the database failed a visitor's read: once it had to serve the last good copy,
-- once it had nothing to serve. Counts only (store, hour, two numbers); the Worker sends at most one report per store
-- every 30 seconds, and a single call can only add one.
create table public.public_read_incidents (
  store_code text not null references public.stores(code),
  hour timestamptz not null,
  last_good_served integer not null default 0,
  failed integer not null default 0,
  primary key (store_code, hour)
);
alter table public.public_read_incidents enable row level security;
revoke all on public.public_read_incidents from public, anon, authenticated;

create function public.public_read_report(p_store text, p_served boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.stores where code = p_store) or p_served is null then return; end if;
  insert into public.public_read_incidents(store_code, hour, last_good_served, failed)
  values (p_store, date_trunc('hour', now()), case when p_served then 1 else 0 end, case when p_served then 0 else 1 end)
  on conflict (store_code, hour) do update
    set last_good_served = least(public.public_read_incidents.last_good_served + excluded.last_good_served, 100000),
        failed = least(public.public_read_incidents.failed + excluded.failed, 100000);
  delete from public.public_read_incidents where hour < now() - interval '14 days';
end $$;
revoke all on function public.public_read_report(text, boolean) from public;
grant execute on function public.public_read_report(text, boolean) to anon, authenticated, service_role;

create or replace function public.public_read_health(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with i as (select coalesce(sum(x.last_good_served), 0) as served, coalesce(sum(x.failed), 0) as failed, max(x.hour) as last_hour
               from public.public_read_incidents x where x.store_code = p_store and x.hour > now() - interval '24 hours')
  select jsonb_build_object('built_at', s.built_at, 'age_seconds', case when s.built_at > '-infinity' then round(extract(epoch from now() - s.built_at)) end,
           'build_ms', s.build_ms, 'products', s.products, 'visible', st.catalog_release_enabled, 'serving', case when public.public_snapshot_ok(p_store) then 'prepared' else 'live' end,
           'last_error', s.last_error, 'last_error_at', s.last_error_at,
           'last_good_served_24h', i.served, 'failed_24h', i.failed, 'last_incident_hour', i.last_hour,
           -- Healthy: hidden store, or a snapshot that builds in reasonable time, no rebuild error in the last 30 minutes,
           -- and no visitor left without an answer in the last 24 hours.
           'ok', (not st.catalog_release_enabled) or (coalesce(s.build_ms, 0) < 8000 and s.built_at > now() - interval '15 minutes'
                  and (s.last_error_at is null or s.last_error_at < now() - interval '30 minutes') and i.failed = 0))
    from public.public_snapshot s join public.stores st on st.code = s.store_code cross join i where s.store_code = p_store
$$;

-- ---------------------------------------------------------------- the owner page reads both
create or replace function public.owner_home(p_store text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
declare v_last timestamptz; v_max integer;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  select max(synced_at) into v_last from public.taager_catalog where market = p_store;
  select stock_max_age_hours into v_max from public.brain_settings where store_code = p_store;
  return jsonb_build_object(
    'store', p_store,
    'visible', (select catalog_release_enabled from public.stores where code = p_store),
    'checkout', (select checkout_enabled from public.stores where code = p_store),
    'sync', jsonb_build_object('last_sync_at', v_last, 'max_age_hours', coalesce(v_max, 72),
      'hours_left', case when v_last is null then null else round((coalesce(v_max, 72) - extract(epoch from (now() - v_last)) / 3600.0)::numeric, 1) end,
      'products', (select count(*) from public.taager_catalog where market = p_store)),
    'on_store', (select jsonb_build_object('products', count(*), 'visible', count(*) filter (where s.hidden_reason is null)) from public.brain_listing_state(p_store) s),
    'builds', coalesce((select jsonb_agg(b order by b.created_at desc) from (
        select r.id, r.stage, r.status, r.progress, r.error, r.created_at, r.updated_at, r.finished_at, r.summary->'budget_stop' as budget_stop, r.summary->'build' as build,
               (select count(*) from public.brain_product_analysis a where a.run_id = r.id and a.stage = 'selected' and a.owner_decision is null) as waiting,
               -- Approved, but not on the store from this build: approved before "approve = publish" existed, or left out by a publish check.
               (select count(*) from public.brain_product_analysis a where a.run_id = r.id and a.stage = 'selected' and a.owner_decision = 'approved'
                  and not exists (select 1 from public.brain_listings bl where bl.store_code = p_store and bl.run_id = r.id and bl.taager_product_id = a.product_id)) as approved_waiting
          from public.brain_runs r where r.store_code = p_store and (r.status in ('running', 'paused_budget', 'awaiting_review') or r.updated_at > now() - interval '2 days')
         order by r.created_at desc limit 6) b), '[]'::jsonb),
    'budget', public.brain_budget_state_core(),
    'store_today_microusd', public.brain_spent_today(p_store),
    'store_daily_cap_microusd', (select daily_budget_microusd from public.brain_settings where store_code = p_store),
    'health', (select jsonb_build_object('checked_at', h.checked_at, 'trigger', h.trigger, 'ok', h.ok, 'results', h.results) from public.brain_health h order by h.checked_at desc limit 1),
    -- Session 7: how the storefront's reads are doing, and the owner's own test orders (kept 7 days).
    'store_speed', public.public_read_health(p_store),
    'test_orders', public.order_test_list(p_store));
end $$;
