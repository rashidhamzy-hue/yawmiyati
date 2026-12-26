-- Prices with delivery inside and the quantity ladder (docs/handoff/PRICING-V2.md). NOT to be applied before 29 December 2026
-- (owner). `quantity_ladder` is false in every store; the nightly loop alone sets it, from the code switch
-- (supabase/functions/_shared/pricing/switch.ts), so there is one switch, not two.
--   1. With the ladder on, a quantity deal is allowed in every section and at every price (owner, 26 Dec 2026: 1, 2 and 3 pieces
--      on every featured product). All other checks of store_offer_state stay.
--   2. In every store, whatever the switch: a deal of a product whose own price holds delivery earns one delivery fee less.
--      Until now the database counted none, so such a pair could pass while it earned under the floor (session 22, line 47).
alter table public.store_commerce_facts add column if not exists quantity_ladder boolean not null default false;
comment on column public.store_commerce_facts.quantity_ladder is 'Set by the nightly loop from pricing/switch.ts: quantity deals of 2 and 3 pieces on every featured product.';

do $mig$
declare v text := pg_get_functiondef('public.store_offer_state_compute(text)'::regprocedure); r record; n integer;
begin
  for r in select * from (values
    ($a$coalesce((select (x->>'cost_minor')::bigint from jsonb_array_elements(c.tiers) x where (x->>'quantity')::integer = o.quantity limit 1), 0)), null::bigint, f.vat_added_profit_bps) as p_full,$a$,
     $b$coalesce((select (x->>'cost_minor')::bigint from jsonb_array_elements(c.tiers) x where (x->>'quantity')::integer = o.quantity limit 1), 0)), null::bigint, f.vat_added_profit_bps) - inc.fee as p_full,$b$),
    ($a$(x->>'cost_minor')::bigint < o.quantity * c.cost_minor limit 1) as p_tier,$a$,
     $b$(x->>'cost_minor')::bigint < o.quantity * c.cost_minor limit 1) - inc.fee as p_tier, inc.fee as fee_inside, f.quantity_ladder as ladder,$b$),
    ($a$from public.store_offers o cross join f left join c on c.listing_id = o.listing_id
    where o.store_code = p_store and o.kind = 'quantity'$a$,
     $b$from public.store_offers o cross join f left join c on c.listing_id = o.listing_id
    cross join lateral (select case when exists (
        select 1 from public.brain_listings bl
        left join public.brain_product_analysis an on (an.run_id, an.store_code, an.product_id, an.variation_id) = (bl.run_id, bl.store_code, bl.taager_product_id, bl.taager_variant_id)
         where bl.store_code = p_store and bl.listing_id = o.listing_id
           and coalesce((coalesce(bl.pricing, an.decision)->>'delivery_included')::boolean, false)) then f.delivery_fee_minor else 0 end as fee) inc
    where o.store_code = p_store and o.kind = 'quantity'$b$),
    ($a$or (q0.tier_floor is null and (coalesce(q0.section$a$, $b$or (not q0.ladder and q0.tier_floor is null and (coalesce(q0.section$b$),
    ($a$< public.store_profit(q0.unit_price, q0.unit_cost, q0.unit_floor, q0.vat) then 'earns_less_than_one_single'$a$,
     $b$< public.store_profit(q0.unit_price, q0.unit_cost, q0.unit_floor, q0.vat) - q0.fee_inside then 'earns_less_than_one_single'$b$)) as t(old, new)
  loop
    n := (length(v) - length(replace(v, r.old, ''))) / length(r.old);
    if n <> 1 then raise exception 'store_offer_state_compute: % matches for %', n, left(r.old, 80); end if;
    v := replace(v, r.old, r.new);
  end loop;
  execute v;
end $mig$;

-- With the ladder on, a step the rules once refused comes back when it is proposed again at the same price (as delivery
-- included does since 20261218109000). One the owner refused stays refused.
do $mig$
declare v text := pg_get_functiondef('public.brain_offers_save_core(text, jsonb)'::regprocedure);
  v_old text := $o$where not (public.store_offers.id = any(v_keep)) and (public.store_offers.price_minor <> excluded.price_minor);
    elsif v_kind = 'bundle' then$o$;
  v_new text := $n$where not (public.store_offers.id = any(v_keep)) and (public.store_offers.price_minor <> excluded.price_minor
          or (public.store_offers.status = 'rejected' and public.store_offers.decided_by is null and public.store_offers.decided_via in ('rules', 'autopilot')
              and exists (select 1 from public.store_commerce_facts lf where lf.store_code = p_store and lf.quantity_ladder)));
    elsif v_kind = 'bundle' then$n$;
begin
  if position(v_old in v) = 0 then raise exception 'brain_offers_save_core: quantity clause not found'; end if;
  execute replace(v, v_old, v_new);
end $mig$;

-- The nightly loop: follow the code switch, and take off the live quantity deals that are not steps of the ladder
-- (brain_offers_save_core keeps a live deal, so an old one would otherwise stay).
create or replace function public.brain_ladder_night(p_store text, p_on boolean, p_ids uuid[]) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare v integer := 0;
begin
  update public.store_commerce_facts set quantity_ladder = p_on where store_code = p_store and quantity_ladder is distinct from p_on;
  if not p_on or p_ids is null or cardinality(p_ids) = 0 then return 0; end if;
  update public.store_offers set status = 'rejected', decided_by = null, decided_at = now(), decided_via = 'rules'
   where store_code = p_store and id = any(p_ids) and kind = 'quantity' and status = 'approved';
  get diagnostics v = row_count;
  if v > 0 then
    insert into public.brain_autopilot_log(store_code, kind, ref, title, detail)
    values (p_store, 'left_for_owner', 'ladder', '', jsonb_build_object('what', 'old_quantity_deals_taken_off', 'count', v));
  end if;
  return v;
end $$;
revoke all on function public.brain_ladder_night(text, boolean, uuid[]) from public, anon, authenticated;
grant execute on function public.brain_ladder_night(text, boolean, uuid[]) to service_role;

-- A price the owner approved (26 Dec 2026): `pricing.owner_price` is true. The nightly price step (proposeReprices) leaves such a
-- price and its delivery setting alone while it earns the floor inside Taager's limits. Rows:
--   [{"sku": "...", "price_minor": 1, "delivery_included": false}]   sets the price and the mark together
--   [{"sku": "...", "release": true}]                                takes the mark off; the rules price it again
-- Refused, never half done: a product not in the store, a price outside Taager's limits, or one under the profit floor.
create or replace function public.brain_owner_prices(p_store text, p_rows jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare x jsonb; b record; f public.store_commerce_facts; v_digits smallint; v_new bigint; v_inc boolean; v_min bigint; v_max bigint; v_cost bigint; v_set integer := 0; v_off integer := 0; v_refused jsonb := '[]'; v_why text;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 200 then raise exception 'invalid_rows' using errcode = '22023'; end if;
  select * into strict f from public.store_commerce_facts where store_code = p_store;
  select minor_digits into v_digits from public.stores where code = p_store;
  for x in select * from jsonb_array_elements(p_rows) loop
    v_why := null;
    select l.listing_id, l.variant_id, l.price_minor, coalesce(l.pricing, a.decision, '{}'::jsonb) as pricing, t.financials into b
      from public.brain_listings l left join public.taager_catalog t on (t.market, t.sku) = (p_store, l.sku)
      left join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (l.run_id, p_store, l.taager_product_id, l.taager_variant_id)
     where l.store_code = p_store and l.sku = x->>'sku' for update of l;
    if not found then v_refused := v_refused || jsonb_build_object('sku', x->>'sku', 'why', 'not_in_store'); continue; end if;
    if coalesce((x->>'release')::boolean, false) then
      update public.brain_listings set pricing = b.pricing - 'owner_price', updated_at = now() where store_code = p_store and listing_id = b.listing_id;
      v_off := v_off + 1; continue;
    end if;
    v_new := (x->>'price_minor')::bigint; v_inc := coalesce((x->>'delivery_included')::boolean, false);
    v_cost := public.taager_minor(b.financials->'originalPrice', v_digits); v_min := public.taager_minor(b.financials->'price', v_digits);
    v_max := public.taager_minor(coalesce(b.financials->'pricingRange'->'max', b.financials->'maxPrice'), v_digits);
    v_why := case when v_new is null or v_new <= 0 then 'no_price' when v_cost is null then 'no_supplier_cost'
      when v_new < coalesce(v_min, 0) then 'under_supplier_minimum' when v_max > 0 and v_new > v_max then 'over_supplier_maximum'
      when public.store_profit(v_new, v_cost, v_min, f.vat_added_profit_bps) - f.undelivered_cost_minor - (case when v_inc then f.delivery_fee_minor else 0 end) < f.margin_floor_minor then 'under_margin_floor' end;
    if v_why is not null then v_refused := v_refused || jsonb_build_object('sku', x->>'sku', 'why', v_why); continue; end if;
    update public.brain_reprice_proposals set status = 'superseded' where store_code = p_store and listing_id = b.listing_id and status = 'proposed';
    update public.brain_listings set price_minor = v_new, updated_at = now(),
           pricing = b.pricing || jsonb_build_object('state', 'priced', 'price_minor', v_new, 'delivery_included', v_inc, 'customer_total_minor', v_new + case when v_inc then 0 else f.delivery_fee_minor end, 'owner_price', true)
     where store_code = p_store and listing_id = b.listing_id;
    update public.listing_variants set price_minor = v_new where store_code = p_store and id = b.variant_id;
    if v_new <> b.price_minor then
      update public.store_daily_offers set status = 'rejected', decided_at = now(), decided_via = 'rules', meta = meta || jsonb_build_object('rejected_reason', 'the product was re-priced')
       where store_code = p_store and listing_id = b.listing_id and offer_day >= public.store_day(p_store) and status in ('approved', 'proposed');
    end if;
    v_set := v_set + 1;
  end loop;
  return jsonb_build_object('set', v_set, 'released', v_off, 'refused', v_refused);
end $$;
revoke all on function public.brain_owner_prices(text, jsonb) from public, anon, authenticated;
grant execute on function public.brain_owner_prices(text, jsonb) to service_role;

-- A price the owner approves by hand in /admin gets the mark too.
do $mig$
declare v text := pg_get_functiondef('public.brain_reprice_decide(text, uuid[], text)'::regprocedure); v_old text := 'set price_minor = p.new_price_minor, pricing = p.pricing, updated_at = now()';
begin
  if (length(v) - length(replace(v, v_old, ''))) / length(v_old) <> 1 then raise exception 'brain_reprice_decide: price clause not found once'; end if;
  execute replace(v, v_old, $n$set price_minor = p.new_price_minor, pricing = p.pricing || '{"owner_price": true}'::jsonb, updated_at = now()$n$);
end $mig$;

-- The price audit judges an approved price by the same rule as the nightly step.
do $mig$
declare v text := pg_get_functiondef('public.price_audit_input_core(text)'::regprocedure); v_old text := $o$'band_exception', jsonb_typeof(coalesce(b.pricing, a.decision)->'band_exception') = 'object',$o$;
begin
  if (length(v) - length(replace(v, v_old, ''))) / length(v_old) <> 1 then raise exception 'price_audit_input_core: clause not found once'; end if;
  execute replace(v, v_old, v_old || $n$ 'owner_price', coalesce((coalesce(b.pricing, a.decision)->>'owner_price')::boolean, false),$n$);
end $mig$;

-- When delivery goes inside a product's own price (or comes out again), its pair prices move by the same one fee, whoever makes the
-- change. Without this an old pair, priced without delivery, would stay live while the cart charges none: we would pay it ourselves.
-- The shopper's total for the pair stays the same; every check of store_offer_state then runs on the new price.
create or replace function public.brain_pairs_follow_delivery() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_was boolean; v_is boolean; v_dec jsonb; v_fee bigint;
begin
  select a.decision into v_dec from public.brain_product_analysis a
   where (a.run_id, a.store_code, a.product_id, a.variation_id) = (old.run_id, old.store_code, old.taager_product_id, old.taager_variant_id);
  v_was := coalesce((coalesce(old.pricing, v_dec)->>'delivery_included')::boolean, false);
  v_is := coalesce((coalesce(new.pricing, v_dec)->>'delivery_included')::boolean, false);
  if v_was = v_is then return null; end if;
  select delivery_fee_minor into v_fee from public.store_commerce_facts where store_code = new.store_code;
  update public.store_offers set price_minor = price_minor + case when v_is then v_fee else -v_fee end
   where store_code = new.store_code and listing_id = new.listing_id and kind = 'quantity' and status in ('approved', 'proposed')
     and price_minor + case when v_is then v_fee else -v_fee end > 0;
  return null;
end $$;
revoke all on function public.brain_pairs_follow_delivery() from public, anon, authenticated;
drop trigger if exists brain_pairs_follow_delivery on public.brain_listings;
create trigger brain_pairs_follow_delivery after update of pricing on public.brain_listings
  for each row when (old.pricing is distinct from new.pricing) execute function public.brain_pairs_follow_delivery();
