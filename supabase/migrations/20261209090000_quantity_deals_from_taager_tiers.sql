-- 3 Dec 2026 (owner: "the same product on Taager has a discount on multiple pieces which we don't have. Lot of products
-- have the same discount on multiple pieces"). 85 of the 146 Saudi products have Taager multi-piece prices; we offered
-- a deal on almost none, because of two rules of our own:
--   1. quantity deals only in beauty / fashion / home / organize and only for pieces up to $60 (not_bought_several);
--   2. the floor for N pieces was N x Taager's single minimum, while Taager publishes its own, lower minimum for N
--      pieces (massager: Taager 285 SAR for 2, our floor 360, so no deal could exist).
-- Rule now: where Taager publishes a price for N pieces, a deal for N pieces is allowed in any section, and Taager's
-- price for N pieces is the floor. Taager's COST for N pieces stays unproven until G1, so profit is still checked at
-- the full cost of every piece (p_full, unchanged) and must earn at least one single sale. Products without a Taager
-- multi-piece price keep the old section / $60 rule. offers.ts quantityAllowed + offerMinimum hold the same rule.
do $$
declare
  v text := pg_get_functiondef('public.store_offer_state(text)'::regprocedure);
  a1 constant text := $a$when coalesce(q0.section, '') not in ('beauty', 'fashion', 'home', 'organize') or coalesce(q0.unit_is_set, false)
                       or q0.unit_price > 60 * q0.minor_per_usd then 'not_bought_several'$a$;
  b1 constant text := $b$when coalesce(q0.unit_is_set, false)
                       or (q0.tier_floor is null and (coalesce(q0.section, '') not in ('beauty', 'fashion', 'home', 'organize')
                       or q0.unit_price > 60 * q0.minor_per_usd)) then 'not_bought_several'$b$;
  a2 constant text := $a$coalesce(case when q0.proven then q0.tier_floor end, q0.quantity * q0.unit_floor)$a$;
  b2 constant text := $b$coalesce(q0.tier_floor, q0.quantity * q0.unit_floor)$b$;
  s text := pg_get_functiondef('public.store_check_core(text)'::regprocedure);
  a3 constant text := $a$             and p.category in ('beauty', 'fashion', 'home', 'organize') and not coalesce(p.is_bundle, false)
             and p.price_minor <= 60 * p.minor_per_usd and 2 * coalesce(p.floor_minor, 0) <= floor(2 * p.price_minor * 0.93)$a$;
  b3 constant text := $b$             and not coalesce(p.is_bundle, false)
             and coalesce((select (x->>'price_minor')::bigint from jsonb_array_elements(p.tiers) x where (x->>'quantity')::integer = 2 limit 1),
                          case when p.category in ('beauty', 'fashion', 'home', 'organize') and p.price_minor <= 60 * p.minor_per_usd
                               then 2 * coalesce(p.floor_minor, 0) end) <= floor(2 * p.price_minor * 0.93)$b$;
begin
  if (length(v) - length(replace(v, a1, ''))) / length(a1) <> 1 then raise exception 'not_bought_several_anchor'; end if;
  if (length(v) - length(replace(v, a2, ''))) / length(a2) <> 1 then raise exception 'tier_floor_anchor'; end if;
  if (length(s) - length(replace(s, a3, ''))) / length(a3) <> 1 then raise exception 'store_check_anchor'; end if;
  execute replace(replace(v, a1, b1), a2, b2);
  execute replace(s, a3, b3);
end $$;
