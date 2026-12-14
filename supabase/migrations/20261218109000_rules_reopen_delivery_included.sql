-- A delivery-included offer the rules took off comes back when its product is priced with delivery again (14 Dec 2026).
-- Saudi's wall laundry basket: on 13 Dec the rules approved "delivery included" at 129 SAR. At 06:01 a re-price set
-- the price without delivery (a Souq Waffar price), so the rules took the offer off (price_not_set_with_delivery).
-- On 14 Dec, with Souq Waffar no longer a market check, the re-price set it back to "delivery included" at the same
-- 129 SAR. But brain_offers_save_core reopened a decided offer only when its price changed, so the offer stayed off
-- and the price audit flagged the product (delivery_flag_mismatch).
-- Now a proposal also reopens an offer the rules (or the autopilot) refused or took off. One the owner refused
-- (decided_by set, or decided_via 'owner') stays refused unless its price changes, as before.

do $mig$
declare
  v_def text := pg_get_functiondef('public.brain_offers_save_core(text, jsonb)'::regprocedure);
  v_old text := $o$where not (public.store_offers.id = any(v_keep)) and (public.store_offers.price_minor <> excluded.price_minor);
    else
      raise exception 'invalid_kind'$o$;
  v_new text := $n$where not (public.store_offers.id = any(v_keep)) and (public.store_offers.price_minor <> excluded.price_minor
          or (public.store_offers.status = 'rejected' and public.store_offers.decided_by is null
              and public.store_offers.decided_via in ('rules', 'autopilot')));
    else
      raise exception 'invalid_kind'$n$;
begin
  if position(v_old in v_def) = 0 then raise exception 'brain_offers_save_core: delivery_included clause not found'; end if;
  execute replace(v_def, v_old, v_new);
end $mig$;

revoke all on function public.brain_offers_save_core(text, jsonb) from public, anon, authenticated;
grant execute on function public.brain_offers_save_core(text, jsonb) to service_role;
