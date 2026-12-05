-- 5 Dec 2026: the brain sees when each product's usual price started, so a one-day price cut is proposed only where
-- the usual price held a full day before the offer's day: only then may the card show it crossed out (the rule in
-- store_daily_offer_state). On 5 Dec all 12 cuts sat on prices set the day before, and the cards could show nothing
-- but «سعر اليوم».
do $patch$
declare f text; d text; n text;
begin
  foreach f in array array['public.brain_daily_offer_inputs(text)', 'public.brain_daily_offer_inputs_day(text,date)'] loop
    d := pg_get_functiondef(f::regprocedure);
    n := replace(d, $a$'last_offered', (select max(p.offer_day)$a$, $a$'price_since', c.price_since, 'last_offered', (select max(p.offer_day)$a$);
    if n = d then raise exception '% patch did not apply', f; end if;
    execute n;
  end loop;
end $patch$;
