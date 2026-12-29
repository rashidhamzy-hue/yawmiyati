-- Smart pricing (owner, 28 Dec 2026; docs/handoff/SMART-PRICING.md, supabase/functions/_shared/pricing/smart.ts). OFF in every store:
-- applying this file changes no price, no offer and no check. While a store's switch is on:
--   * a product alone only has to keep 12.5% and never lose; the profit an order must earn is asked of offers (pairs, several
--     pieces, a day's price), and its dollars are counted at the reporting rate, or at the payout rate once it is proven;
--   * the night's price step is at most 5%, once per store day; an add-on is never the main product of a pair.
-- Apply before the code that reads the switch is deployed. The switch itself is the owner's.

create table public.store_smart_pricing (
  store_code text primary key references public.stores(code),
  enabled boolean not null default false,
  payout_proven boolean not null default false,
  payout_per_usd numeric(14,4) check (payout_per_usd > 0),
  set_by uuid, set_at timestamptz not null default now(),
  check (not payout_proven or payout_per_usd is not null)
);
comment on table public.store_smart_pricing is 'One switch per store for smart pricing, and the rate Taager really pays, once the owner marked it as proven.';
alter table public.store_smart_pricing enable row level security;
revoke all on public.store_smart_pricing from public, anon, authenticated;
grant select on public.store_smart_pricing to service_role;
insert into public.store_smart_pricing(store_code) select f.store_code from public.store_commerce_facts f;

create function public.smart_pricing_on(p_store text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select s.enabled from public.store_smart_pricing s where s.store_code = p_store), false)
$$;
-- The least an ORDER earns. Off: the store's own figure, untouched. On: the same dollars at the rate they really arrive at.
create function public.store_order_floor(p_store text, p_today bigint) returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce((select round((case when p_store = 'sa' then 5 else 3 end) * case when s.payout_proven then s.payout_per_usd else public.reporting_per_usd(p_store) end * power(10::numeric, st.minor_digits))::bigint
    from public.store_smart_pricing s join public.stores st on st.code = s.store_code where s.store_code = p_store and s.enabled), p_today)
$$;
-- The least ONE PRODUCT earns alone. Off: the store's figure. On: nothing more than "never a loss"; the 12.5% is checked beside it.
create function public.store_single_floor(p_store text, p_today bigint) returns bigint language sql stable security definer set search_path = '' as $$
  select case when public.smart_pricing_on(p_store) then 0 else p_today end
$$;
-- A night's step: at most 5%, once per store day, and either a price that keeps every limit or one on its way up to it.
create function public.smart_step_ok(p_store text, p_listing uuid, p_old bigint, p_new bigint, p_cost bigint, p_min bigint) returns boolean language sql stable security definer set search_path = '' as $$
  select p_new > 0 and p_cost > 0 and abs(p_new - p_old) * 100 <= p_old * 5
     and not exists (select 1 from public.brain_autopilot_log l where l.store_code = p_store and l.kind = 'price_change' and l.ref = p_listing::text and l.created_at >= public.store_day_start(p_store, public.store_day(p_store)))
     and (p_new > p_old or (p_new >= coalesce(p_min, 0) and n.net >= 0 and (n.net + f.undelivered_cost_minor) * 10000 >= public.store_offer_share_bps(p_store)::numeric * p_new))
    from public.store_commerce_facts f cross join lateral (select public.store_profit(p_new, p_cost, p_min, f.vat_added_profit_bps) - f.undelivered_cost_minor as net) n
   where f.store_code = p_store
$$;
create function public.smart_add_ons(p_store text) returns table(listing_id uuid) language sql stable security definer set search_path = '' as $$
  select b.listing_id from public.brain_listings b where b.store_code = p_store and public.smart_pricing_on(p_store) and b.pricing->'smart'->>'role' = 'add_on'
$$;

-- The night's roles, saved without touching a price. Refused while the switch is off.
create function public.brain_smart_roles_save(p_store text, p_rows jsonb) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not public.smart_pricing_on(p_store) then return 0; end if;
  if jsonb_typeof(p_rows) <> 'array' or exists (select 1 from jsonb_array_elements(p_rows) r where coalesce(r->>'role', '') not in ('attract', 'normal', 'profit', 'add_on') or coalesce(r->>'listing_id', '') !~ '^[0-9a-f-]{36}$') then
    raise exception 'invalid_rows' using errcode = '22023';
  end if;
  update public.brain_listings b set pricing = jsonb_set(coalesce(b.pricing, '{}'::jsonb), '{smart}', coalesce(b.pricing->'smart', '{}'::jsonb) || jsonb_build_object('role', r->>'role', 'role_since', to_char(now() at time zone 'utc', 'YYYY-MM-DD')))
    from jsonb_array_elements(p_rows) r
   where b.store_code = p_store and b.listing_id = (r->>'listing_id')::uuid and b.pricing->'smart'->>'role' is distinct from r->>'role';
  get diagnostics n = row_count;
  return n;
end $$;

-- The owner's two marks. Both ask who is there, like every owner switch.
create function public.owner_smart_pricing_set(p_store text, p_on boolean) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_on is null then raise exception 'invalid_switch' using errcode = '22023'; end if;
  update public.store_smart_pricing set enabled = p_on, set_by = auth.uid(), set_at = now() where store_code = p_store;
  if not found then raise exception 'unknown_store' using errcode = '22023'; end if;
  insert into public.owner_channel_log(who, via, store_code, what, subject) values (auth.uid(), 'admin', p_store, 'Smart pricing', case when p_on then 'on' else 'off' end);
  return true;
end $$;
-- The rate Taager really paid out at. It also becomes the reporting rate, so floors, reports and ad decisions keep one rate. Null takes the mark back.
create function public.owner_payout_rate_proven(p_store text, p_per_usd numeric, p_as_of date) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_per_usd is not null then perform public.owner_rate_set(p_store, p_per_usd, p_as_of); end if;
  update public.store_smart_pricing set payout_proven = p_per_usd is not null, payout_per_usd = p_per_usd, set_by = auth.uid(), set_at = now() where store_code = p_store;
  if not found then raise exception 'unknown_store' using errcode = '22023'; end if;
  insert into public.owner_channel_log(who, via, store_code, what, subject) values (auth.uid(), 'admin', p_store, 'Payout rate', coalesce(p_per_usd::text || ' proven from ' || p_as_of, 'not proven'));
  return true;
end $$;

revoke all on function public.smart_pricing_on(text), public.store_order_floor(text, bigint), public.store_single_floor(text, bigint), public.smart_step_ok(text, uuid, bigint, bigint, bigint, bigint), public.smart_add_ons(text),
  public.brain_smart_roles_save(text, jsonb), public.owner_smart_pricing_set(text, boolean), public.owner_payout_rate_proven(text, numeric, date) from public, anon, authenticated, service_role;
grant execute on function public.smart_pricing_on(text), public.store_order_floor(text, bigint), public.store_single_floor(text, bigint), public.smart_add_ons(text), public.brain_smart_roles_save(text, jsonb) to service_role;
grant execute on function public.owner_smart_pricing_set(text, boolean), public.owner_payout_rate_proven(text, numeric, date) to authenticated;

-- ---- the checks that hold a figure of profit: the same text, asking the two functions above
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;
-- One product alone.
select pg_temp.swap('public.brain_autopilot_apply(text)', '- f.undelivered_cost_minor < f.margin_floor_minor', '- f.undelivered_cost_minor < public.store_single_floor(p_store, f.margin_floor_minor)');
select pg_temp.swap('public.brain_claude_decide(text,text,uuid[],text,date)', '- f.undelivered_cost_minor < f.margin_floor_minor', '- f.undelivered_cost_minor < public.store_single_floor(p_store, f.margin_floor_minor)');
select pg_temp.swap('public.brain_reprice_decide(text,uuid[],text)', '- f.undelivered_cost_minor < f.margin_floor_minor', '- f.undelivered_cost_minor < public.store_single_floor(p_store, f.margin_floor_minor)');
select pg_temp.swap('public.brain_publish_prepared(text,jsonb,text)', 'v_net < f.margin_floor_minor', 'v_net < public.store_single_floor(p_store, f.margin_floor_minor)');
select pg_temp.swap('public.brain_listing_state_base(text)', $o$case when b.pricing->'profit_level'->>'level' = 'flexible' then least(f.margin_floor_flexible_minor, f.margin_floor_minor) else f.margin_floor_minor end$o$,
  $n$public.store_single_floor(f.store_code, case when b.pricing->'profit_level'->>'level' = 'flexible' then least(f.margin_floor_flexible_minor, f.margin_floor_minor) else f.margin_floor_minor end)$n$);
-- One more reason to hide, only while the switch is on: a product that could make a mixed order lose (tax counted on the whole profit, its part of a free delivery paid).
select pg_temp.swap('public.brain_listing_state_base(text)', $o$      when (t.item_type = 'bundle' or bp.listing_id is not null)$o$, $n$      when public.smart_pricing_on(p_store)
       and public.store_profit(b.price_minor, public.taager_minor(t.financials->'originalPrice', s.minor_digits), null::bigint, f.vat_added_profit_bps) - f.undelivered_cost_minor < public.offer_delivery_part(b.price_minor, f.delivery_fee_minor,
             (select o.price_minor from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved' limit 1)) then 'margin_below_share'
      when (t.item_type = 'bundle' or bp.listing_id is not null)$n$);
select pg_temp.swap('public.store_check_core(text)', $o$case when c.pricing->'profit_level'->>'level' = 'flexible' then least(f.margin_floor_flexible_minor, f.margin_floor_minor) else f.margin_floor_minor end as margin_floor_minor$o$,
  $n$public.store_single_floor(f.store_code, case when c.pricing->'profit_level'->>'level' = 'flexible' then least(f.margin_floor_flexible_minor, f.margin_floor_minor) else f.margin_floor_minor end) as margin_floor_minor$n$);
-- The night's step: smart rules while the switch is on, the older test while it is off.
select pg_temp.swap('public.brain_reprice_apply_rules(text)', $o$if p.new_price_minor is null or v_cost is null or (p.new_price_minor < coalesce(v_floor, 0) and not coalesce(f.taager_discounts_proven, false))$o$,
  $n$if p.new_price_minor is null or v_cost is null or (case when public.smart_pricing_on(p_store) then not coalesce(public.smart_step_ok(p_store, p.listing_id, p.old_price_minor, p.new_price_minor, v_cost, v_floor), false) else (p.new_price_minor < coalesce(v_floor, 0) and not coalesce(f.taager_discounts_proven, false))$n$);
select pg_temp.swap('public.brain_reprice_apply_rules(text)', $o$then least(f.margin_floor_flexible_minor, f.margin_floor_minor) else f.margin_floor_minor end) then$o$, $n$then least(f.margin_floor_flexible_minor, f.margin_floor_minor) else f.margin_floor_minor end) end) then$n$);
-- What an order must earn: the owner's own prices and every offer.
select pg_temp.swap('public.brain_owner_prices(text,jsonb)', '- f.undelivered_cost_minor < f.margin_floor_minor', '- f.undelivered_cost_minor < public.store_order_floor(p_store, f.margin_floor_minor)');
select pg_temp.swap('public.owner_price_check(text,jsonb)', 'f.free_from, f.margin_floor_minor,', 'f.free_from, public.store_order_floor(p_store, f.margin_floor_minor) as margin_floor_minor,');
select pg_temp.swap('public.brain_autopilot_apply(text)', $o$coalesce(o.profit_full_minor, -1) >= f.margin_floor_minor$o$, $n$coalesce(o.profit_full_minor, -1) >= public.store_order_floor(p_store, f.margin_floor_minor)$n$);
select pg_temp.swap('public.brain_offers_apply_rules(text)', 'coalesce(f.margin_floor_minor, 0)', 'coalesce(public.store_order_floor(p_store, f.margin_floor_minor), 0)');
select pg_temp.swap('public.brain_daily_offer_inputs_day(text,date)', $o$'margin_floor_minor', f.margin_floor_minor$o$, $n$'margin_floor_minor', public.store_order_floor(p_store, f.margin_floor_minor)$n$);
select pg_temp.swap('public.store_daily_offer_state(text,date,date)', 'f.margin_floor_minor as floor_profit', 'public.store_order_floor(p_store, f.margin_floor_minor) as floor_profit');
-- Offers: read once per call (the CTE f), an add-on never leads a pair, and one that earns little alone may be sold in several pieces.
select pg_temp.swap('public.store_offer_state_compute(text)', 'with f as (select x.*,', 'with f as (select x.*, public.store_order_floor(p_store, x.margin_floor_minor) as order_floor,');
select pg_temp.swap('public.store_offer_state_compute(text)', 'f.margin_floor_minor as keep, f.share, c.is_bundle as unit_is_set', 'f.order_floor as keep, f.share, c.is_bundle as unit_is_set');
select pg_temp.swap('public.store_offer_state_compute(text)', $o$f.second_on, f.free_from, f.delivery_fee_minor as fee, f.margin_floor_minor as keep$o$, $n$f.second_on, f.free_from, f.delivery_fee_minor as fee, f.order_floor as keep$n$);
select pg_temp.swap('public.store_offer_state_compute(text)', $o$  pk as materialized (select * from public.store_listing_families(p_store)),$o$, $n$  addon as materialized (select a.listing_id from public.smart_add_ons(p_store) a),
  pk as materialized (select * from public.store_listing_families(p_store)),$n$);
select pg_temp.swap('public.store_offer_state_compute(text)', 'when q1.not_featured then', $n$when q1.not_featured and (q1.listing_id not in (select x.listing_id from addon x) or q1.listing_id in (select c.listing_id from c where c.never_offered)) then$n$);
select pg_temp.swap('public.store_offer_state_compute(text)', 'when b1.main_not_featured or b1.second_never then', $n$when b1.main_not_featured or b1.second_never or (b1.items->0->>'listing_id')::uuid in (select x.listing_id from addon x) then$n$);
