-- Session 16: "publish_for_studio" now honours "not_duplicates" as "publish" does (s13 twin check).
-- Before, a studio pick that a session had looked at beside the product it resembles, and found different, stayed held
-- as a possible duplicate, because only the "publish" branch cleared the hold.
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.brain_session_control(jsonb)'::regprocedure);
  if position('v_studio_twins := public.brain_run_twin_hold(v_store, v_run);' in d) = 0 then
    raise exception 'publish_for_studio twin hold not found';
  end if;
  if position('-- studio not_duplicates' in d) > 0 then return; end if;
  n := replace(d, $a$    v_studio_twins := public.brain_run_twin_hold(v_store, v_run);$a$,
    $a$    -- studio not_duplicates
    if jsonb_typeof(p->'not_duplicates') = 'array' then
      update public.brain_product_analysis a
         set decision = (a.decision - 'possible_duplicate_of') || jsonb_build_object('not_a_duplicate', 'Looked at side by side by a Claude session.')
                        || case when a.decision ? 'possible_duplicate_of' then jsonb_build_object('needs_owner_review', false) else '{}'::jsonb end,
             updated_at = now()
       where a.run_id = v_run and a.store_code = v_store and a.stage = 'selected' and a.owner_decision is null
         and a.product_id::text in (select x from jsonb_array_elements_text(p->'not_duplicates') x);
    end if;
    v_studio_twins := public.brain_run_twin_hold(v_store, v_run);$a$);
  if n = d then raise exception 'publish_for_studio not_duplicates patch did not apply'; end if;
  execute n;
end $patch$;
