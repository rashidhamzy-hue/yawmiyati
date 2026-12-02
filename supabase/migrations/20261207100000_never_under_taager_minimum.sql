-- 2 Dec 2026: five Saudi prices were approved under Taager's minimum selling price (camping chair 79 < 90, relax chair
-- 179 < 180, double cooker 149 < 150, Afghani cream 149 < 161, hand massager 129 < 135) and put back within minutes.
-- The price step marks such a price "below_minimum" (for the owner to decide after G1), but the repricing step proposed
-- it and the approval only checked our margin floor. Owner rule (29 Nov): never under Taager's minimum until the first
-- test orders prove Taager accepts it ("Taager discounts proven"). Now:
--   * brain_reprice_decide and brain_claude_decide skip a new price under Taager's minimum while that switch is off;
--   * the store check names any product priced under it ("under_taager_minimum").
-- Same day, same family: the DAILY offer step still proposed quantity deals on things bought once ("2 kids'
-- motorbikes for 849", "2 slow juicers", "2 vegetable choppers"). store_daily_offer_state now applies the standing
-- rule to daily quantity offers too: not_bought_several (beauty, fashion, home, organize; one piece <= $60) and a 5%
-- saving (saving_too_small).
-- (economics.ts reprice() also keeps the current price in that case.) Rewritten in place; stops if an anchor is not
-- found exactly once.
do $$
declare
  v text; s text;
  a1 constant text := $a$if p.new_price_minor is null or v_cost is null$a$;
  b1 constant text := $b$if p.new_price_minor is null or v_cost is null or (p.new_price_minor < coalesce(v_floor, 0) and not coalesce(f.taager_discounts_proven, false))$b$;
  a2 constant text := $a$jsonb_build_object('id', p.id, 'problem', 'under_margin_floor')$a$;
  b2 constant text := $b$jsonb_build_object('id', p.id, 'problem', case when p.new_price_minor < coalesce(v_floor, 0) then 'under_taager_minimum' else 'under_margin_floor' end)$b$;
  a3 constant text := $a$      case when p.category is null then 'no_category' end$a$;
  a4 constant text := $a$              when d.price_minor >= d.regular then 'not_cheaper_than_usual'
$a$;
  b4 constant text := $b$              when d.price_minor >= d.regular then 'not_cheaper_than_usual'
              when d.kind = 'quantity' and (coalesce(d.category, '') not in ('beauty', 'fashion', 'home', 'organize')
                   or d.unit_now > 60 * (select sf.per_usd * power(10, st0.minor_digits) from public.store_commerce_facts sf join public.stores st0 on st0.code = sf.store_code where sf.store_code = p_store))
                   then 'not_bought_several'
              when d.kind = 'quantity' and d.price_minor * 100 > d.regular * 95 then 'saving_too_small'
$b$;
  t text;
  b3 constant text := $b$      case when p.category is null then 'no_category' end,
      case when p.floor_minor is not null and p.price_minor < p.floor_minor then 'under_taager_minimum' end$b$;
begin
  v := pg_get_functiondef('public.brain_reprice_decide(text, uuid[], text)'::regprocedure);
  if position(b1 in v) = 0 then
    if (length(v) - length(replace(v, a1, ''))) / length(a1) <> 1 then raise exception 'reprice_decide_anchor'; end if;
    execute replace(v, a1, b1);
  end if;
  v := pg_get_functiondef('public.brain_claude_decide(text, text, uuid[], text, date)'::regprocedure);
  if position(b1 in v) = 0 then
    if (length(v) - length(replace(v, a1, ''))) / length(a1) <> 1 then raise exception 'claude_decide_anchor'; end if;
    if (length(v) - length(replace(v, a2, ''))) / length(a2) <> 1 then raise exception 'claude_decide_label_anchor'; end if;
    execute replace(replace(v, a1, b1), a2, b2);
  end if;
  s := pg_get_functiondef('public.store_check_core(text)'::regprocedure);
  if position('under_taager_minimum' in s) = 0 then
    if (length(s) - length(replace(s, a3, ''))) / length(a3) <> 1 then raise exception 'store_check_anchor'; end if;
    execute replace(s, a3, b3);
  end if;
  t := pg_get_functiondef('public.store_daily_offer_state(text, date, date)'::regprocedure);
  if position('not_bought_several' in t) = 0 then
    if (length(t) - length(replace(t, a4, ''))) / length(a4) <> 1 then raise exception 'daily_state_anchor'; end if;
    execute replace(t, a4, b4);
  end if;
end $$;
