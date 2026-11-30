-- Session 6: standing offers (quantity deals, sets, time-limited sales) are re-checked against Taager's minimum price on
-- every read, as daily offers already are. An approved offer therefore switches itself off the moment Taager raises a
-- minimum above it, with no owner action (owner rule of 29 Nov: never under Taager's minimum until G1 proves it).
--   quantity deal : n x the unit minimum; Taager's own minimum for n pieces only once "Taager discounts proven" is on
--   set           : the sum of its pieces' minimums
--   sale          : the regular minimum; Taager's sale minimum only once "Taager discounts proven" is on
-- The function is rewritten in place from its current definition, so everything else it checks stays exactly as it is.
do $$
declare v text := pg_get_functiondef('public.store_offer_state(text)'::regprocedure); n text;
  procedure_guard constant text := 'under_supplier_minimum';
begin
  if position(procedure_guard in v) > 0 then return; end if; -- already in place
  -- quantity: carry Taager's minimum for n pieces, then check
  n := replace(v, $a$           f.taager_discounts_proven as proven, f.vat_added_profit_bps as vat
    from public.store_offers o cross join f left join c on c.listing_id = o.listing_id
    where o.store_code = p_store and o.kind = 'quantity'$a$,
  $b$           (select (x->>'price_minor')::bigint from jsonb_array_elements(c.tiers) x where (x->>'quantity')::integer = o.quantity limit 1) as tier_floor,
           f.taager_discounts_proven as proven, f.vat_added_profit_bps as vat
    from public.store_offers o cross join f left join c on c.listing_id = o.listing_id
    where o.store_code = p_store and o.kind = 'quantity'$b$);
  if n = v then raise exception 'store_offer_state: quantity source not found'; end if; v := n;
  n := replace(v, $a$                  when q0.price_minor >= q0.quantity * q0.unit_price then 'not_cheaper_than_singles'
$a$, $b$                  when q0.price_minor >= q0.quantity * q0.unit_price then 'not_cheaper_than_singles'
                  when q0.price_minor < coalesce(case when q0.proven then q0.tier_floor end, q0.quantity * q0.unit_floor) then 'under_supplier_minimum'
$b$);
  if n = v then raise exception 'store_offer_state: quantity check not found'; end if; v := n;
  -- sets: the sum of the pieces' minimums
  n := replace(v, $a$           sum(p.n * c.cost_minor)::bigint as cost, sum(p.n * c.price_minor)::bigint as separate,$a$,
                  $b$           sum(p.n * c.cost_minor)::bigint as cost, sum(p.n * c.price_minor)::bigint as separate, sum(p.n * c.floor_minor)::bigint as floor_sum,$b$);
  if n = v then raise exception 'store_offer_state: set source not found'; end if; v := n;
  n := replace(v, $a$a.cost_missing, a.separate,
$a$, $b$a.cost_missing, a.separate, a.floor_sum,
$b$);
  if n = v then raise exception 'store_offer_state: set columns not found'; end if; v := n;
  n := replace(v, $a$                  when b0.price_minor >= b0.separate then 'not_cheaper_than_singles'
$a$, $b$                  when b0.price_minor >= b0.separate then 'not_cheaper_than_singles'
                  when b0.price_minor < b0.floor_sum then 'under_supplier_minimum'
$b$);
  if n = v then raise exception 'store_offer_state: set check not found'; end if; v := n;
  -- sales (after the checks on Taager's own sale, so an ended sale is still reported as ended)
  n := replace(v, $a$                  when (case when s0.proven then s0.p_taager else s0.p_full end) <= 0 then 'loss'
$a$, $b$                  when s0.price_minor < coalesce(case when s0.proven then (s0.sale->>'price_minor')::bigint end, s0.unit_floor) then 'under_supplier_minimum'
                  when (case when s0.proven then s0.p_taager else s0.p_full end) <= 0 then 'loss'
$b$);
  if n = v then raise exception 'store_offer_state: sale check not found'; end if; v := n;
  execute v;
end $$;
