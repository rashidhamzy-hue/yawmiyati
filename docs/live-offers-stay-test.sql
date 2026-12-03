-- Rollback-only test for 20261208090000_upkeep_and_live_offers_stay.sql.
-- Proves: an approved offer with no problem is not put back to "proposed" by a new proposal (free delivery stayed off
-- on 3 Dec); a proposed or rejected offer is still replaced, and forgets who decided it; the hourly upkeep refuses an
-- unknown action and is not callable by users.
begin;
do $$
declare res jsonb; v_id uuid; v_problem text;
begin
 delete from public.store_offers where store_code = 'sa' and kind = 'free_delivery';
 res := public.brain_offers_save_core('sa', '[{"kind":"free_delivery","price_minor":35000,"meta":{"min_margin_bps":1500}}]');
 if (res->>'saved')::int <> 1 then raise exception 'first save %', res; end if;
 select id into v_id from public.store_offers where store_code = 'sa' and kind = 'free_delivery';
 update public.store_offers set status = 'approved', decided_at = now(), decided_via = 'claude' where id = v_id;
 select problem into v_problem from public.store_offer_state('sa') where id = v_id;

 res := public.brain_offers_save_core('sa', '[{"kind":"free_delivery","price_minor":30000,"meta":{"min_margin_bps":1557}}]');
 if v_problem is null or v_problem = 'not_started' then
   -- Safe and live: the new threshold does not switch it off.
   if (res->>'saved')::int <> 0 then raise exception 'approved safe offer replaced %', res; end if;
   if (select status from public.store_offers where id = v_id) <> 'approved' or (select price_minor from public.store_offers where id = v_id) <> 35000 then
     raise exception 'approved safe offer changed'; end if;
 else
   -- Approved but no longer safe: the proposal replaces it.
   if (select status from public.store_offers where id = v_id) <> 'proposed' then raise exception 'unsafe approved offer kept (%)', v_problem; end if;
 end if;

 -- A rejected offer is proposed again at a new threshold, with no trace of the old decision.
 update public.store_offers set status = 'rejected', decided_via = 'claude', price_minor = 35000 where id = v_id;
 res := public.brain_offers_save_core('sa', '[{"kind":"free_delivery","price_minor":30000,"meta":{"min_margin_bps":1557}}]');
 if (res->>'saved')::int <> 1 then raise exception 'rejected offer not re-proposed %', res; end if;
 if (select status from public.store_offers where id = v_id) <> 'proposed' or (select decided_via from public.store_offers where id = v_id) is not null
    or (select price_minor from public.store_offers where id = v_id) <> 30000 then raise exception 're-proposal wrong'; end if;
 -- Same proposal again: nothing changes.
 res := public.brain_offers_save_core('sa', '[{"kind":"free_delivery","price_minor":30000,"meta":{"min_margin_bps":1557}}]');
 if (res->>'saved')::int <> 0 then raise exception 'not idempotent %', res; end if;

 begin perform public.brain_upkeep_kick('anything'); raise exception 'unknown action accepted'; exception when invalid_parameter_value then null; end;
 if has_function_privilege('authenticated', 'public.brain_upkeep_kick(text)', 'execute')
    or has_function_privilege('anon', 'public.brain_offer_replaceable(text, uuid)', 'execute') then raise exception 'privileges'; end if;
end $$;
rollback;
