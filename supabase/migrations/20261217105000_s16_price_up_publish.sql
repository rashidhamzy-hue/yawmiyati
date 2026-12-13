-- Session 16 (13 Dec 2026). Owner's decision on the profit floor: keep US$5 in Saudi and US$3 in the other stores, but
-- do not leave a product out only because it earns less than the floor at Taager's minimum price. Price it higher, up
-- to Taager's maximum (where Taager sets one), until it earns the floor; then the market check; publish only if no
-- identical item is cheaper with high confidence.
--
-- The pricing rule (decidePrice) already prices such a product at the lowest price that earns the floor, and the price
-- audit flags anything above Taager's maximum or above the 50% margin without a recorded low-cost reason. What held these
-- products back was the publish step: price_check clears a no-shop price only up to 40% over Taager's minimum.
--
-- New on "publish": "price_up": [{"product_id": 1, "market": "what the session searched and found"}, ...].
-- Each listed pick is cleared for publishing when ALL of these hold:
--   * the price earns the floor (profit_delivered_minor >= the store's floor) and is at or above Taager's minimum;
--   * it is not above Taager's maximum (taager_position is not above_maximum);
--   * its margin is under 70% (owner: never a 70-100% margin);
--   * no shop was found by the build's research (positioning unknown), so the session's own market check decides;
--   * it does not block sales and is not held as a possible duplicate;
--   * the session wrote what its market check found ("market", 10+ characters).
-- The market check is recorded on the decision (market_check) for the ceiling report.
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.brain_session_control(jsonb)'::regprocedure);
  n := replace(d, $a$    v_n := public.brain_run_twin_hold(v_store, v_run);$a$,
    $a$    if jsonb_typeof(p->'price_up') = 'array' then
      update public.brain_product_analysis a
         set decision = a.decision || jsonb_build_object('needs_owner_review', false,
               'reviewed_by_claude', 'Priced up to earn the profit floor (owner, 13 Dec 2026); the session''s market check found no cheaper identical item.',
               'market_check', jsonb_build_object('note', left(u.note, 500), 'at', now())), updated_at = now()
        from (select (x->>'product_id')::bigint as product_id, btrim(x->>'market') as note
                from jsonb_array_elements(p->'price_up') x
               where x->>'product_id' ~ '^[0-9]{1,12}$' and length(btrim(coalesce(x->>'market', ''))) >= 10) u
       where a.run_id = v_run and a.store_code = v_store and a.stage = 'selected' and a.owner_decision is null
         and a.product_id = u.product_id
         and a.decision->>'needs_owner_review' = 'true' and a.decision->>'positioning' = 'unknown'
         and not (a.decision ? 'possible_duplicate_of')
         and coalesce(a.decision->>'price_blocks_sales', 'false') <> 'true'
         and coalesce(a.decision->>'taager_position', 'unknown') in ('within', 'unknown')
         and (a.decision->>'price_minor') ~ '^[0-9]+$' and (a.decision->>'taager_minimum_minor') ~ '^[0-9]+$'
         and (a.decision->>'price_minor')::bigint >= (a.decision->>'taager_minimum_minor')::bigint
         and (a.decision->>'profit_delivered_minor') ~ '^-?[0-9]+$'
         and (a.decision->>'profit_delivered_minor')::bigint
             -- the floor in each store's minor units (markets.ts: perUsd x floor): SA 5 x 3.75 SAR, AE 3 x 3.6725 AED,
             -- OM 3 x 0.3845 OMR (3 digits), EG 3 x 48 EGP, IQ 3 x 1,310 IQD (3 digits)
             >= case v_store when 'sa' then 1875 when 'ae' then 1102 when 'om' then 1154 when 'eg' then 14400 else 3930000 end
         and (a.decision->>'margin_on_price_pct') ~ '^[0-9.]+$' and (a.decision->>'margin_on_price_pct')::numeric < 70;
      get diagnostics v_up = row_count;
    end if;
    v_n := public.brain_run_twin_hold(v_store, v_run);$a$);
  n := replace(n, $a$'held_as_possible_duplicates', v_n);$a$, $a$'held_as_possible_duplicates', v_n, 'priced_up', v_up);$a$);
  n := replace(n, $a$v_new jsonb; v_n integer := 0;$a$, $a$v_new jsonb; v_n integer := 0; v_up integer := 0;$a$);
  if n = d or position('priced_up' in n) = 0 or position('v_up integer' in n) = 0 then raise exception 'brain_session_control patch did not apply'; end if;
  execute n;
end $patch$;
