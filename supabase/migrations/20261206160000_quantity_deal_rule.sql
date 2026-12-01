-- 1 Dec 2026: the quantity-deal rule of offers.ts (#276/#277) now holds for deals already on the store too. The offer
-- check that runs on every read (store_offer_state) switches a quantity deal off when
--   not_bought_several : the product is not in a section where she buys several (beauty, fashion, home, organize),
--                        or one piece costs over $60 (live example: "2 full-body massage mattresses for 699 SAR")
--   saving_too_small   : she saves under 5% against buying the pieces one by one
-- The store check's "no_quantity_deal" warning now names only products that should have a deal: in those sections,
-- at most $60, not a supplier set, with Taager quantity prices, and room for a 5% saving on 2 pieces above Taager's
-- minimum. Both functions are rewritten in place from their current definitions; the migration stops if an anchor is
-- not found exactly once. offers.ts QUANTITY_SECTIONS / QUANTITY_MAX_SINGLE_USD / QUANTITY_MIN_SAVING_BPS hold the same
-- three numbers.
do $$
declare
  v text := pg_get_functiondef('public.store_offer_state(text)'::regprocedure);
  a1 constant text := $a$f.taager_discounts_proven as proven, f.vat_added_profit_bps as vat
    from public.store_offers o cross join f left join c on c.listing_id = o.listing_id
    where o.store_code = p_store and o.kind = 'quantity'$a$;
  b1 constant text := $b$f.taager_discounts_proven as proven, f.vat_added_profit_bps as vat,
           c.category as section, c.is_bundle as unit_is_set,
           (f.per_usd * power(10, (select s.minor_digits from public.stores s where s.code = p_store)))::numeric as minor_per_usd
    from public.store_offers o cross join f left join c on c.listing_id = o.listing_id
    where o.store_code = p_store and o.kind = 'quantity'$b$;
  a2 constant text := $a$                  when q0.price_minor >= q0.quantity * q0.unit_price then 'not_cheaper_than_singles'
$a$;
  b2 constant text := $b$                  when q0.price_minor >= q0.quantity * q0.unit_price then 'not_cheaper_than_singles'
                  when coalesce(q0.section, '') not in ('beauty', 'fashion', 'home', 'organize') or coalesce(q0.unit_is_set, false)
                       or q0.unit_price > 60 * q0.minor_per_usd then 'not_bought_several'
                  when q0.price_minor > floor(q0.quantity * q0.unit_price * 0.95) then 'saving_too_small'
$b$;
  s text := pg_get_functiondef('public.store_check_core(text)'::regprocedure);
  a3 constant text := $a$      case when jsonb_typeof(p.tiers) = 'array' and jsonb_array_length(p.tiers) > 0
             and not exists$a$;
  b3 constant text := $b$      case when jsonb_typeof(p.tiers) = 'array' and jsonb_array_length(p.tiers) > 0
             and p.category in ('beauty', 'fashion', 'home', 'organize') and not coalesce(p.is_bundle, false)
             and p.price_minor <= 60 * p.minor_per_usd and 2 * coalesce(p.floor_minor, 0) <= floor(2 * p.price_minor * 0.95)
             and not exists$b$;
begin
  if position('not_bought_several' in v) > 0 then return; end if; -- already in place
  if (length(v) - length(replace(v, a1, ''))) / length(a1) <> 1 then raise exception 'quantity_source_anchor'; end if;
  if (length(v) - length(replace(v, a2, ''))) / length(a2) <> 1 then raise exception 'quantity_check_anchor'; end if;
  if (length(s) - length(replace(s, a3, ''))) / length(a3) <> 1 then raise exception 'store_check_anchor'; end if;
  execute replace(replace(v, a1, b1), a2, b2);
  execute replace(s, a3, b3);
end $$;
