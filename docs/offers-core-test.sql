-- Rollback-only fixture test for supabase/migrations/20261206110000_offers_core.sql.
-- Proves: the service role's copies read the offer inputs and file proposals without a signed-in owner (the daily
-- loop's path); the owner functions still refuse anyone who is not a member; a proposal filed this way is "proposed",
-- never approved; filing the same proposal again changes nothing; only the service role may call the copies.
begin;
do $$
declare res jsonb; n int;
begin
 perform set_config('request.jwt.claim.sub','',true);
 perform set_config('request.jwt.claims','{}',true);
 begin perform public.brain_offer_inputs('sa'); raise exception 'owner inputs open without a member'; exception when insufficient_privilege then null; end;
 begin perform public.brain_offers_save('sa','[]'); raise exception 'owner save open without a member'; exception when insufficient_privilege then null; end;
 res := public.brain_offer_inputs_core('sa');
 if jsonb_typeof(res->'listings') <> 'array' then raise exception 'inputs %', res; end if;
 delete from public.store_offers where store_code='sa' and kind='free_delivery';
 res := public.brain_offers_save_core('sa', '[{"kind":"free_delivery","price_minor":39900,"meta":{"min_margin_bps":1500}}]');
 if (res->>'saved')::int <> 1 then raise exception 'save %', res; end if;
 if (select status from public.store_offers where store_code='sa' and kind='free_delivery') <> 'proposed' then raise exception 'not proposed'; end if;
 res := public.brain_offers_save_core('sa', '[{"kind":"free_delivery","price_minor":39900,"meta":{"min_margin_bps":1500}}]');
 if (res->>'saved')::int <> 0 then raise exception 'not idempotent %', res; end if;
 if has_function_privilege('authenticated','public.brain_offers_save_core(text,jsonb)','execute')
    or has_function_privilege('anon','public.brain_offer_inputs_core(text)','execute') then raise exception 'core copies are callable by users'; end if;
end $$;
rollback;
