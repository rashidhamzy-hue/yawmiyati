-- Rollback-only test for 20261208090000_upkeep_and_live_offers_stay.sql.
-- Proves: the store's one free-delivery amount moves in place and stays live (20261230100000_one_offer_system.sql); a refused
-- one is proposed again, and forgets who decided it; the hourly upkeep refuses an unknown action and is not callable by users.
begin;
do $$
declare res jsonb; v_id uuid;
begin
 delete from public.store_offers where store_code = 'sa' and kind = 'free_delivery';
 res := public.brain_offers_save_core('sa', '[{"kind":"free_delivery","price_minor":35000}]');
 if (res->>'saved')::int <> 1 then raise exception 'first save %', res; end if;
 select id into v_id from public.store_offers where store_code = 'sa' and kind = 'free_delivery';
 update public.store_offers set status = 'approved', decided_at = now(), decided_via = 'claude' where id = v_id;

 res := public.brain_offers_save_core('sa', '[{"kind":"free_delivery","price_minor":30000}]');
 if (res->>'saved')::int <> 1 or (select status from public.store_offers where id = v_id) <> 'approved' or (select price_minor from public.store_offers where id = v_id) <> 30000 then
   raise exception 'the live amount did not move in place %', res; end if;

 -- A rejected offer is proposed again at a new threshold, with no trace of the old decision.
 update public.store_offers set status = 'rejected', decided_via = 'rules', price_minor = 35000 where id = v_id;
 res := public.brain_offers_save_core('sa', '[{"kind":"free_delivery","price_minor":30000}]');
 if (res->>'saved')::int <> 1 then raise exception 'rejected offer not re-proposed %', res; end if;
 if (select status from public.store_offers where id = v_id) <> 'proposed' or (select decided_via from public.store_offers where id = v_id) is not null
    or (select price_minor from public.store_offers where id = v_id) <> 30000 then raise exception 're-proposal wrong'; end if;
 -- Same proposal again: nothing changes.
 res := public.brain_offers_save_core('sa', '[{"kind":"free_delivery","price_minor":30000}]');
 if (res->>'saved')::int <> 0 then raise exception 'not idempotent %', res; end if;

 begin perform public.brain_upkeep_kick('anything'); raise exception 'unknown action accepted'; exception when invalid_parameter_value then null; end;
 if has_function_privilege('authenticated', 'public.brain_upkeep_kick(text)', 'execute')
    or has_function_privilege('anon', 'public.brain_offer_replaceable(text, uuid)', 'execute') then raise exception 'privileges'; end if;
end $$;
rollback;
