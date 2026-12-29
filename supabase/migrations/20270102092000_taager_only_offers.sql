-- Only offers Taager lists, plus our free delivery (owner, 28 Dec 2026; docs/handoff/TAAGER-ONLY-OFFERS-2027-01-02.md).
--   2 or 3 pieces   only at a product with Taager's own price for exactly that many
--   "add this for X" a second product at Taager's second-product price (kind 'bundle', theme 'pair')
--   price cuts      only on a day Taager's sale covers
--   Taager's own bundles are ordinary products with their own page (brain_bundle_queue in the next file prepares them)
-- Ended here: our 2 and 3 piece prices without a Taager price, themed sets, daily cuts paid by us alone. Nothing is deleted:
-- the rules refuse them on the next run, and from this moment no page shows them.
-- When a kind of offer does not count (taager_offer_counts), the offer is gone. There is no second price instead.
-- Not to be applied before the go-live list of 29 December 2026 is done, and only after 20270102091000.

create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

-- The part of a free delivery that this much of an order must be able to pay: all of it once the price alone reaches the
-- amount, else its share of the amount. With every offer able to do that, no mix of offers can lose on delivery.
create function public.offer_delivery_part(p_price bigint, p_fee bigint, p_free_from bigint) returns bigint
language sql immutable set search_path = '' as $$
  select case when p_free_from is null or p_free_from <= 0 then 1 else least(p_fee, ceil(p_fee::numeric * p_price / p_free_from)::bigint) end
$$;
revoke all on function public.offer_delivery_part(bigint, bigint, bigint) from public, anon, authenticated;

-- Taager's price for a product added to another one in the same cart, while it holds. Taager's times carry no zone and are UTC.
create function public.taager_second_price(p_addon jsonb, p_now timestamptz) returns jsonb
language sql immutable set search_path = '' as $$
  select case when (p_addon->>'price_minor')::bigint > 0 and (p_addon->>'cost_minor')::bigint > 0 and (p_addon->>'cost_minor')::bigint <= (p_addon->>'price_minor')::bigint
               and public.taager_sale_on(p_addon, p_now, p_now + interval '1 day') then p_addon end
$$;
revoke all on function public.taager_second_price(jsonb, timestamptz) from public, anon, authenticated;

-- Products off the shelves only because they earn little alone: they may be the second product of a pair. One that is dearer
-- than the market, has a weak picture or belongs to a closed group may not, and neither may one with no reason on file.
create function public.store_thin_listings(p_store text) returns table(listing_id uuid)
language sql stable security definer set search_path = '' as $$
  select b.listing_id from public.brain_listings b
    join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id)
   where b.store_code = p_store and b.not_featured and jsonb_typeof(a.decision->'not_featured_why') = 'array' and jsonb_array_length(a.decision->'not_featured_why') > 0
     and a.decision->'not_featured_why' <@ '["profit_0_at_minimum", "margin_outside_band"]'::jsonb
     and not exists (select 1 from public.store_market_verdicts v where (v.store_code, v.product_id) = (p_store, b.taager_product_id) and v.dear)
$$;
revoke all on function public.store_thin_listings(text) from public, anon, authenticated;

create or replace function public.store_offer_state_compute(p_store text)
 RETURNS TABLE(id uuid, kind text, status text, listing_id uuid, quantity integer, price_minor bigint, slug text, title text, items jsonb, profit_minor bigint, profit_if_split_minor bigint, separate_minor bigint, problem text, detail text, profit_full_minor bigint, profit_taager_minor bigint, starts_at timestamp with time zone, ends_at timestamp with time zone, meta jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with f as (select x.*, public.store_offer_share_bps(p_store) as share, public.taager_offer_counts(p_store, 'quantity') as quantity_on, public.taager_offer_counts(p_store, 'second_product') as second_on,
                    (select o.price_minor from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved' and not x.delivery_in_prices limit 1) as free_from
               from public.store_commerce_facts x where x.store_code = p_store),
  c as (select co.*, coalesce(b.not_featured, false) as not_featured, coalesce(b.not_featured, false) and co.listing_id not in (select t.listing_id from public.store_thin_listings(p_store) t) as never_offered,
               public.taager_second_price(co.addon, now()) as second
          from public.store_listing_costs(p_store) co left join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, co.listing_id)),
  pk as materialized (select * from public.store_listing_families(p_store)),
  timing as (
    select o.id, case when o.starts_at is not null and o.starts_at > now() then 'not_started'
                      when o.ends_at is not null and o.ends_at <= now() then 'ended' end as problem
    from public.store_offers o where o.store_code = p_store
  ),
  -- ---- the quantity ladder: 2 and 3 pieces of a featured product, only where Taager itself has a cheaper price for exactly
  -- that many pieces. Profit is counted at Taager's price for them (p_tier), after the cost of refused orders. p_full is the
  -- same sale if Taager charged every piece singly: it may earn little, but must still pay its part of a free delivery, so
  -- four, five or six pieces (which have no price of their own at Taager) never lose money either.
  q0 as (
    select o.*, coalesce(o.title, c.title) as shown_title, c.listing_id as found, c.visible, c.not_featured, c.cost_minor as unit_cost, c.price_minor as unit_price, c.floor_minor as unit_floor,
           public.store_profit(o.price_minor, greatest(o.quantity * c.cost_minor,
               coalesce((select (x->>'cost_minor')::bigint from jsonb_array_elements(c.tiers) x where (x->>'quantity')::integer = o.quantity limit 1), 0)), null::bigint, f.vat_added_profit_bps) - f.undelivered_cost_minor as p_full,
           (select public.store_profit(o.price_minor, (x->>'cost_minor')::bigint, (x->>'price_minor')::bigint, f.vat_added_profit_bps)
              from jsonb_array_elements(c.tiers) x
             where (x->>'quantity')::integer = o.quantity and (x->>'cost_minor')::bigint < o.quantity * c.cost_minor limit 1) - f.undelivered_cost_minor as p_tier,
           (select (x->>'price_minor')::bigint from jsonb_array_elements(c.tiers) x where (x->>'quantity')::integer = o.quantity limit 1) as tier_floor,
           public.store_profit(c.price_minor, c.cost_minor, c.floor_minor, f.vat_added_profit_bps) - f.undelivered_cost_minor as p_single,
           f.quantity_on, f.free_from, f.delivery_fee_minor as fee, f.margin_floor_minor as keep, f.share, c.is_bundle as unit_is_set
    from public.store_offers o cross join f left join c on c.listing_id = o.listing_id
    where o.store_code = p_store and o.kind = 'quantity' and o.quantity in (2, 3)
  ),
  q1 as (select q0.*, q0.p_tier as p_use from q0),
  q as (
    select q1.id, q1.kind, q1.status, q1.listing_id, q1.quantity, q1.price_minor, q1.slug, q1.shown_title as title, q1.items,
           q1.p_use as profit, null::bigint as split, q1.quantity * q1.unit_price as separate,
           coalesce(t.problem,
             case when q1.found is null or not q1.visible then 'product_not_shown'
                  when q1.not_featured then 'not_featured'
                  when q1.unit_cost is null then 'no_supplier_cost'
                  when coalesce(q1.unit_is_set, false) then 'product_is_a_set'
                  when q1.p_tier is null or q1.tier_floor is null then 'no_taager_quantity_price'
                  when not q1.quantity_on then 'taager_offer_not_confirmed'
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
                  when q1.p_full < public.offer_delivery_part(q1.price_minor, q1.fee, q1.free_from) then 'could_lose_at_single_cost'
             end) as problem, null::text as detail,
           q1.p_full, q1.p_tier as p_taager, q1.starts_at, q1.ends_at, q1.meta
    from q1 join timing t on t.id = q1.id
  ),
  -- ---- "add this for X" (owner, 28 Dec 2026): items[0] is the product being bought, items[1] the second product, one of each.
  -- The second must have Taager's price for another product in the cart. Taager may treat either as the second one when both
  -- have such a price, so cost and minimum are the worse of the two ways round. The order is judged as a whole.
  parts as (
    select o.id, jsonb_array_length(o.items) as pieces, (o.items->0->>'listing_id')::uuid as main_id, (o.items->1->>'listing_id')::uuid as second_id,
           coalesce((o.items->0->>'quantity')::integer, 1) = 1 and coalesce((o.items->1->>'quantity')::integer, 1) = 1 as one_each
    from public.store_offers o where o.store_code = p_store and o.kind = 'bundle'
  ),
  b0 as (
    select o.*, p.pieces, p.one_each, p.main_id = p.second_id as same, a.listing_id is not null and x.listing_id is not null as found, a.visible and x.visible as all_visible,
           a.is_bundle or x.is_bundle as has_supplier_bundle, a.not_featured as main_not_featured, x.never_offered as second_never, a.cost_minor is null or x.cost_minor is null as cost_missing,
           x.second is null as no_second_price, a.price_minor as main_price, a.price_minor + x.price_minor as separate, x.price_minor as second_price,
           greatest(a.floor_minor + (x.second->>'price_minor')::bigint, x.floor_minor + (a.second->>'price_minor')::bigint) as least,
           public.store_profit(o.price_minor, a.cost_minor + x.cost_minor, null::bigint, f.vat_added_profit_bps) - f.undelivered_cost_minor as p_full,
           public.store_profit(o.price_minor, greatest(a.cost_minor + (x.second->>'cost_minor')::bigint, x.cost_minor + (a.second->>'cost_minor')::bigint), null::bigint, f.vat_added_profit_bps) - f.undelivered_cost_minor as p_pair,
           public.store_profit(a.price_minor, a.cost_minor, a.floor_minor, f.vat_added_profit_bps) - f.undelivered_cost_minor - case when a.price_minor >= f.free_from then f.delivery_fee_minor else 0 end as p_main,
           case when o.price_minor >= f.free_from then f.delivery_fee_minor else 0 end as ships,
           f.second_on, f.free_from, f.delivery_fee_minor as fee, f.margin_floor_minor as keep, f.share
    from public.store_offers o cross join f join parts p on p.id = o.id left join c a on a.listing_id = p.main_id left join c x on x.listing_id = p.second_id
    where o.store_code = p_store and o.kind = 'bundle'
  ),
  b1 as (select b0.*, b0.p_pair - b0.ships as p_use from b0),
  b as (
    select b1.id, b1.kind, b1.status, b1.listing_id, b1.quantity, b1.price_minor, b1.slug, b1.title, b1.items,
           b1.p_use as profit, b1.p_pair - b1.fee as split, b1.separate,
           coalesce(t.problem,
             case when b1.pieces <> 2 or not b1.one_each or b1.meta->>'theme' is distinct from 'pair' then 'not_a_taager_offer'
                  when b1.same then 'repeated_piece'
                  when not b1.found or not b1.all_visible then 'piece_not_shown'
                  when b1.has_supplier_bundle then 'piece_is_supplier_bundle'
                  when b1.main_not_featured or b1.second_never then 'piece_not_featured'
                  when b1.cost_missing then 'no_supplier_cost'
                  when b1.no_second_price then 'no_taager_second_price'
                  when not b1.second_on then 'taager_offer_not_confirmed'
                  when b1.price_minor <= b1.main_price or b1.price_minor >= b1.separate then 'not_cheaper_than_singles'
                  when (b1.separate - b1.price_minor) * 100 < b1.second_price * 8 then 'saving_too_small'
                  when b1.price_minor < b1.least then 'under_supplier_minimum'
                  when b1.p_use <= 0 then 'loss'
                  when b1.p_use < b1.keep then 'earns_under_the_floor'
                  when b1.p_use * 10000 < b1.share::bigint * b1.price_minor then 'margin_too_thin'
                  when b1.p_use <= b1.p_main then 'earns_less_than_main_alone'
                  when b1.p_pair - b1.fee <= 0 then 'loss_if_two_parcels'
                  when b1.p_full < public.offer_delivery_part(b1.price_minor, b1.fee, b1.free_from) then 'could_lose_at_single_cost'
             end) as problem, null::text as detail,
           b1.p_full, b1.p_pair as p_taager, b1.starts_at, b1.ends_at, b1.meta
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

create or replace function public.store_daily_offer_state(p_store text, p_from date, p_to date)
 RETURNS TABLE(id uuid, offer_day date, kind text, status text, listing_id uuid, quantity integer, price_minor bigint, "position" integer, slug text, title text, category text, image text, regular_minor bigint, profit_minor bigint, profit_full_minor bigint, profit_taager_minor bigint, required_minor bigint, was_price_minor bigint, starts_at timestamp with time zone, ends_at timestamp with time zone, problem text, meta jsonb, decided_via text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with f as (select x.*, public.store_offer_share_bps(p_store) as share, public.taager_offer_counts(p_store, 'sale') as sale_on from public.store_commerce_facts x where x.store_code = p_store),
  c as (select co.*, coalesce(b.not_featured, false) as not_featured
          from public.store_listing_costs(p_store) co left join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, co.listing_id)),
  st as (select * from public.store_offer_state(p_store) o where o.status = 'approved' and o.problem is null),
  d0 as materialized (
    select o.*, c.listing_id as found, c.visible, c.not_featured, c.slug, c.title, c.category, c.image, e.cost as unit_cost, e.floor as unit_floor,
           f.sale_on, o.meta->>'taager_sale' is distinct from 'true' as no_sale, not public.taager_sale_on(c.sale, now(), public.store_day_start(p_store, o.offer_day + 1)) as sale_over,
           c.price_minor as regular, c.price_since,
           public.store_day_start(p_store, o.offer_day) as day_start, public.store_day_start(p_store, o.offer_day + 1) as day_end,
           f.margin_floor_minor as floor_profit, f.share,
           public.store_profit(o.price_minor, e.cost, e.floor, f.vat_added_profit_bps) - f.undelivered_cost_minor as profit,
           -- The same cut if Taager charged its ordinary price: it must still pay its part of a free delivery.
           public.store_profit(o.price_minor, c.cost_minor, null::bigint, f.vat_added_profit_bps) - f.undelivered_cost_minor < public.offer_delivery_part(o.price_minor, f.delivery_fee_minor, w0.free_from) as could_lose
    from public.store_daily_offers o cross join f left join c on c.listing_id = o.listing_id
    left join lateral (select c.cost_minor - case when w.counts then greatest(c.cost_minor - (c.sale->>'cost_minor')::bigint, 0) / 2 else 0 end as cost,
                              case when w.counts then least(c.floor_minor, (c.sale->>'price_minor')::bigint) else c.floor_minor end as floor
                         from (select f.sale_on and o.meta->>'taager_sale' = 'true' and public.taager_sale_on(c.sale, now(), public.store_day_start(p_store, o.offer_day + 1) + interval '3 days') as counts) w) e on true
    cross join (select (select st.price_minor from st where st.kind = 'free_delivery' limit 1) as free_from) w0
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
              when d.no_sale then 'no_taager_sale'
              when d.sale_over then 'taager_sale_ended'
              when not d.sale_on then 'taager_offer_not_confirmed'
              when d.price_minor >= d.regular then 'not_cheaper_than_usual'
              -- A cut is real only from a price that held a full day before.
              when d.price_since > d.day_start - interval '1 day' then 'usual_price_too_new'
              when d.price_minor * 100 > d.regular * 90 then 'saving_too_small'
              when d.price_minor < d.unit_floor then 'under_supplier_minimum'
              when d.profit <= 0 then 'loss'
              when d.profit < d.floor_profit then 'earns_under_the_floor'
              when d.profit < d.required then 'margin_under_the_band'
              when d.could_lose then 'could_lose_at_single_cost'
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

-- ------------------------------------------------------------------ saving and approving
-- A pair the rules once refused comes back when it is proposed again; one taken off for weak results does not (brain_pairs_weak).
select pg_temp.swap('public.brain_offers_save_core(text, jsonb)', $o$and (public.store_offers.price_minor <> excluded.price_minor or public.store_offers.items <> excluded.items);$o$,
  $n$and (public.store_offers.price_minor <> excluded.price_minor or public.store_offers.items <> excluded.items
          or (public.store_offers.status = 'rejected' and public.store_offers.decided_by is null and public.store_offers.decided_via in ('rules', 'autopilot') and not coalesce((public.store_offers.meta->>'weak')::boolean, false)));$n$);
select pg_temp.swap('public.brain_offers_save_core(text, jsonb)', $o$    elsif v_kind = 'bundle' then
$o$, $n$    elsif v_kind = 'bundle' then
      if v_meta->>'theme' is distinct from 'pair' or jsonb_array_length(p->'items') <> 2 then raise exception 'only_pairs' using errcode = '22023'; end if;
$n$);
-- The state already judged the offer at the figures that count (profit_minor); there is no second test at another cost.
select pg_temp.swap('public.brain_offers_apply_rules(text)', $o$coalesce(o.profit_full_minor, -1) >= coalesce(f.margin_floor_minor, 0)$o$, $n$coalesce(o.profit_minor, -1) >= coalesce(f.margin_floor_minor, 0)$n$);
select pg_temp.swap('public.brain_offers_apply_rules(text)', $o$s.problem, s.profit_full_minor, s.price_minor from$o$, $n$s.problem, s.profit_minor, s.profit_full_minor, s.price_minor from$n$);
-- The list never holds more than two pairs of one product or twelve of one section, best first: the nightly step sends them in order.

-- A Taager sale price may stand under Taager's ordinary minimum while sales count.
select pg_temp.swap('public.taager_in_sync(text, timestamptz)', $o$select f.taager_discounts_proven into v_proven from public.store_commerce_facts f where f.store_code = p_store;$o$, $n$v_proven := public.taager_offer_counts(p_store, 'sale');$n$);

-- ------------------------------------------------------------------ what the proposing code reads
select pg_temp.swap('public.brain_offer_inputs_core(text)', $o$'thinnest', ($o$, $n$'trust', public.taager_offer_trust_json(p_store), 'weak_pairs', coalesce((select jsonb_agg(o.slug) from public.store_offers o where o.store_code = p_store and o.kind = 'bundle' and (o.meta->>'weak')::boolean), '[]'::jsonb),
    'pair_results', coalesce((select jsonb_object_agg(r.slug, r.taken) from public.brain_pair_results(p_store) r where r.taken > 0), '{}'::jsonb),
    'thinnest', ($n$);
select pg_temp.swap('public.brain_offer_inputs_core(text)', $o$'addon_cost_minor', (c.addon->>'cost_minor')::bigint,$o$, $n$'second_price_minor', (public.taager_second_price(c.addon, now())->>'price_minor')::bigint, 'second_cost_minor', (public.taager_second_price(c.addon, now())->>'cost_minor')::bigint, 'thin', c.thin,$n$);
select pg_temp.swap('public.brain_offer_inputs_core(text)', $o$      from (select x.*, row_number()$o$, $n$      from (select x.*, b.not_featured as thin, row_number()$n$);
-- A thin product is sent only as a possible second product.
select pg_temp.swap('public.brain_offer_inputs_core(text)', $o$x.cost_minor is not null and not b.not_featured)$o$, $n$x.cost_minor is not null and (not b.not_featured or (public.taager_second_price(x.addon, now()) is not null and x.listing_id in (select t.listing_id from public.store_thin_listings(p_store) t))))$n$);
select pg_temp.swap('public.brain_daily_offer_inputs_day(text, date)', $o$'proven', f.taager_discounts_proven)$o$, $n$'proven', public.taager_offer_counts(p_store, 'sale'))$n$);

-- Taager's own bundles leave the shelves of a store where their price was charged differently.
select pg_temp.swap('public.brain_listing_state_base(text)', $o$      when public.taager_minor(t.financials->'originalPrice', s.minor_digits) is null then 'no_supplier_cost'$o$, $n$      when t.item_type = 'bundle' and not public.taager_offer_counts(p_store, 'bundle') then 'taager_offer_not_confirmed'
      when public.taager_minor(t.financials->'originalPrice', s.minor_digits) is null then 'no_supplier_cost'$n$);

-- The price audit judges offers by the same listed prices.
select pg_temp.swap('public.price_audit_input_core(text)', $o$'is_bundle', coalesce(c.is_bundle, false),$o$, $n$'is_bundle', coalesce(c.is_bundle, false),
        'second_price_minor', (public.taager_second_price(c.addon, now())->>'price_minor')::bigint, 'second_cost_minor', (public.taager_second_price(c.addon, now())->>'cost_minor')::bigint,$n$);
select pg_temp.swap('public.price_audit_input_core(text)', $o$'starts_at', public.store_day_start(p_store, o.offer_day), 'was_price_minor', w.was_price_minor))$o$, $n$'starts_at', public.store_day_start(p_store, o.offer_day), 'was_price_minor', w.was_price_minor,
        'sale_counts', public.taager_offer_counts(p_store, 'sale'), 'sale', (select case when public.taager_sale_on(k.sale, now(), public.store_day_start(p_store, o.offer_day + 1)) then jsonb_build_object('price_minor', (k.sale->>'price_minor')::bigint,
          'cost_minor', (k.sale->>'cost_minor')::bigint, 'lasts', public.taager_sale_on(k.sale, now(), public.store_day_start(p_store, o.offer_day + 1) + interval '3 days')) end from c k where k.listing_id = o.listing_id)))$n$);

-- ------------------------------------------------------------------ weak pairs are replaced by results
-- How often a pair was taken when its main product was ordered, from our own orders (refused ones left out).
create function public.brain_pair_results(p_store text) returns table(id uuid, slug text, taken integer, chances integer, live_days integer)
language sql stable security definer set search_path = '' as $$
  select o.id, o.slug, count(distinct s.order_number) filter (where i.value->>'set' = o.slug)::integer, count(distinct s.order_number)::integer, floor(extract(epoch from now() - o.decided_at) / 86400)::integer
    from public.store_offers o join public.country_listings l on l.store_code = p_store and l.id = (o.items->0->>'listing_id')::uuid
    left join public.store_orders s on s.store_code = p_store and s.status <> 'refused' and s.created_at >= greatest(o.decided_at, now() - interval '60 days')
      and exists (select 1 from jsonb_array_elements(s.items) y where y->>'slug' = l.slug)
    left join lateral jsonb_array_elements(coalesce(s.items, '[]'::jsonb)) i on true
   where o.store_code = p_store and o.kind = 'bundle' and o.status = 'approved' and o.meta->>'theme' = 'pair' group by o.id, o.slug, o.decided_at
$$;
revoke all on function public.brain_pair_results(text) from public, anon, authenticated;
-- After 14 days and 30 orders of the main product, a pair taken by fewer than 1 in 30 comes off and is not proposed again:
-- the next best pair of that product takes its place the same night.
create function public.brain_pairs_weak(p_store text) returns integer
language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  with w as (update public.store_offers o set status = 'rejected', decided_by = null, decided_at = now(), decided_via = 'rules', meta = o.meta || jsonb_build_object('weak', true)
              from public.brain_pair_results(p_store) r where r.id = o.id and r.live_days >= 14 and r.chances >= 30 and r.taken * 30 < r.chances returning o.id, o.title, r.taken, r.chances)
  insert into public.brain_autopilot_log(store_code, kind, ref, title, detail)
  select p_store, 'left_for_owner', w.id::text, coalesce(w.title, ''), jsonb_build_object('what', 'pair_replaced', 'taken', w.taken, 'orders', w.chances) from w;
  get diagnostics v = row_count;
  return v;
end $$;
revoke all on function public.brain_pairs_weak(text) from public, anon, authenticated;
grant execute on function public.brain_pairs_weak(text) to service_role;

-- ------------------------------------------------------------------ how many real offers a store can show (counts only)
create function public.taager_offer_counts_report(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with st as (select * from public.store_offer_state(p_store) s where s.status = 'approved'), c as (select * from public.store_listing_costs(p_store) x where x.visible)
  select jsonb_build_object('store', p_store, 'products_shown', (select count(*) from c),
    'products_with_quantity_price', (select count(distinct listing_id) from st where kind = 'quantity' and problem is null), 'pairs', (select count(*) from st where kind = 'bundle' and problem is null),
    'price_cuts_today', (select count(*) from public.store_daily_offer_state(p_store, public.store_day(p_store), public.store_day(p_store)) d where d.status = 'approved' and d.problem is null),
    'taager_bundles_shown', (select count(*) from c where c.is_bundle), 'free_delivery_from', (select price_minor from st where kind = 'free_delivery' and problem is null),
    'taager_lists', jsonb_build_object('quantity', (select count(*) from c where exists (select 1 from jsonb_array_elements(c.tiers) t where (t->>'quantity')::integer in (2, 3) and (t->>'cost_minor')::bigint < (t->>'quantity')::integer * c.cost_minor)),
      'second_product', (select count(*) from c where public.taager_second_price(c.addon, now()) is not null), 'sale', (select count(*) from c where c.sale is not null)),
    'refused_because', coalesce((select jsonb_object_agg(z.problem, z.n) from (select problem, count(*) as n from st where problem is not null group by problem) z), '{}'::jsonb), 'trust', public.taager_offer_trust_json(p_store))
$$;
revoke all on function public.taager_offer_counts_report(text) from public, anon, authenticated;
