-- Session 20, 23 Dec 2026: the offer rules worked out every offer of the store three times a night, also when nothing had
-- changed (Saudi Arabia: 44 s of the loop's 150 s). The second pass now runs only when an offer waits for a decision, the
-- third only when a pass before it changed one: otherwise they would see exactly what the first pass saw.
do $$
declare
  d text := pg_get_functiondef('public.brain_offers_apply_rules(text)'::regprocedure);
  second_from constant text := $q$  for o in select s.id, s.kind, s.title, s.problem, s.profit_full_minor, s.price_minor from public.store_offer_state(p_store) s where s.status = 'proposed' loop$q$;
  third_from constant text := $q$  -- Second pass (session 13b)$q$;
  the_end constant text := $q$  return jsonb_build_object('enabled', true$q$;
begin
  if position(second_from in d) = 0 or position(third_from in d) < position(second_from in d) or position(the_end in d) < position(third_from in d) then
    raise exception 'brain_offers_apply_rules: the passes were not found';
  end if;
  d := replace(d, second_from, $q$  if exists (select 1 from public.store_offers w where w.store_code = p_store and w.status = 'proposed') then
$q$ || second_from);
  d := replace(d, third_from, $q$  end if;
  if v_ok + v_no + v_off > 0 then
$q$ || third_from);
  d := replace(d, the_end, $q$  end if;
$q$ || the_end);
  execute d;
end $$;

-- Proof on the store that ran out of time.
select public.brain_daily_rerun('sa');
