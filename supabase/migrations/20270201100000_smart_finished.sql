-- Smart pricing finished, quantity prices that save nothing, and one first alignment (session M2, 1 Jan 2027; docs/handoff/SESSION-M2.md, SMART-PRICING.md).
-- Everything here waits for the owner's own step: smart pricing stays off until its switch, or until the first alignment of the store.
--                                                                        Undo: docs/handoff/undo/smart-finished-undo.sql.

-- The dollars of an order's floor count at the proven payout rate; until then the floor is exactly today's (owner, 30 Dec 2026: docs/handoff/DOLLAR-RATE.md).
create or replace function public.store_order_floor(p_store text, p_today bigint) returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce((select round((case when p_store = 'sa' then 5 else 3 end) * s.payout_per_usd * power(10::numeric, st.minor_digits))::bigint
    from public.store_smart_pricing s join public.stores st on st.code = s.store_code where s.store_code = p_store and s.enabled and s.payout_proven), p_today) $$;
-- One piece alone is an order too: it earns the order's floor.
create or replace function public.store_single_floor(p_store text, p_today bigint) returns bigint language sql stable security definer set search_path = '' as $$
  select public.store_order_floor(p_store, p_today) $$;

-- ---- one first alignment for each store ----
-- It runs inside the store's night, once: after the pause, on a fresh Taager reading, while the store is closed and never had an order.
-- It switches smart pricing on there and moves every price straight to where the rules want it; afterwards a night moves a price by at most 5%.
create table public.price_alignment (
  store_code text primary key references public.stores(code), armed boolean not null default true, started_at timestamptz, done_at timestamptz,
  result jsonb, set_by uuid, set_at timestamptz not null default now()
);
insert into public.price_alignment(store_code) select s.code from public.stores s;
alter table public.price_alignment enable row level security;
revoke all on public.price_alignment from public, anon, authenticated;

-- Why it does not run now; null: it may.
create function public.price_alignment_waits(p_store text) returns text language sql stable security definer set search_path = '' as $$
  select case when a.done_at is not null then 'done' when not a.armed then 'off'
              when s.checkout_enabled or exists (select 1 from public.launch_windows w where w.store_code = p_store and w.closed_at is null) then 'store_open'
              when exists (select 1 from public.store_orders o where o.store_code = p_store) then 'had_orders'
              when public.catalogue_paused() then 'paused'
              when public.store_last_sync(p_store) is null or public.store_sync_step(p_store) <> 'fresh' then 'sync_not_fresh' end
    from public.price_alignment a join public.stores s on s.code = a.store_code where a.store_code = p_store $$;
create function public.price_alignment_begin(p_store text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.price_alignment a where a.store_code = p_store for update;
  if not found or public.price_alignment_waits(p_store) is not null then return false; end if;
  update public.price_alignment set started_at = clock_timestamp() where store_code = p_store;
  update public.store_smart_pricing set enabled = true, set_at = now() where store_code = p_store and not enabled;
  return true;
end $$;
-- Ten minutes are more than a night has. A run that broke off stays armed and goes again the next night.
create function public.price_alignment_running(p_store text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.price_alignment a where a.store_code = p_store and a.armed and a.done_at is null and a.started_at > clock_timestamp() - interval '10 minutes') and public.price_alignment_waits(p_store) is null $$;
create function public.price_alignment_end(p_store text, p_result jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.price_alignment set done_at = clock_timestamp(), result = coalesce(p_result, '{}'::jsonb) where store_code = p_store and done_at is null and started_at is not null;
  return found;
end $$;
create function public.owner_price_alignment_set(p_store text, p_on boolean) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.price_alignment set armed = p_on, set_by = auth.uid(), set_at = now() where store_code = p_store and done_at is null and p_on is not null;
  if not found then raise exception 'not_possible' using errcode = '22023'; end if;
  insert into public.owner_channel_log(who, via, store_code, what, subject) values (auth.uid(), 'admin', p_store, 'First alignment of prices', case when p_on then 'on' else 'off' end);
  return true;
end $$;

-- ---- quantity prices ----
-- A quantity price that saves the shopper less than `quantity_saving_bps` against single pieces is taken off. The offers refuse such a price when
-- they are made; it can only come about afterwards, when the single price went down.
alter table public.price_rules add column quantity_saving_bps integer not null default 300 check (quantity_saving_bps between 0 and 5000);
create function public.quantity_prices_clean(p_store text) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.store_offers o set status = 'rejected', decided_at = now(), meta = coalesce(o.meta, '{}'::jsonb) || jsonb_build_object('rejected_reason', 'it saves too little')
    from public.brain_listings b, public.price_rules r
   where o.store_code = p_store and o.kind = 'quantity' and o.status = 'approved' and b.store_code = p_store and b.listing_id = o.listing_id and r.store_code = p_store
     and o.price_minor * 10000 > o.quantity * b.price_minor * (10000 - r.quantity_saving_bps);
  get diagnostics n = row_count; return n;
end $$;

-- ---- what the nightly step says about each product ----
-- `weak`: a ceiling it cannot keep (pricing/smart.ts), so it is never featured. `out`: no price is allowed at all, so it is hidden until one is.
create or replace function public.brain_smart_roles_save(p_store text, p_rows jsonb) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not public.smart_pricing_on(p_store) then return 0; end if;
  if jsonb_typeof(p_rows) <> 'array' or exists (select 1 from jsonb_array_elements(p_rows) r where coalesce(r->>'role', '') not in ('attract', 'normal', 'profit', 'add_on') or coalesce(r->>'listing_id', '') !~ '^[0-9a-f-]{36}$'
     or coalesce(r->>'weak', 'x') !~ '^[a-z_]{1,40}$' or coalesce(r->>'out', 'x') !~ '^[a-z_]{1,40}$') then
    raise exception 'invalid_rows' using errcode = '22023';
  end if;
  update public.brain_listings b set pricing = jsonb_set(coalesce(b.pricing, '{}'::jsonb), '{smart}', (coalesce(b.pricing->'smart', '{}'::jsonb) - 'weak' - 'out')
         || jsonb_strip_nulls(jsonb_build_object('role', r->>'role', 'weak', r->>'weak', 'out', r->>'out'))
         || case when b.pricing->'smart'->>'role' is distinct from r->>'role' or b.pricing->'smart'->>'role_since' is null then jsonb_build_object('role_since', to_char(now() at time zone 'utc', 'YYYY-MM-DD')) else '{}'::jsonb end)
    from jsonb_array_elements(p_rows) r
   where b.store_code = p_store and b.listing_id = (r->>'listing_id')::uuid
     and (b.pricing->'smart'->>'role', b.pricing->'smart'->>'weak', b.pricing->'smart'->>'out') is distinct from (r->>'role', r->>'weak', r->>'out');
  get diagnostics n = row_count;
  return n;
end $$;

create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception $q$% holds the text % times: %$q$, p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
-- Hidden while no price is allowed (the one case the reasons above it do not catch: alone it ships free and earns too little).
select pg_temp.swap('public.brain_listing_state_base(text)', $o$             (select o.price_minor from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved' limit 1)) then 'margin_below_share'$o$,
  $n$             (select o.price_minor from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved' limit 1)) then 'margin_below_share'
      when b.pricing->'smart'->>'out' is not null and public.smart_pricing_on(p_store) then 'margin_below_share'$n$);
-- The 5% a night, and one change a day, hold for every night but the one alignment. The safety limits hold for both.
create or replace function public.smart_step_ok(p_store text, p_listing uuid, p_old bigint, p_new bigint, p_cost bigint, p_min bigint) returns boolean language sql stable security definer set search_path = '' as $$
  select p_new > 0 and p_cost > 0
     and (public.price_alignment_running(p_store) or (abs(p_new - p_old) * 100 <= p_old * 5
          and not exists (select 1 from public.brain_autopilot_log l where l.store_code = p_store and l.kind = 'price_change' and l.ref = p_listing::text and l.created_at >= public.store_day_start(p_store, public.store_day(p_store)))))
     and (p_new > p_old or (p_new >= coalesce(p_min, 0) and n.net >= public.store_order_floor(p_store, f.margin_floor_minor) and (n.net + f.undelivered_cost_minor) * 10000 >= public.store_offer_share_bps(p_store)::numeric * p_new))
    from public.store_commerce_facts f cross join lateral (select public.store_profit(p_new, p_cost, p_min, f.vat_added_profit_bps) - f.undelivered_cost_minor as net) n
   where f.store_code = p_store $$;
-- The lowest price the rules allow is never "too much over the supplier's minimum": under it an order would earn too little.
select pg_temp.swap('public.brain_reprice_apply_rules(text)', $o$       and coalesce(p.pricing->>'competitor_basis', '') <> 'exact'$o$, $n$       and coalesce(p.pricing->>'competitor_basis', '') <> 'exact'
       and not (public.smart_pricing_on(p_store) and p.new_price_minor <= coalesce((p.pricing->'smart'->>'low_minor')::bigint, 0))$n$);
drop function pg_temp.swap(text, text, text);

-- ---- the cart ----
-- Of the products that fit this cart and bring it to free delivery (the store's own server chose them), the one that is best for the WHOLE order, the
-- delivery we then pay included; nothing with which the order would lose. The answer is one id, never a figure (_shared/pricing/cart-closer.ts is the same rule).
create function public.public_cart_closer(p_store text, p_cart uuid[], p_choices uuid[]) returns uuid language sql stable security definer set search_path = '' as $$
  with f as (select c.*, (select o.price_minor from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved' limit 1) as free_from from public.store_commerce_facts c
              where c.store_code = p_store and public.smart_pricing_on(p_store) and cardinality(p_cart) between 1 and 30 and cardinality(p_choices) between 2 and 12),
  p as (select b.listing_id, b.price_minor, public.store_profit(b.price_minor, public.taager_minor(t.financials->'originalPrice', s.minor_digits), public.taager_minor(t.financials->'price', s.minor_digits), f.vat_added_profit_bps) as profit
          from f join public.stores s on s.code = p_store join public.brain_listings b on b.store_code = p_store and b.listing_id = any (p_cart || p_choices)
          join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku))
  select c.listing_id from p c cross join f cross join lateral (select sum(x.profit) as profit, sum(x.price_minor) as price from p x where x.listing_id = any (p_cart)) o
   where f.free_from is not null and c.listing_id = any (p_choices) and c.listing_id <> all (p_cart) and o.profit + c.profit - f.delivery_fee_minor - f.undelivered_cost_minor >= 0
   order by c.profit desc, c.price_minor, c.listing_id limit 1 $$;
revoke all on function public.public_cart_closer(text, uuid[], uuid[]) from public;
grant execute on function public.public_cart_closer(text, uuid[], uuid[]) to anon, authenticated, service_role;

-- ---- what the owner reads ----
create function public.owner_price_rules() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_agg(jsonb_build_object('store', s.code, 'smart', p.enabled, 'payout_proven', p.payout_proven, 'payout_per_usd', p.payout_per_usd, 'currency', s.currency,
      'real_above_percent', r.real_shop_above_bps / 100.0, 'similar_above_percent', r.similar_store_above_bps / 100.0, 'days', r.compare_days,
      'real', (select count(*) from public.real_shop_doors(s.code)), 'similar', (select count(*) from public.similar_store_doors(s.code)),
      'newest', (select max(d) from (select max(x.seen_at)::date as d from public.real_shop_doors(s.code) x union all select max(y.checked_on) from public.similar_store_doors(s.code) y) z),
      'pass', (select count(*) from public.product_standing t where t.store_code = s.code and t.real_shop = 'pass'), 'never_featured', (select count(*) from public.product_standing t where t.store_code = s.code and t.last),
      'alignment', jsonb_build_object('waits', public.price_alignment_waits(s.code), 'done_at', a.done_at, 'result', a.result)) order by s.code)
    from public.stores s join public.store_smart_pricing p on p.store_code = s.code join public.price_rules r on r.store_code = s.code join public.price_alignment a on a.store_code = s.code);
end $$;

revoke all on function public.price_alignment_waits(text), public.price_alignment_begin(text), public.price_alignment_running(text), public.price_alignment_end(text, jsonb), public.owner_price_alignment_set(text, boolean),
  public.quantity_prices_clean(text), public.owner_price_rules() from public, anon, authenticated;
grant execute on function public.price_alignment_begin(text), public.price_alignment_end(text, jsonb), public.quantity_prices_clean(text) to service_role;
grant execute on function public.owner_price_alignment_set(text, boolean), public.owner_price_rules() to authenticated;

-- Wrong by itself, corrected now: quantity prices that save nothing.
do $$ declare s text; begin for s in select code from public.stores loop perform public.quantity_prices_clean(s); end loop; end $$;
