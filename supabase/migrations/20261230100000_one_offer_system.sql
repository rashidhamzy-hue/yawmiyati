-- One offer system in every store (owner, 26 Dec 2026; docs/handoff/OFFERS-SYSTEM.md). NOT to be applied before 29 December 2026
-- (owner), and only after 20261230090000_pricing_ladder.sql. Offers that exist after it:
--   quantity ladder (2 and 3 pieces of a featured product) · our own sets · daily price cuts · one free-delivery amount a store.
-- Everything else goes: free-delivery days, "eligible" products and sets, delivery inside a single product's price, standing
-- sales, one-day quantity deals, deals of 4 and 5 pieces, low-stock signals.
-- Same figures as supabase/functions/_shared/pricing/offer-rules.ts; src/test/offer-system.test.ts compares the two.
-- Nothing is deleted: offers of the old kinds are marked rejected, with the reason.

-- ------------------------------------------------------------------ helpers
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

-- The market's price style (pricing/delivered.ts STYLE): the first styled price that is not under p_minor.
create or replace function public.store_price_style(p_store text, p_minor bigint) returns bigint
language sql immutable set search_path = '' as $$
  select min(p.period * n.i + e)
    from (values ('sa', 1000::bigint, array[900]::bigint[]), ('ae', 1000, array[900]), ('eg', 1000, array[900]), ('om', 1000, array[500, 900]), ('iq', 500000, array[0])) p(store, period, endings)
    cross join lateral (select unnest(array[p_minor / p.period, p_minor / p.period + 1]) as i) n
    cross join lateral unnest(p.endings) e
   where p.store = p_store and p.period * n.i + e >= p_minor and p.period * n.i + e > 0
$$;
revoke all on function public.store_price_style(text, bigint) from public, anon, authenticated;

-- One switch, not two: this column follows pricing/switch.ts. The ladder itself is on in every store now.
alter table public.store_commerce_facts rename column quantity_ladder to delivery_in_prices;
comment on column public.store_commerce_facts.delivery_in_prices is 'Set by the nightly loop from pricing/switch.ts: the shown prices hold the delivery fee, so there is no free delivery.';
alter table public.store_commerce_facts drop column free_delivery_keep_minor;

-- The share of its price every offer keeps, so that ONE free-delivery amount is safe whatever is in the order
-- (offer-rules.ts ORDER_MIN_MARGIN_BPS: 12.5%). No free delivery, no such share.
create or replace function public.store_offer_share_bps(p_store text) returns integer
language sql stable security definer set search_path = '' as $$
  select case when f.delivery_in_prices then 0 else 1250 end from public.store_commerce_facts f where f.store_code = p_store
$$;
revoke all on function public.store_offer_share_bps(text) from public, anon, authenticated;
grant execute on function public.store_offer_share_bps(text) to service_role;

-- The product on sale that earns the smallest share of its price (the packs sold on a product's card included). Deals, sets and
-- daily prices never earn under the share above, so an order can never be thinner than this.
create or replace function public.store_thinnest_margin(p_store text) returns table(margin_bps integer, title text)
language sql stable security definer set search_path = '' as $$
  select floor(x.profit * 10000.0 / x.price_minor)::integer, x.title
    from (select c.title, c.price_minor, public.store_profit(c.price_minor, c.cost_minor, c.floor_minor, f.vat_added_profit_bps) as profit
            from public.store_listing_costs(p_store) c join public.store_commerce_facts f on f.store_code = p_store
           where c.cost_minor is not null and c.price_minor > 0
             and (c.visible or c.listing_id in (select p.listing_id from public.store_listing_families(p_store) p))) x
   order by x.profit::numeric / x.price_minor, x.title limit 1
$$;
revoke all on function public.store_thinnest_margin(text) from public, anon, authenticated;
grant execute on function public.store_thinnest_margin(text) to service_role;

-- ------------------------------------------------------------------ the data: old offers off, prices without delivery inside
drop trigger if exists store_offers_included_clears_daily on public.store_offers;
drop function if exists public.store_offers_included_clears_daily();
drop trigger if exists brain_pairs_follow_delivery on public.brain_listings;
drop function if exists public.brain_pairs_follow_delivery();

update public.store_offers set status = 'rejected', decided_by = null, decided_at = now(), decided_via = 'rules',
       meta = meta || jsonb_build_object('rejected_reason', 'one offer system, 26 Dec 2026', 'was_status', status)
 where status <> 'rejected' and (kind in ('sale', 'delivery_included') or (kind = 'quantity' and quantity not in (2, 3)));
update public.store_daily_offers set status = 'rejected',
       meta = meta || jsonb_build_object('rejected_reason', 'one offer system, 26 Dec 2026', 'was_status', status)
 where status <> 'rejected' and (kind <> 'markdown' or quantity <> 1);

alter table public.store_offers drop constraint store_offers_kind_check, drop constraint store_offers_check;
alter table public.store_offers
  add constraint store_offers_kind_check check (kind in ('quantity', 'bundle', 'free_delivery') or status = 'rejected'),
  add constraint store_offers_check check (kind <> 'quantity' or status = 'rejected' or (listing_id is not null and quantity in (2, 3)));
alter table public.store_daily_offers drop constraint store_daily_offers_kind_check, drop constraint store_daily_offers_check;
alter table public.store_daily_offers
  add constraint store_daily_offers_kind_check check ((kind = 'markdown' and quantity = 1) or status = 'rejected');

-- A product whose price held the delivery fee: the fee comes out, in the market's price style (up by at most 3%), never under
-- the supplier's minimum. The shopper pays the same or less: the price plus one delivery fee per order.
do $$
declare b record; v_new bigint; v_styled bigint; v_n integer := 0;
begin
  for b in select l.store_code, l.listing_id, l.variant_id, l.price_minor, coalesce(l.pricing, a.decision) as pricing, f.delivery_fee_minor as fee,
                  public.taager_minor(t.financials->'price', s.minor_digits) as minimum
             from public.brain_listings l
             join public.store_commerce_facts f on f.store_code = l.store_code join public.stores s on s.code = l.store_code
             left join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (l.run_id, l.store_code, l.taager_product_id, l.taager_variant_id)
             left join lateral (select c.financials from public.taager_catalog c where (c.market, c.sku) = (l.store_code, l.sku) order by c.synced_at desc limit 1) t on true
            where coalesce((coalesce(l.pricing, a.decision)->>'delivery_included')::boolean, false) loop
    v_new := greatest(b.price_minor - b.fee, coalesce(b.minimum, 1), 1);
    v_styled := public.store_price_style(b.store_code, v_new);
    if (v_styled - v_new) * 10000 <= v_new * 300 then v_new := v_styled; end if;
    v_new := least(v_new, b.price_minor);
    update public.brain_listings set price_minor = v_new, updated_at = now(),
           pricing = (b.pricing - 'delivery_included') || jsonb_build_object('price_minor', v_new, 'customer_total_minor', v_new + b.fee)
     where store_code = b.store_code and listing_id = b.listing_id;
    update public.listing_variants set price_minor = v_new where store_code = b.store_code and id = b.variant_id;
    update public.brain_reprice_proposals set status = 'superseded' where store_code = b.store_code and listing_id = b.listing_id and status = 'proposed';
    update public.store_daily_offers set status = 'rejected', decided_at = now(), decided_via = 'rules', meta = meta || jsonb_build_object('rejected_reason', 'the product was re-priced')
     where store_code = b.store_code and listing_id = b.listing_id and offer_day >= public.store_day(b.store_code) and status in ('approved', 'proposed');
    v_n := v_n + 1;
  end loop;
  raise notice 'delivery taken out of the price of % products', v_n;
end $$;
-- The build's own quantity deals were never read by the store; the ladder replaces them.
update public.brain_listings set extras = extras - 'quantity_offers' where extras ? 'quantity_offers';

-- ------------------------------------------------------------------ packs: 2 and 3 pieces are steps of the ladder; a bigger
-- pack is its own product (owner, 25 Dec 2026, rule 3)
drop function public.store_listing_family_rows(text);
create function public.store_listing_family_rows(p_store text)
returns table(listing_id uuid, slug text, title text, description text, price_minor bigint, currency text, category text, image text, sku text, hidden_reason text, base_sku text, units integer, head_listing_id uuid, family_quantity integer)
language sql stable security definer set search_path = '' as $function$
  with s as materialized (select * from public.brain_listing_state_base(p_store)),
  m as (
    select s.listing_id, s.sku, s.price_minor, coalesce(bi.base, s.sku) as base_sku, coalesce(bi.q, 1) as units
      from s
      left join public.taager_catalog t on (t.market, t.sku) = (p_store, s.sku)
      left join lateral (
        select nullif(t.detail->'variant'->'bundleItems'->0->>'sku', '') as base,
               (t.detail->'variant'->'bundleItems'->0->>'quantity')::integer as q
         where jsonb_typeof(t.detail->'variant'->'bundleItems') = 'array'
           and jsonb_array_length(case when jsonb_typeof(t.detail->'variant'->'bundleItems') = 'array' then t.detail->'variant'->'bundleItems' else '[]'::jsonb end) = 1
           and coalesce(t.detail->'variant'->'bundleItems'->0->>'quantity', '') ~ '^[0-9]{1,3}$'
           and (t.detail->'variant'->'bundleItems'->0->>'quantity')::integer >= 2) bi on bi.base is not null
     where s.hidden_reason is null and s.sku is not null
  ),
  h as (select distinct on (m.base_sku) m.base_sku, m.listing_id as head, m.units as head_units
          from m order by m.base_sku, m.units, m.price_minor, m.listing_id),
  f as (select m.listing_id, m.base_sku, m.units, h.head, m.units / h.head_units as qty
          from m join h on h.base_sku = m.base_sku
         where m.listing_id <> h.head and m.units % h.head_units = 0 and m.units / h.head_units <= 3)
  select s.listing_id, s.slug, s.title, s.description, s.price_minor, s.currency, s.category, s.image, s.sku,
         case when s.hidden_reason is null and f.listing_id is not null then 'in_family' else s.hidden_reason end,
         coalesce(f.base_sku, m.base_sku), coalesce(f.units, m.units), f.head, f.qty
    from s
    left join m on m.listing_id = s.listing_id
    left join f on f.listing_id = s.listing_id
$function$;
revoke all on function public.store_listing_family_rows(text) from public, anon, authenticated;

create or replace function public.store_listing_families(p_store text)
returns table(head_listing_id uuid, listing_id uuid, quantity integer, sku text, price_minor bigint)
language sql stable security definer set search_path = '' as $function$
  select r.head_listing_id, r.listing_id, r.family_quantity, r.sku, r.price_minor
    from public.store_listing_family_rows(p_store) r
   where r.hidden_reason = 'in_family' and r.family_quantity >= 2
$function$;

-- ------------------------------------------------------------------ standing offers: the ladder, sets, one free-delivery amount
delete from public.snapshot_work_offers; delete from public.snapshot_work_perks; delete from public.snapshot_work_quantity;
alter table public.snapshot_work_offers drop column free_delivery_eligible, drop column was_price_minor;
alter table public.snapshot_work_perks drop column free_delivery, drop column delivery_included;
alter table public.snapshot_work_quantity drop column free_delivery;

drop function public.store_offer_state(text);
drop function public.store_offer_state_compute(text);
create function public.store_offer_state_compute(p_store text)
returns table(id uuid, kind text, status text, listing_id uuid, quantity integer, price_minor bigint, slug text, title text, items jsonb, profit_minor bigint, profit_if_split_minor bigint, separate_minor bigint, problem text, detail text, profit_full_minor bigint, profit_taager_minor bigint, starts_at timestamptz, ends_at timestamptz, meta jsonb)
language sql stable security definer set search_path = '' as $function$
  with f as (select x.*, public.store_offer_share_bps(p_store) as share from public.store_commerce_facts x where x.store_code = p_store),
  c as (select co.*, coalesce(b.not_featured, false) as not_featured
          from public.store_listing_costs(p_store) co left join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, co.listing_id)),
  pk as materialized (select * from public.store_listing_families(p_store)),
  timing as (
    select o.id, case when o.starts_at is not null and o.starts_at > now() then 'not_started'
                      when o.ends_at is not null and o.ends_at <= now() then 'ended' end as problem
    from public.store_offers o where o.store_code = p_store
  ),
  -- ---- the quantity ladder: 2 and 3 pieces of a featured product. Every figure after the cost of refused orders.
  q0 as (
    select o.*, coalesce(o.title, c.title) as shown_title, c.listing_id as found, c.visible, c.not_featured, c.cost_minor as unit_cost, c.price_minor as unit_price, c.floor_minor as unit_floor,
           public.store_profit(o.price_minor, greatest(o.quantity * c.cost_minor,
               coalesce((select (x->>'cost_minor')::bigint from jsonb_array_elements(c.tiers) x where (x->>'quantity')::integer = o.quantity limit 1), 0)), null::bigint, f.vat_added_profit_bps) - f.undelivered_cost_minor as p_full,
           (select public.store_profit(o.price_minor, (x->>'cost_minor')::bigint, (x->>'price_minor')::bigint, f.vat_added_profit_bps)
              from jsonb_array_elements(c.tiers) x
             where (x->>'quantity')::integer = o.quantity and (x->>'cost_minor')::bigint < o.quantity * c.cost_minor limit 1) - f.undelivered_cost_minor as p_tier,
           (select (x->>'price_minor')::bigint from jsonb_array_elements(c.tiers) x where (x->>'quantity')::integer = o.quantity limit 1) as tier_floor,
           public.store_profit(c.price_minor, c.cost_minor, c.floor_minor, f.vat_added_profit_bps) - f.undelivered_cost_minor as p_single,
           f.taager_discounts_proven as proven, f.margin_floor_minor as keep, f.share, c.is_bundle as unit_is_set
    from public.store_offers o cross join f left join c on c.listing_id = o.listing_id
    where o.store_code = p_store and o.kind = 'quantity' and o.quantity in (2, 3)
  ),
  q1 as (select q0.*, case when q0.proven then coalesce(q0.p_tier, q0.p_full) else q0.p_full end as p_use from q0),
  q as (
    select q1.id, q1.kind, q1.status, q1.listing_id, q1.quantity, q1.price_minor, q1.slug, q1.shown_title as title, q1.items,
           q1.p_use as profit, null::bigint as split, q1.quantity * q1.unit_price as separate,
           coalesce(t.problem,
             case when q1.found is null or not q1.visible then 'product_not_shown'
                  when q1.not_featured then 'not_featured'
                  when q1.unit_cost is null then 'no_supplier_cost'
                  when coalesce(q1.unit_is_set, false) then 'product_is_a_set'
                  when q1.price_minor >= q1.quantity * q1.unit_price then 'not_cheaper_than_singles'
                  when q1.price_minor > floor(q1.quantity * q1.unit_price * 0.95) then 'saving_too_small'
                  when exists (select 1 from public.store_offers sm
                                where sm.store_code = p_store and sm.kind = 'quantity' and sm.status = 'approved' and sm.listing_id = q1.listing_id
                                  and sm.quantity < q1.quantity and sm.price_minor < sm.quantity * q1.unit_price
                                  and q1.price_minor * sm.quantity > sm.price_minor * q1.quantity) then 'dearer_per_piece_than_smaller_deal'
                  when exists (select 1 from public.store_offers sm
                                where sm.store_code = p_store and sm.kind = 'quantity' and sm.status = 'approved' and sm.listing_id = q1.listing_id
                                  and sm.quantity < q1.quantity and sm.price_minor < sm.quantity * q1.unit_price
                                  and q1.price_minor > floor(((q1.quantity / sm.quantity) * sm.price_minor
                                                              + (q1.quantity % sm.quantity) * q1.unit_price) * 0.97)) then 'saving_too_small_beside_smaller_deal'
                  when exists (select 1 from pk where pk.head_listing_id = q1.listing_id
                                  and pk.price_minor < pk.quantity * q1.unit_price
                                  and ((pk.quantity <= q1.quantity and q1.price_minor * pk.quantity > pk.price_minor * q1.quantity)
                                       or (pk.quantity > q1.quantity and pk.price_minor <= q1.price_minor))) then 'dearer_per_piece_than_pack'
                  when q1.price_minor < coalesce(q1.tier_floor, q1.quantity * q1.unit_floor) then 'under_supplier_minimum'
                  when q1.p_use <= 0 then 'loss'
                  when q1.p_use < q1.keep then 'earns_under_the_floor'
                  when q1.p_use * 10000 < q1.share::bigint * q1.price_minor then 'margin_too_thin'
                  when q1.p_use < q1.p_single then 'earns_less_than_one_single'
             end) as problem, null::text as detail,
           q1.p_full, coalesce(q1.p_tier, q1.p_full) as p_taager, q1.starts_at, q1.ends_at, q1.meta
    from q1 join timing t on t.id = q1.id
  ),
  -- ---- sets (2-4 pieces)
  parts as (
    select o.id, (i.value->>'listing_id')::uuid as part_id, greatest((i.value->>'quantity')::integer, 1) as n
    from public.store_offers o, jsonb_array_elements(o.items) i
    where o.store_code = p_store and o.kind = 'bundle'
  ),
  agg as (
    select p.id, count(*) as pieces, count(c.listing_id) as found,
           bool_and(coalesce(c.visible, false)) as all_visible, bool_or(coalesce(c.is_bundle, false)) as has_supplier_bundle,
           bool_or(c.cost_minor is null) as cost_missing, bool_or(coalesce(c.not_featured, false)) as has_not_featured,
           sum(p.n * c.cost_minor)::bigint as cost, sum(p.n * c.price_minor)::bigint as separate, sum(p.n * c.floor_minor)::bigint as floor_sum,
           count(distinct p.part_id) as distinct_parts,
           -- If Taager applies its add-on price: every piece with one counts at it, except one piece that stays the "first" product.
           (sum(p.n * greatest(c.cost_minor - coalesce((c.addon->>'cost_minor')::bigint, c.cost_minor), 0))
             - case when bool_and(coalesce((c.addon->>'cost_minor')::bigint, c.cost_minor) < c.cost_minor)
                    then min(p.n * greatest(c.cost_minor - coalesce((c.addon->>'cost_minor')::bigint, c.cost_minor), 0)) else 0 end)::bigint as addon_saving
    from parts p left join c on c.listing_id = p.part_id group by p.id
  ),
  b0 as (
    select o.*, a.id as agg_id, a.pieces, a.found, a.all_visible, a.distinct_parts, a.has_supplier_bundle, a.has_not_featured, a.cost_missing, a.separate, a.floor_sum,
           public.store_profit(o.price_minor, a.cost, null::bigint, f.vat_added_profit_bps) - f.undelivered_cost_minor as p_full,
           public.store_profit(o.price_minor, a.cost - coalesce(a.addon_saving, 0), null::bigint, f.vat_added_profit_bps) - f.undelivered_cost_minor as p_taager,
           f.taager_discounts_proven as proven, f.delivery_fee_minor as fee, f.margin_floor_minor as keep, f.share
    from public.store_offers o cross join f left join agg a on a.id = o.id
    where o.store_code = p_store and o.kind = 'bundle'
  ),
  b1 as (select b0.*, case when b0.proven then b0.p_taager else b0.p_full end as p_use from b0),
  b as (
    select b1.id, b1.kind, b1.status, b1.listing_id, b1.quantity, b1.price_minor, b1.slug, b1.title, b1.items,
           b1.p_use as profit, b1.p_use - b1.fee as split, b1.separate,
           coalesce(t.problem,
             case when b1.agg_id is null or b1.found < b1.pieces or not b1.all_visible then 'piece_not_shown'
                  when b1.pieces > 4 then 'too_many_pieces'
                  when b1.distinct_parts < b1.pieces then 'repeated_piece'
                  when b1.has_supplier_bundle then 'piece_is_supplier_bundle'
                  when b1.has_not_featured then 'piece_not_featured'
                  when b1.cost_missing then 'no_supplier_cost'
                  when b1.price_minor >= b1.separate then 'not_cheaper_than_singles'
                  when b1.price_minor < b1.floor_sum then 'under_supplier_minimum'
                  when b1.p_use <= 0 then 'loss'
                  when b1.p_use < b1.keep then 'earns_under_the_floor'
                  when b1.p_use * 10000 < b1.share::bigint * b1.price_minor then 'margin_too_thin'
                  when b1.p_use - b1.fee <= 0 then 'loss_if_two_parcels'
             end) as problem, null::text as detail,
           b1.p_full, b1.p_taager, b1.starts_at, b1.ends_at, b1.meta
    from b1 join timing t on t.id = b1.id
  ),
  -- ---- free delivery: one FIXED amount, every product counts (owner, 26 Dec 2026, final). An order of that amount made only of
  -- the thinnest product must not lose money once we pay the delivery and the cost of refused orders. It may earn less than
  -- the profit level. A product under the share is re-priced or hidden by the price step; the amount itself never moves.
  fd as (
    select o.id, o.kind, o.status, o.listing_id, o.quantity, o.price_minor, o.slug, o.title, o.items,
           (floor(o.price_minor::numeric * least(th.margin_bps, f.share) / 10000) - f.delivery_fee_minor - f.undelivered_cost_minor)::bigint as profit, null::bigint as split, null::bigint as separate,
           coalesce(t.problem,
             case when f.delivery_in_prices then 'delivery_is_in_the_prices'
                  when th.margin_bps is null then 'no_products_shown'
                  when floor(o.price_minor::numeric * least(th.margin_bps, f.share) / 10000) - f.delivery_fee_minor - f.undelivered_cost_minor < 0 then 'loss_on_thinnest_basket' end) as problem,
           th.title as detail, o.starts_at, o.ends_at, o.meta
    from public.store_offers o cross join f join timing t on t.id = o.id left join public.store_thinnest_margin(p_store) th on true
    where o.store_code = p_store and o.kind = 'free_delivery'
  )
  select q.id, q.kind, q.status, q.listing_id, q.quantity, q.price_minor, q.slug, q.title, q.items, q.profit, q.split, q.separate, q.problem, q.detail,
         q.p_full, q.p_taager, q.starts_at, q.ends_at, q.meta from q
  union all
  select b.id, b.kind, b.status, b.listing_id, b.quantity, b.price_minor, b.slug, b.title, b.items, b.profit, b.split, b.separate, b.problem, b.detail,
         b.p_full, b.p_taager, b.starts_at, b.ends_at, b.meta from b
  union all
  select fd.id, fd.kind, fd.status, fd.listing_id, fd.quantity, fd.price_minor, fd.slug, fd.title, fd.items, fd.profit, fd.split, fd.separate, fd.problem, fd.detail,
         fd.profit, fd.profit, fd.starts_at, fd.ends_at, fd.meta from fd
$function$;
revoke all on function public.store_offer_state_compute(text) from public, anon, authenticated;

create function public.store_offer_state(p_store text)
returns table(id uuid, kind text, status text, listing_id uuid, quantity integer, price_minor bigint, slug text, title text, items jsonb, profit_minor bigint, profit_if_split_minor bigint, separate_minor bigint, problem text, detail text, profit_full_minor bigint, profit_taager_minor bigint, starts_at timestamptz, ends_at timestamptz, meta jsonb)
language plpgsql stable security definer set search_path = '' as $function$
begin
  if public.snapshot_building(p_store) then
    return query select w.id, w.kind, w.status, w.listing_id, w.quantity, w.price_minor, w.slug, w.title, w.items, w.profit_minor, w.profit_if_split_minor, w.separate_minor, w.problem, w.detail, w.profit_full_minor, w.profit_taager_minor, w.starts_at, w.ends_at, w.meta from public.snapshot_work_offers w where w.store_code = p_store order by w.n;
  else
    return query select * from public.store_offer_state_compute(p_store);
  end if;
end $function$;
revoke all on function public.store_offer_state(text) from public, anon, authenticated;
grant execute on function public.store_offer_state(text) to service_role;

-- ------------------------------------------------------------------ daily offers: real price cuts only
create or replace function public.store_daily_offer_state(p_store text, p_from date, p_to date)
returns table(id uuid, offer_day date, kind text, status text, listing_id uuid, quantity integer, price_minor bigint, "position" integer, slug text, title text, category text, image text, regular_minor bigint, profit_minor bigint, profit_full_minor bigint, profit_taager_minor bigint, required_minor bigint, was_price_minor bigint, starts_at timestamptz, ends_at timestamptz, problem text, meta jsonb, decided_via text)
language sql stable security definer set search_path = '' as $function$
  with f as (select x.*, public.store_offer_share_bps(p_store) as share from public.store_commerce_facts x where x.store_code = p_store),
  c as (select co.*, coalesce(b.not_featured, false) as not_featured
          from public.store_listing_costs(p_store) co left join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, co.listing_id)),
  st as (select * from public.store_offer_state(p_store) o where o.status = 'approved' and o.problem is null),
  d0 as materialized (
    select o.*, c.listing_id as found, c.visible, c.not_featured, c.slug, c.title, c.category, c.image, c.cost_minor as unit_cost, c.floor_minor as unit_floor,
           c.price_minor as regular, c.price_since,
           public.store_day_start(p_store, o.offer_day) as day_start, public.store_day_start(p_store, o.offer_day + 1) as day_end,
           f.margin_floor_minor as floor_profit, f.share,
           public.store_profit(o.price_minor, c.cost_minor, c.floor_minor, f.vat_added_profit_bps) - f.undelivered_cost_minor as profit
    from public.store_daily_offers o cross join f left join c on c.listing_id = o.listing_id
    where o.store_code = p_store and o.kind = 'markdown' and o.quantity = 1 and o.offer_day between p_from and p_to
  ),
  d as (select d0.*, greatest(d0.floor_profit, ceil(d0.price_minor::numeric * d0.share / 10000)::bigint) as required from d0)
  select d.id, d.offer_day, d.kind, d.status, d.listing_id, d.quantity, d.price_minor, d.position, d.slug, d.title, d.category, d.image,
         d.regular, d.profit, d.profit, d.profit, d.required,
         -- A price is crossed out only when the product was really sold at it for the past 30 days: the price did not move, no
         -- other daily price ran in between, and the store was open (owner, 26 Dec 2026).
         case when d.price_since <= d.day_start - interval '30 days'
               and not exists (select 1 from public.store_daily_offers p where p.store_code = p_store and p.listing_id = d.listing_id and p.id <> d.id
                                  and (p.status = 'approved' or p.meta->>'was_status' = 'approved') and p.offer_day < d.offer_day and p.offer_day >= d.offer_day - 30)
               and exists (select 1 from public.catalog_release_log l where l.store_code = p_store and l.enabled and l.changed_at <= d.day_start - interval '30 days')
              then d.regular end,
         d.day_start, d.day_end,
         case when d.found is null or not d.visible then 'product_not_shown'
              when d.not_featured then 'not_featured'
              when d.unit_cost is null then 'no_supplier_cost'
              when d.price_minor >= d.regular then 'not_cheaper_than_usual'
              -- A cut is real only from a price that held a full day before.
              when d.price_since > d.day_start - interval '1 day' then 'usual_price_too_new'
              when d.price_minor * 100 > d.regular * 90 then 'saving_too_small'
              when d.price_minor < d.unit_floor then 'under_supplier_minimum'
              when d.profit <= 0 then 'loss'
              when d.profit < d.floor_profit then 'earns_under_the_floor'
              when d.profit < d.required then 'margin_under_the_band'
              when exists (select 1 from public.store_daily_offers p where p.store_code = p_store and p.listing_id = d.listing_id and p.status = 'approved'
                                  and p.offer_day < d.offer_day and p.offer_day >= d.offer_day - 7) then 'offered_in_the_last_7_days'
              -- One of our sets holds this product: the set must stay cheaper than its pieces on the offer's day.
              when exists (
                     select 1 from st s, jsonb_array_elements(s.items) i
                      where s.kind = 'bundle' and (i.value->>'listing_id')::uuid = d.listing_id
                        and s.price_minor >= s.separate_minor - greatest((i.value->>'quantity')::integer, 1) * (d.regular - d.price_minor)) then 'would_make_a_set_dearer_than_its_pieces'
         end,
         d.meta, d.decided_via
  from d
$function$;

-- ------------------------------------------------------------------ what a product carries: the day's price, new, in demand
drop function public.store_listing_perks_standing(text);
drop function public.store_listing_perks_compute(text);
drop function public.store_listing_perks(text);
create function public.store_listing_perks_compute(p_store text)
returns table(listing_id uuid, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, is_new boolean, trending boolean)
language sql stable security definer set search_path = '' as $function$
  with c as (select * from public.store_listing_costs(p_store)),
  d as materialized (select * from public.store_daily_live(p_store)),
  v as (select x.sku, x.per_day, percent_rank() over (order by x.per_day) as pr from public.taager_stock_velocity(p_store) x where x.per_day > 0)
  select c.listing_id, d.price_minor, d.ends_at, d.was_price_minor,
         coalesce(c.created_at > now() - interval '30 days', false),
         -- "In demand": top fifth of stock movement at the supplier, at least 3 pieces a day.
         coalesce(v.pr >= 0.8 and v.per_day >= 3, false)
  from c
  left join d on d.listing_id = c.listing_id
  left join v on v.sku = c.sku
  where c.visible and c.cost_minor is not null
$function$;
revoke all on function public.store_listing_perks_compute(text) from public, anon, authenticated;
create function public.store_listing_perks(p_store text)
returns table(listing_id uuid, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, is_new boolean, trending boolean)
language plpgsql stable security definer set search_path = '' as $function$
begin
  if public.snapshot_building(p_store) then
    return query select w.listing_id, w.sale_price_minor, w.sale_ends_at, w.was_price_minor, w.is_new, w.trending
                   from public.snapshot_work_perks w where w.store_code = p_store;
  else
    return query select * from public.store_listing_perks_compute(p_store);
  end if;
end $function$;
revoke all on function public.store_listing_perks(text) from public, anon, authenticated;
grant execute on function public.store_listing_perks(text) to service_role;

-- The ladder as the store shows it: our own steps and Taager's packs of 2 and 3. On a day with a lower single price, a step that
-- no longer saves 5% against singles stays away.
drop function public.store_quantity_offers_compute(text);
drop function public.store_quantity_offers(text);
create function public.store_quantity_offers_compute(p_store text)
returns table(listing_id uuid, quantity integer, price_minor bigint, sku text)
language sql stable security definer set search_path = '' as $function$
  with x as (
    select o.listing_id, o.quantity, o.price_minor, null::text as sku
      from public.store_offer_state(p_store) o where o.kind = 'quantity' and o.status = 'approved' and o.problem is null
    union all
    select p.head_listing_id, p.quantity, p.price_minor, p.sku
      from public.store_listing_families(p_store) p
      join public.brain_listings h on (h.store_code, h.listing_id) = (p_store, p.head_listing_id)
     where p.quantity in (2, 3) and p.price_minor < p.quantity * h.price_minor
  ),
  day as materialized (select l.listing_id, l.price_minor from public.store_daily_live(p_store) l),
  d as materialized (
    select distinct on (x.listing_id, x.quantity) x.* from x
     where not exists (select 1 from day where day.listing_id = x.listing_id and x.price_minor > floor(x.quantity * day.price_minor * 0.95))
     order by x.listing_id, x.quantity, x.price_minor, (x.sku is null))
  select d.listing_id, d.quantity, d.price_minor, d.sku from d
   where not exists (select 1 from d s where s.listing_id = d.listing_id and s.quantity < d.quantity
                       and d.price_minor * s.quantity > s.price_minor * d.quantity)
     and not exists (select 1 from d s where s.listing_id = d.listing_id and s.quantity > d.quantity and s.price_minor <= d.price_minor)
$function$;
revoke all on function public.store_quantity_offers_compute(text) from public, anon, authenticated;
create function public.store_quantity_offers(p_store text)
returns table(listing_id uuid, quantity integer, price_minor bigint, sku text)
language plpgsql stable security definer set search_path = '' as $function$
begin
  if public.snapshot_building(p_store) then
    return query select w.listing_id, w.quantity, w.price_minor, w.sku from public.snapshot_work_quantity w where w.store_code = p_store;
  else
    return query select * from public.store_quantity_offers_compute(p_store);
  end if;
end $function$;
revoke all on function public.store_quantity_offers(text) from public, anon, authenticated;
grant execute on function public.store_quantity_offers(text) to service_role;

-- ------------------------------------------------------------------ what visitors read
create or replace function public.public_store_offers_live(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $function$
  with st as (select * from public.store_offer_state(p_store) o where o.status = 'approved' and o.problem is null)
  select jsonb_build_object('market', p_store, 'release', 'owner_approved',
    'free_delivery', (select jsonb_build_object('threshold_minor', o.price_minor) from st o where o.kind = 'free_delivery' limit 1),
    'bundles', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'slug', o.slug, 'title', o.title, 'price_minor', o.price_minor,
                           'tagline', o.meta->>'tagline', 'theme', o.meta->>'theme',
                           'items', (select jsonb_agg(jsonb_build_object('listing_id', i.value->>'listing_id', 'quantity', greatest((i.value->>'quantity')::integer, 1)))
                                     from jsonb_array_elements(o.items) i)) order by o.slug)
                         from st o where o.kind = 'bundle'), '[]'::jsonb))
  where exists (select 1 from public.stores s where s.code = p_store and s.catalog_release_enabled)
$function$;

create or replace function public.public_store_offers(p_store text) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
declare v jsonb;
begin
  if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return null; end if;
  if public.public_snapshot_ok(p_store) then return (select s.store_offers from public.public_snapshot s where s.store_code = p_store); end if;
  if public.public_snapshot_held(p_store) then
    select s.store_offers into v from public.public_snapshot s where s.store_code = p_store;
    if v is null then return null; end if;
    return (with o as materialized (select o.listing_id from public.public_snapshot_overlay(p_store) o where o.same_price)
      select v || jsonb_build_object(
        -- A set shows only while every piece in it is still released at its snapshot price.
        'bundles', coalesce((select jsonb_agg(b order by n) from jsonb_array_elements(coalesce(v->'bundles', '[]'::jsonb)) with ordinality as e(b, n)
                    where not exists (select 1 from jsonb_array_elements(coalesce(b->'items', '[]'::jsonb)) i
                                       where (i->>'listing_id')::uuid not in (select o.listing_id from o))), '[]'::jsonb)));
  end if;
  return public.public_store_offers_live(p_store);
end $function$;

create or replace function public.public_daily_offers_live(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $function$
  with live as (select * from public.store_daily_live(p_store))
  select jsonb_build_object('market', p_store, 'release', 'owner_approved', 'day', public.store_day(p_store),
           'weekday', extract(dow from public.store_day(p_store))::integer,
           'starts_at', (select min(l.starts_at) from live l), 'ends_at', (select min(l.ends_at) from live l),
           'offers', (select jsonb_agg(jsonb_build_object('id', l.id, 'listing_id', l.listing_id, 'slug', l.slug, 'title', l.title, 'image', l.image,
                               'category', l.category, 'price_minor', l.price_minor, 'was_price_minor', l.was_price_minor) order by l.position, l.slug) from live l))
   where exists (select 1 from public.stores s where s.code = p_store and s.catalog_release_enabled) and exists (select 1 from live)
$function$;

drop function if exists public.public_catalog_live_page(text, integer, integer);
drop function public.public_catalog(text, integer, integer);
drop function public.public_catalog_live(text);
create function public.public_catalog_live(p_store text)
returns table(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text, rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, is_new boolean, trending boolean, not_featured boolean)
language sql stable security definer set search_path = '' as $function$
 with rel as materialized (select * from public.current_catalog_release(p_store)),
 vel as materialized (select * from public.taager_stock_velocity(p_store)),
 shown as (
  select c.listing_id,c.slug,c.title,c.price_minor,c.currency,b.category,b.media->0->>'id' as image,
   -- The brain's order: its score, lifted by stock movement at the supplier (pieces a day, capped).
   (row_number() over (order by (coalesce(a.content->'pictures'->>'main_ok','true')='false'),(a.score is null),a.score*(1+least(coalesce(v.per_day,0),20)/20*0.3) desc,c.slug))::integer as rank,
   case when public.bundle_kinds(b.extras->'bundle')>=2 then 'bundle' end as kind, coalesce(b.not_featured,false) as not_featured
  from rel c
  left join public.brain_listings b on (b.store_code,b.listing_id)=(p_store,c.listing_id)
  left join public.brain_product_analysis a on (a.run_id,a.product_id,a.variation_id)=(b.run_id,b.taager_product_id,b.taager_variant_id) and a.store_code=p_store
  left join vel v on v.sku=b.sku
 ), offered as materialized (
  select distinct o.listing_id from public.store_quantity_offers(p_store) o
 ), k as materialized (select * from public.store_listing_perks(p_store)),
 col as materialized (select r.listing_id from public.store_colour_rows(p_store) r where r.head_listing_id <> r.listing_id)
 select s.listing_id,s.slug,s.title,s.price_minor,s.currency,
  case when s.category is null then '{}'::text[] else array[s.category] end,'owner_approved',s.image,
  s.rank,s.kind,exists(select 1 from offered f where f.listing_id=s.listing_id),
  k.sale_price_minor,k.sale_ends_at,k.was_price_minor,coalesce(k.is_new,false),coalesce(k.trending,false),s.not_featured
 from shown s left join k on k.listing_id=s.listing_id
 where s.listing_id not in (select col.listing_id from col)
$function$;
revoke all on function public.public_catalog_live(text) from public, anon, authenticated;
grant execute on function public.public_catalog_live(text) to service_role;

create function public.public_catalog(p_store text, p_limit integer default 50, p_offset integer default 0)
returns table(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text, rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, is_new boolean, trending boolean, not_featured boolean)
language plpgsql stable security definer set search_path = '' as $function$
declare v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100); v_offset integer := least(greatest(coalesce(p_offset, 0), 0), 10000);
begin
  if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return; end if;
  if public.public_snapshot_ok(p_store) then
    return query
    select x.listing_id, x.slug, x.title, x.price_minor, x.currency, x.approved_category_slugs, x.category_release, x.image, x.rank, x.kind,
           x.offer, x.sale_price_minor, x.sale_ends_at, x.was_price_minor, x.is_new, x.trending, coalesce(x.not_featured, false)
    from public.public_snapshot s,
         jsonb_to_recordset(s.catalog) as x(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text,
              rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, is_new boolean, trending boolean, not_featured boolean)
    where s.store_code = p_store order by x.slug, x.listing_id limit v_limit offset v_offset;
  elsif public.public_snapshot_held(p_store) then
    return query
    with o as materialized (select * from public.public_snapshot_overlay(p_store))
    select x.listing_id, x.slug, x.title, o.price_minor, x.currency, x.approved_category_slugs, x.category_release, x.image, x.rank, x.kind,
           x.offer and o.same_price,
           case when o.same_price then x.sale_price_minor end, case when o.same_price then x.sale_ends_at end, case when o.same_price then x.was_price_minor end,
           x.is_new, x.trending, coalesce(x.not_featured, false)
    from public.public_snapshot s,
         jsonb_to_recordset(s.catalog) as x(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text,
              rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, is_new boolean, trending boolean, not_featured boolean)
    join o on o.listing_id = x.listing_id
    where s.store_code = p_store order by x.slug, x.listing_id limit v_limit offset v_offset;
  else
    return query select * from public.public_catalog_live(p_store) c order by c.slug, c.listing_id limit v_limit offset v_offset;
  end if;
end $function$;
revoke all on function public.public_catalog(text, integer, integer) from public;
grant execute on function public.public_catalog(text, integer, integer) to anon, authenticated, service_role;

-- A product page: the price, today's lower price if there is one, the ladder. No free-delivery flag, no stock signal, no timer.
select pg_temp.swap('public.public_product_page(text, text)', $o$, 'daily', null, 'free_delivery', false, 'delivery_included', false)$o$, $n$)$n$);
select pg_temp.swap(fn, $o$   'free_delivery',coalesce(k.free_delivery,false),'delivery_included',coalesce(k.delivery_included,false),
   'stock_signal',case when t.detail->'variant'->>'availability'='available_with_low_qty' then 'low' end,
$o$, '') from (values ('public.public_product_page_live_one(text, text)'), ('public.public_product_pages_live(text)')) x(fn);
select pg_temp.swap(fn, $o$,'price_minor',o.price_minor,'free_delivery',o.free_delivery)$o$, $n$,'price_minor',o.price_minor)$n$)
  from (values ('public.public_product_page_live_one(text, text)'), ('public.public_product_pages_live(text)')) x(fn);
select pg_temp.swap('public.public_product_page_live_one(text, text)', $o$,
   -- Today's offer on this product, if any (the price itself is already in 'sale' or 'quantity_offers').
   'daily',(select jsonb_build_object('kind',case when d.kind='quantity' then 'quantity' else 'price' end,'quantity',d.quantity,'ends_at',d.ends_at) from public.store_daily_live(p_store) d where d.listing_id=c.listing_id))$o$, $n$)$n$);
select pg_temp.swap('public.public_product_pages_live(text)', $o$,
   -- Today's offer on this product, if any (the price itself is already in 'sale' or 'quantity_offers').
   'daily',(select jsonb_build_object('kind',case when x.kind='quantity' then 'quantity' else 'price' end,'quantity',x.quantity,'ends_at',x.ends_at) from d x where x.listing_id=c.listing_id limit 1)) end$o$, $n$) end$n$);
select pg_temp.swap('public.public_product_pages_live(text)', $o$ d as materialized (select * from public.store_daily_live(p_store)),
$o$, '');
-- One delivery fee per store: the customer's pages take it from the code, not from the supplier's list of zones.
select pg_temp.swap('public.public_market_facts(text)', $o$
    'delivery_fee', (select jsonb_build_object('flat_minor', f.value->'flat_minor',
        'zones', (select jsonb_agg(jsonb_build_object('places', z->'places', 'fee_minor', z->'fee_minor')) from jsonb_array_elements(case when jsonb_typeof(f.value->'zones') = 'array' then f.value->'zones' else '[]'::jsonb end) z))
      from public.taager_market_facts f where f.market = p_store and f.fact_key = 'delivery_fee' and f.is_current and f.decision in ('agrees','confirmed')),$o$, '');

create or replace function public.order_catalog(p_store text, p_listing_ids uuid[]) returns jsonb
language sql stable security definer set search_path = '' as $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'listing_id', c.listing_id, 'slug', c.slug, 'sku', b.sku, 'list_price_minor', c.price_minor::bigint,
    'sale_price_minor', case when k.sale_price_minor is not null and k.sale_price_minor < c.price_minor::bigint and k.sale_ends_at > now() then k.sale_price_minor end,
    'quantity_offers', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('quantity', o.quantity, 'price_minor', o.price_minor, 'sku', o.sku)) order by o.quantity)
        from public.store_quantity_offers(p_store) o where o.listing_id = c.listing_id), '[]'::jsonb))), '[]'::jsonb)
  from public.current_catalog_release(p_store) c
  join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, c.listing_id)
  left join public.store_listing_perks(p_store) k on k.listing_id = c.listing_id
  where c.listing_id = any(p_listing_ids)
$function$;
update public.store_orders set free_delivery = null where free_delivery = 'included';
update public.store_test_orders set free_delivery = null where free_delivery = 'included';
alter table public.store_orders drop constraint store_orders_free_delivery_check, add constraint store_orders_free_delivery_check check (free_delivery = 'threshold');
alter table public.store_test_orders drop constraint store_test_orders_free_delivery_check, add constraint store_test_orders_free_delivery_check check (free_delivery = 'threshold');

-- ------------------------------------------------------------------ the nightly step
create or replace function public.brain_offer_inputs_core(p_store text) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
begin
  return jsonb_build_object(
    'facts', (select to_jsonb(f) - 'store_code' from public.store_commerce_facts f where f.store_code = p_store),
    'thinnest', (select jsonb_build_object('margin_bps', t.margin_bps, 'title', t.title) from public.store_thinnest_margin(p_store) t),
    'listings', coalesce((with pk as materialized (select * from public.store_listing_families(p_store))
      select jsonb_agg(jsonb_build_object('listing_id', c.listing_id, 'slug', c.slug, 'title', c.title, 'category', c.category,
        'price_minor', c.price_minor, 'cost_minor', c.cost_minor, 'floor_minor', c.floor_minor, 'image', c.image, 'is_bundle', c.is_bundle,
        'rank', c.rank, 'tiers', c.tiers, 'addon_cost_minor', (c.addon->>'cost_minor')::bigint, 'positioning', c.positioning,
        'packs', coalesce((select jsonb_agg(jsonb_build_object('quantity', p.quantity, 'price_minor', p.price_minor) order by p.quantity)
                             from pk p where p.head_listing_id = c.listing_id and p.price_minor < p.quantity * c.price_minor), '[]'::jsonb)) order by c.rank)
      from (select x.*, row_number() over (order by (x.score is null), x.score desc, x.slug) as rank
            from public.store_listing_costs(p_store) x
            join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, x.listing_id)
            where x.visible and x.cost_minor is not null and not b.not_featured) c), '[]'::jsonb));
end $function$;
-- The dashboard reads and saves through the same two functions as the nightly step.
create or replace function public.brain_offer_inputs(p_store text) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return public.brain_offer_inputs_core(p_store);
end $function$;

create or replace function public.brain_offers_save_core(p_store text, p_proposals jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v_keep uuid[]; p jsonb; v_kind text; v_price bigint; v_changed integer := 0; v_rows integer; v_meta jsonb;
begin
  if jsonb_typeof(p_proposals) <> 'array' or jsonb_array_length(p_proposals) > 400 then raise exception 'invalid_proposals' using errcode = '22023'; end if;
  v_keep := coalesce((select array_agg(s.id) from public.store_offer_state(p_store) s where s.status = 'approved' and (s.problem is null or s.problem = 'not_started')
                     and not (s.kind = 'quantity' and s.separate_minor > 0 and s.price_minor * 4 < s.separate_minor * 3)), '{}');
  -- A live deal for more pieces is not kept when this batch brings a new or changed deal for fewer pieces of the same product.
  v_keep := array(select k from unnest(v_keep) k where not exists (
    select 1 from public.store_offers o, jsonb_array_elements(p_proposals) x
     where o.id = k and o.kind = 'quantity' and x->>'kind' = 'quantity' and x->>'listing_id' = o.listing_id::text
       and coalesce(x->>'quantity', '') ~ '^[0-9]{1,2}$' and (x->>'quantity')::integer < o.quantity
       and not exists (select 1 from public.store_offers a where a.store_code = p_store and a.kind = 'quantity' and a.status = 'approved'
                         and a.listing_id = o.listing_id and a.quantity = (x->>'quantity')::integer and a.price_minor::text = x->>'price_minor')));
  for p in select * from jsonb_array_elements(p_proposals) loop
    v_kind := p->>'kind';
    if jsonb_typeof(p->'price_minor') is distinct from 'number' then raise exception 'invalid_price' using errcode = '22023'; end if;
    v_price := (p->>'price_minor')::numeric::bigint;
    v_meta := case when jsonb_typeof(p->'meta') = 'object' then p->'meta' else '{}'::jsonb end;
    if v_kind = 'quantity' then
      if coalesce(p->>'quantity', '') not in ('2', '3') then raise exception 'invalid_quantity' using errcode = '22023'; end if;
      insert into public.store_offers(store_code, kind, listing_id, quantity, price_minor)
        values (p_store, 'quantity', (p->>'listing_id')::uuid, (p->>'quantity')::integer, v_price)
      -- A step the rules once refused comes back when it is proposed again. One the owner refused at this price stays refused.
      on conflict (store_code, listing_id, quantity) where kind = 'quantity' do update
        set price_minor = excluded.price_minor, status = 'proposed', proposed_at = now(), decided_by = null, decided_at = null, decided_via = null
        where not (public.store_offers.id = any(v_keep)) and (public.store_offers.price_minor <> excluded.price_minor
          or (public.store_offers.status = 'rejected' and public.store_offers.decided_by is null and public.store_offers.decided_via in ('rules', 'autopilot')));
    elsif v_kind = 'bundle' then
      insert into public.store_offers(store_code, kind, slug, title, items, price_minor, meta)
        values (p_store, 'bundle', p->>'slug', left(btrim(p->>'title'), 300),
                (select jsonb_agg(jsonb_build_object('listing_id', (i.value->>'listing_id')::uuid, 'quantity', (i.value->>'quantity')::integer)) from jsonb_array_elements(p->'items') i), v_price,
                jsonb_strip_nulls(jsonb_build_object('theme', left(v_meta->>'theme', 40), 'tagline', left(v_meta->>'tagline', 200))))
      on conflict (store_code, slug) where kind = 'bundle' do update
        set price_minor = excluded.price_minor, title = excluded.title, items = excluded.items, meta = excluded.meta, status = 'proposed', proposed_at = now(), decided_by = null, decided_at = null, decided_via = null
        where not (public.store_offers.id = any(v_keep)) and (public.store_offers.price_minor <> excluded.price_minor or public.store_offers.items <> excluded.items);
    elsif v_kind = 'free_delivery' then
      -- The store's one amount. A live one moves in place, up or down, so the strip never loses it between two steps.
      insert into public.store_offers(store_code, kind, price_minor) values (p_store, 'free_delivery', v_price)
      on conflict (store_code) where kind = 'free_delivery' do update
        set price_minor = excluded.price_minor, starts_at = null, ends_at = null, meta = '{}'::jsonb, proposed_at = now(),
            status = case when public.store_offers.status = 'approved' then 'approved' else 'proposed' end,
            decided_by = null, decided_at = case when public.store_offers.status = 'approved' then now() end, decided_via = case when public.store_offers.status = 'approved' then 'rules' end
        where public.store_offers.price_minor <> excluded.price_minor
           or (public.store_offers.status = 'rejected' and public.store_offers.decided_by is null and public.store_offers.decided_via in ('rules', 'autopilot'));
    else
      raise exception 'invalid_kind' using errcode = '22023';
    end if;
    get diagnostics v_rows = row_count;
    v_changed := v_changed + v_rows;
  end loop;
  return jsonb_build_object('saved', v_changed);
end $function$;
create or replace function public.brain_offers_save(p_store text, p_proposals jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $function$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return public.brain_offers_save_core(p_store, p_proposals);
end $function$;

-- The rules' waiting list lost its "eligible products"; delivery inside the prices refuses the amount, and it comes back with the switch.
select pg_temp.swap('public.brain_offers_apply_rules(text)', $o$, 'no_products_shown', 'no_eligible_products']$o$, $n$, 'no_products_shown']$n$);

create or replace function public.brain_ladder_night(p_store text, p_on boolean, p_ids uuid[]) returns integer
language plpgsql security definer set search_path = '' as $function$
declare v integer := 0;
begin
  update public.store_commerce_facts set delivery_in_prices = p_on where store_code = p_store and delivery_in_prices is distinct from p_on;
  if p_ids is null or cardinality(p_ids) = 0 then return 0; end if;
  update public.store_offers set status = 'rejected', decided_by = null, decided_at = now(), decided_via = 'rules'
   where store_code = p_store and id = any(p_ids) and kind = 'quantity' and status = 'approved';
  get diagnostics v = row_count;
  if v > 0 then
    insert into public.brain_autopilot_log(store_code, kind, ref, title, detail)
    values (p_store, 'left_for_owner', 'ladder', '', jsonb_build_object('what', 'old_quantity_deals_taken_off', 'count', v));
  end if;
  return v;
end $function$;

-- What the brain needs for a day's price cuts: featured products, what they earn, and how long their price has held.
select pg_temp.swap('public.brain_daily_offer_inputs_day(text, date)', o, n) from (values
  ($o$'taager_discounts_proven', f.taager_discounts_proven,
                'margin_floor_minor', f.margin_floor_minor, 'margin_min_bps', f.margin_min_bps, 'undelivered_cost_minor', f.undelivered_cost_minor, 'time_zone', f.time_zone, 'delivery_fee_minor', f.delivery_fee_minor)$o$,
   $n$'margin_floor_minor', f.margin_floor_minor, 'undelivered_cost_minor', f.undelivered_cost_minor, 'time_zone', f.time_zone)$n$),
  ($o$'is_bundle', c.is_bundle, 'score', c.score, 'tiers', c.tiers,
        'supplier_sale', c.sale, 'created_at'$o$, $n$'score', c.score, 'created_at'$n$),
  ($o$        'standing_sale_minor', (select s.price_minor from st s where s.kind = 'sale' and s.listing_id = c.listing_id),
        'standing_quantity', coalesce((select jsonb_agg(jsonb_build_object('quantity', s.quantity, 'price_minor', s.price_minor)) from st s where s.kind = 'quantity' and s.listing_id = c.listing_id), '[]'::jsonb),
        'delivery_included', exists (select 1 from st s where s.kind = 'delivery_included' and s.listing_id = c.listing_id),
$o$, ''),
  ($o$and p.listing_id = c.listing_id and p.status = 'approved')$o$, $n$and p.listing_id = c.listing_id and (p.status = 'approved' or p.meta->>'was_status' = 'approved'))$n$)) x(o, n);
create or replace function public.brain_daily_offer_inputs(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $function$
  select public.brain_daily_offer_inputs_day(p_store, public.store_day(p_store) + 1)
$function$;

-- ------------------------------------------------------------------ owner's prices, re-prices, checks, the audit
select pg_temp.swap('public.brain_owner_prices(text, jsonb)', o, n) from (values
  ($o$v_new bigint; v_inc boolean; v_min$o$, $n$v_new bigint; v_min$n$),
  ($o$v_new := (x->>'price_minor')::bigint; v_inc := coalesce((x->>'delivery_included')::boolean, false);$o$, $n$v_new := (x->>'price_minor')::bigint;$n$),
  ($o$ - f.undelivered_cost_minor - (case when v_inc then f.delivery_fee_minor else 0 end) < f$o$, $n$ - f.undelivered_cost_minor < f$n$),
  ($o$'price_minor', v_new, 'delivery_included', v_inc, 'customer_total_minor', v_new + case when v_inc then 0 else f.delivery_fee_minor end, 'owner_price', true)$o$,
   $n$'price_minor', v_new, 'customer_total_minor', v_new + f.delivery_fee_minor, 'owner_price', true)$n$)) x(o, n);
create or replace function public.brain_reprice_save(p_store text, p_rows jsonb) returns integer
language plpgsql security definer set search_path = '' as $function$
declare r jsonb; n integer := 0; v_old bigint;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'invalid_rows' using errcode = '22023'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    select b.price_minor into v_old from public.brain_listings b where b.store_code = p_store and b.listing_id = (r->>'listing_id')::uuid;
    if v_old is null then continue; end if;
    update public.brain_reprice_proposals set status = 'superseded'
     where store_code = p_store and listing_id = (r->>'listing_id')::uuid and status = 'proposed';
    if r->>'action' in ('change', 'pause') and (r->>'new_price_minor' is null or (r->>'new_price_minor')::bigint <> v_old) then
      insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing)
      values (p_store, (r->>'listing_id')::uuid, r->>'action', v_old, (r->>'new_price_minor')::bigint, left(r->>'reason', 500), coalesce(r->'pricing', '{}'::jsonb));
      n := n + 1;
    end if;
  end loop;
  return n;
end $function$;
select pg_temp.swap('public.brain_publish_prepared(text, jsonb, text)', $o$'taager_position', 'within', 'delivery_included', false,$o$, $n$'taager_position', 'within',$n$);
select pg_temp.swap('public.brain_publish_approved_core(text, uuid)', o, n) from (values
  ($o$    -- Quantity offers come from the brain's decision and must stay above the FULL unit cost for every piece.
$o$, ''),
  ($o$      'quantity_offers', coalesce((select jsonb_agg(jsonb_build_object('quantity', (q->>'quantity')::int, 'price_minor', (q->>'price_minor')::bigint) order by (q->>'quantity')::int)
          from jsonb_array_elements(case when jsonb_typeof(a.decision->'quantity_offers') = 'array' then a.decision->'quantity_offers' else '[]'::jsonb end) q
          where jsonb_typeof(q->'quantity') = 'number' and jsonb_typeof(q->'price_minor') = 'number'
            and (q->>'quantity')::int between 2 and 5
            and (q->>'price_minor')::bigint > (q->>'quantity')::int * v_cost
            and (q->>'price_minor')::bigint < (q->>'quantity')::int * v_price), '[]'::jsonb),
$o$, '')) x(o, n);

select pg_temp.swap('public.store_check_core(text)', o, n) from (values
  ($o$ - f.undelivered_cost_minor
                - case when coalesce((c.pricing->>'delivery_included')::boolean, false) then f.delivery_fee_minor else 0 end end as profit_minor$o$, $n$ - f.undelivered_cost_minor end as profit_minor$n$),
  -- A pack of four pieces or more is its own product beside the single one.
  ($o$where a.listing_id = p.listing_id) then 'duplicate_on_store'$o$, $n$where a.listing_id = p.listing_id and greatest(a.units, o.units) < 4 * least(a.units, o.units)) then 'duplicate_on_store'$n$)) x(o, n);
-- "No quantity deal": the ladder is on every featured product now, so its absence is worth a line wherever 7% off a pair is possible.
select pg_temp.swap('public.store_check_core(text)', $o$      case when jsonb_typeof(p.tiers) = 'array' and jsonb_array_length(p.tiers) > 0
             and not coalesce(p.is_bundle, false)
             and coalesce((select (x->>'price_minor')::bigint from jsonb_array_elements(p.tiers) x where (x->>'quantity')::integer = 2 limit 1),
                          case when p.category in ('beauty', 'home', 'organize', 'cleaning', 'grooming') and p.price_minor <= 60 * p.minor_per_usd
                               then 2 * coalesce(p.floor_minor, 0) end) <= floor(2 * p.price_minor * 0.93)$o$, $n$      case when jsonb_typeof(p.tiers) = 'array' and jsonb_array_length(p.tiers) > 0
             and not coalesce(p.is_bundle, false) and not coalesce(p.not_featured, false)
             and coalesce((select (x->>'price_minor')::bigint from jsonb_array_elements(p.tiers) x where (x->>'quantity')::integer = 2 limit 1), 2 * p.floor_minor) <= floor(2 * p.price_minor * 0.93)$n$);

select pg_temp.swap('public.price_audit_input_core(text)', o, n) from (values
  ($o$  st as materialized (select * from public.store_offer_state(p_store) where status = 'approved'),
  di as (select listing_id from st where kind = 'delivery_included' and problem is null)$o$, $n$  st as materialized (select * from public.store_offer_state(p_store) where status = 'approved')$n$),
  ($o$        'delivery_included', c.listing_id in (select di.listing_id from di),
        'priced_with_delivery', coalesce((coalesce(b.pricing, a.decision)->>'delivery_included')::boolean, false),
$o$, ''),
  ($o$'profit_full_minor', st.profit_full_minor, 'was_price_minor', st.was_price_minor, 'ends_at', st.ends_at,$o$, $n$'profit_full_minor', st.profit_full_minor,$n$),
  ($o$from st where st.kind <> 'free_delivery' and coalesce(st.problem, '') not in$o$, $n$from st where coalesce(st.problem, '') not in$n$)) x(o, n);
select pg_temp.swap('public.brain_offers_list(text)', $o$'meta', o.meta, 'was_price_minor', o.was_price_minor,$o$, $n$'meta', o.meta,$n$);

select pg_temp.swap('public.store_amount_check(text)', o, n) from (values
  ($o$!~ '^[2-5]$' or$o$, $n$!~ '^[23]$' or$n$),
  ($o$
      or (jsonb_typeof(o->'regular_minor') not in ('null') and o ? 'regular_minor' and coalesce(o->>'regular_minor','') !~ '^[1-9][0-9]{0,15}$')$o$, '')) x(o, n);

-- The owner's free-delivery panel: the amount, and what on sale earns too little of its price to carry it.
create or replace function public.brain_free_delivery_report(p_store text) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (
    with f as (select * from public.store_commerce_facts where store_code = p_store),
    c as (select x.*, public.store_profit(x.price_minor, x.cost_minor, x.floor_minor, f.vat_added_profit_bps) as profit
          from public.store_listing_costs(p_store) x cross join f where x.visible and x.cost_minor is not null and x.price_minor > 0)
    select jsonb_build_object(
      'threshold_minor', (select o.price_minor from public.store_offer_state(p_store) o where o.kind = 'free_delivery' and o.status = 'approved' and o.problem is null limit 1),
      'delivery_fee_minor', f.delivery_fee_minor, 'products', (select count(*) from c),
      'under_share', coalesce((select jsonb_agg(jsonb_build_object('listing_id', c.listing_id, 'title', c.title, 'margin_bps', floor(c.profit * 10000.0 / c.price_minor)) order by c.profit::numeric / c.price_minor)
                            from c where c.profit * 10000 < 1250::bigint * c.price_minor), '[]'::jsonb))
    from f);
end $function$;

-- ------------------------------------------------------------------ the two profit levels (offer-rules.ts PROFIT_LEVEL_USD)
-- Normal: US$5 in Saudi Arabia, US$3 elsewhere (margin_floor_minor, as before). Flexible: US$3 and US$2, only for the products
-- the nightly price step chose (pricing/profit-level.ts): at most 20% of a store's shown products, with the reason saved in
-- brain_listings.pricing.profit_level. Every price keeps 12.5% of itself, whatever its level and whether featured or not.
alter table public.store_commerce_facts add column margin_floor_flexible_minor bigint;
update public.store_commerce_facts f
   set margin_floor_flexible_minor = round((case when f.store_code = 'sa' then 3 else 2 end) * f.per_usd * power(10::numeric, s.minor_digits))::bigint, margin_min_bps = 1250
  from public.stores s where s.code = f.store_code;
-- A store without its own flexible figure, or with one above its normal floor, uses the normal floor: least() skips a null.
alter table public.store_commerce_facts add constraint store_commerce_facts_flexible_floor_check check (margin_floor_flexible_minor > 0);
alter table public.store_commerce_facts alter column margin_min_bps set default 1250;
comment on column public.store_commerce_facts.margin_floor_flexible_minor is 'Least profit per delivered order of a product at the flexible level (offer-rules.ts PROFIT_LEVEL_USD.flexible).';

-- The floor of one product: its level decides.
select pg_temp.swap('public.brain_listing_state_base(text)', $o$- f.undelivered_cost_minor < f.margin_floor_minor$o$,
  $n$- f.undelivered_cost_minor < case when b.pricing->'profit_level'->>'level' = 'flexible' then least(f.margin_floor_flexible_minor, f.margin_floor_minor) else f.margin_floor_minor end$n$);
select pg_temp.swap('public.brain_reprice_apply_rules(text)', $o$- f.undelivered_cost_minor < f.margin_floor_minor then$o$,
  $n$- f.undelivered_cost_minor < (case when p.pricing->'profit_level'->>'level' = 'flexible' then least(f.margin_floor_flexible_minor, f.margin_floor_minor) else f.margin_floor_minor end) then$n$);
select pg_temp.swap('public.store_check_core(text)', o, n) from (values
  ($o$case when c.not_featured then 500 else f.margin_min_bps end as margin_min_bps$o$, $n$f.margin_min_bps as margin_min_bps$n$),
  ($o$f.margin_floor_minor, (f.per_usd$o$, $n$case when c.pricing->'profit_level'->>'level' = 'flexible' then least(f.margin_floor_flexible_minor, f.margin_floor_minor) else f.margin_floor_minor end as margin_floor_minor, (f.per_usd$n$)) x(o, n);
select pg_temp.swap('public.brain_publish_prepared(text, jsonb, text)', $o$when v_net * 10000 < 500 * v_price$o$, $n$when v_net * 10000 < 1250 * v_price$n$);

-- The night's choice of flexible products, whole: a product not in it loses its mark. Refused over 20% of the shown products.
create function public.brain_profit_levels_save(p_store text, p_rows jsonb) returns integer
language plpgsql security definer set search_path = '' as $function$
declare v_shown integer; n integer;
begin
  if jsonb_typeof(p_rows) <> 'array' then raise exception 'invalid_rows' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_rows) r where coalesce(r->>'reason', '') not in ('closer_to_market', 'listed_only_at_flexible')
               or coalesce(r->>'listing_id', '') !~ '^[0-9a-f-]{36}$') then
    raise exception 'invalid_reason' using errcode = '22023';
  end if;
  select count(*) into v_shown from public.brain_listings b where b.store_code = p_store and b.paused is null;
  if jsonb_array_length(p_rows) * 5 > v_shown then raise exception 'flexible_over_20_percent' using errcode = '22023'; end if;
  update public.brain_listings b set pricing = b.pricing - 'profit_level'
   where b.store_code = p_store and b.pricing ? 'profit_level'
     and not exists (select 1 from jsonb_array_elements(p_rows) r where (r->>'listing_id')::uuid = b.listing_id);
  update public.brain_listings b
     set pricing = jsonb_set(coalesce(b.pricing, '{}'::jsonb), '{profit_level}', jsonb_build_object('level', 'flexible', 'reason', r->>'reason',
           'since', coalesce(b.pricing->'profit_level'->>'since', to_char(now() at time zone 'utc', 'YYYY-MM-DD'))))
    from jsonb_array_elements(p_rows) r
   where b.store_code = p_store and b.listing_id = (r->>'listing_id')::uuid and coalesce(b.pricing->>'owner_price', '') <> 'true'
     and (b.pricing->'profit_level'->>'reason') is distinct from (r->>'reason');
  get diagnostics n = row_count;
  return n;
end $function$;
revoke all on function public.brain_profit_levels_save(text, jsonb) from public, anon, authenticated;
grant execute on function public.brain_profit_levels_save(text, jsonb) to service_role;

-- ------------------------------------------------------------------ the amount of each store
-- FIXED by the owner (26 Dec 2026, final; offer-rules.ts FREE_DELIVERY_FROM). Nothing raises it. 12.5% of each amount is more
-- than that store's delivery fee, and every price keeps 12.5%, so an order that ships free cannot lose money. What is on sale
-- under that share today is named here; the nightly price step re-prices or hides it.
do $$
declare p record; v_fee bigint; t record;
begin
  for p in select * from (values ('sa', 23900::bigint), ('ae', 15900), ('om', 24900), ('eg', 99900), ('iq', 59000000)) x(store, planned) loop
    select f.delivery_fee_minor + f.undelivered_cost_minor into v_fee from public.store_commerce_facts f where f.store_code = p.store;
    if v_fee is null or floor(p.planned * 1250 / 10000.0) < v_fee then raise exception 'free delivery in %: 12.5%% of % does not pay the delivery', p.store, p.planned; end if;
    select * into t from public.store_thinnest_margin(p.store);
    raise notice 'free delivery in % from % (thinnest product on sale keeps % bps%)', p.store, p.planned, coalesce(t.margin_bps::text, 'none'),
      case when t.margin_bps < 1250 then ': «' || left(t.title, 60) || '» is under 12.5% and waits for the price step' else '' end;
    insert into public.store_offers(store_code, kind, price_minor, status, decided_at, decided_via) values (p.store, 'free_delivery', p.planned, 'approved', now(), 'rules')
    on conflict (store_code) where kind = 'free_delivery' do update set price_minor = excluded.price_minor, starts_at = null, ends_at = null, meta = '{}'::jsonb,
      status = 'approved', decided_by = null, decided_at = now(), decided_via = 'rules';
  end loop;
end $$;
-- The amounts are fixed in offer-rules.ts; the nightly step saves only these (docs/offer-system-test.sql compares the saved rows).
