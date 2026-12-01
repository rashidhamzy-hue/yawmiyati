-- 1 Dec 2026: no standing offer (quantity deal, set, free-delivery rule, delivery included, sale) had been proposed since
-- the owner page moved to "approve = publish" (#238): the proposer only ran in the browser after the OLD publish button.
-- The daily loop now proposes them every morning on the server. It needs the two owner-only functions without the
-- membership check, for the service role only: `_core` copies made from their own definitions, so the logic stays one.
-- Proposals only: every offer still waits for the owner's approval, and every read still re-checks it.
do $$
declare
  v_member constant text := $q$  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
$q$;
  v_def text;
begin
  foreach v_def in array array[
    pg_get_functiondef('public.brain_offer_inputs(text)'::regprocedure),
    pg_get_functiondef('public.brain_offers_save(text, jsonb)'::regprocedure)] loop
    if (length(v_def) - length(replace(v_def, v_member, ''))) / length(v_member) <> 1 then
      raise exception 'membership_check_not_found_exactly_once';
    end if;
    v_def := replace(v_def, v_member, '');
    v_def := regexp_replace(v_def, 'FUNCTION public\.(brain_offer_inputs|brain_offers_save)\(', 'FUNCTION public.\1_core(');
    execute v_def;
  end loop;
end $$;

revoke all on function public.brain_offer_inputs_core(text), public.brain_offers_save_core(text, jsonb) from public, anon, authenticated;
grant execute on function public.brain_offer_inputs_core(text), public.brain_offers_save_core(text, jsonb) to service_role;
