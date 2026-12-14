-- A bigger deal must save at least 3% beside the store's live smaller deal (14 Dec 2026).
-- The price audit (offers.ts dealCeiling, QUANTITY_STEP_SAVING_BPS = 300) asks a deal for N pieces to cost at most 97%
-- of the cheapest way to buy N pieces from singles and the smaller deals. The database only checked the price per
-- piece, so Saudi's "4 for 449" beside a live "2 for 229" (two of them: 458, a 2% saving) stayed live by the rules
-- and the audit flagged it every night (fountain SA030106RF0099, citrus press SA030401CIT99).
-- Now store_offer_state names that problem (saving_too_small_beside_smaller_deal): the rules take such a deal off,
-- and the nightly proposal for that many pieces replaces it (the engine prices it against the live smaller deal).
-- The test here covers one smaller deal plus singles, the case the audit flags in practice.

do $mig$
declare
  v_def text := pg_get_functiondef('public.store_offer_state(text)'::regprocedure);
  v_anchor text := $a$and q0.price_minor * sm.quantity > sm.price_minor * q0.quantity) then 'dearer_per_piece_than_smaller_deal'$a$;
  v_add text := $n$
          when exists (select 1 from public.store_offers sm
                                where sm.store_code = p_store and sm.kind = 'quantity' and sm.status = 'approved' and sm.listing_id = q0.listing_id
                                  and sm.quantity < q0.quantity and sm.price_minor < sm.quantity * q0.unit_price
                                  and q0.price_minor > floor(((q0.quantity / sm.quantity) * sm.price_minor
                                                              + (q0.quantity % sm.quantity) * q0.unit_price) * 0.97)) then 'saving_too_small_beside_smaller_deal'$n$;
begin
  if (length(v_def) - length(replace(v_def, v_anchor, ''))) / length(v_anchor) <> 1 then
    raise exception 'store_offer_state: smaller-deal clause not found exactly once';
  end if;
  execute replace(v_def, v_anchor, v_anchor || v_add);
end $mig$;
