-- Session 13b (11 Dec 2026): the rules step took off live offers whose numbers broke BEFORE it approved the new
-- proposals of the same night. A product re-priced from 119 to 109 SAR got a new "2 for 189", and its older
-- "3 for 299" then cost more per piece than the smaller deal; it stayed approved with that problem and the price audit
-- flagged it (deal_not_cheaper, offer_problem). The same take-off now runs once more after the approvals.
do $$
declare f regprocedure := 'public.brain_offers_apply_rules(text)'::regprocedure; d text;
  anchor constant text := '  return jsonb_build_object(''enabled'', true, ''via'', v_via,';
  pass constant text := '  -- Second pass (session 13b): an offer just approved can break an older live one (a smaller deal now cheaper per piece).
  for o in select s.id, s.kind, s.title, s.problem, s.price_minor from public.store_offer_state(p_store) s
            where s.status = ''approved'' and s.problem is not null and not (s.problem = any(waits)) loop
    update public.store_offers set status = ''rejected'', decided_by = null, decided_at = now(), decided_via = v_via where store_code = p_store and id = o.id and status = ''approved'';
    insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, ''left_for_owner'', o.id::text, coalesce(o.title, ''''),
      jsonb_build_object(''what'', ''offer_taken_off_by_rules'', ''offer_kind'', o.kind, ''price_minor'', o.price_minor, ''why'', o.problem, ''pass'', 2));
    v_off := v_off + 1;
  end loop;
';
begin
  d := pg_get_functiondef(f);
  if position('Second pass (session 13b)' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, anchor, ''))) / length(anchor) <> 1 then raise exception 's13b: offers rules anchor not found once'; end if;
  execute replace(d, anchor, pass || anchor);
end $$;

-- Today's case, by the same rule.
select public.brain_offers_apply_rules('sa');
