-- Session 16 (13 Dec 2026), fix to publish_for_studio (20261217106000):
-- 1. It refused every pick it exists for: the build sets content.pictures.needs_owner_look = not main_ok
--    (bundles.ts orderPictures), so a pick with main_ok false always has needs_owner_look true. For these picks the
--    studio IS the look: the product is published hidden and shown only after studio_restore records a picture the
--    session approved at full size. The condition is dropped for publish_for_studio only.
-- 2. It runs the duplicate hold first (brain_run_twin_hold), exactly as "publish" does, so a look-alike pick is never
--    published hidden and later restored beside its twin.
-- 3. It accepts "price_up" (owner, 13 Dec 2026) with the same conditions as "publish": floor earned, at or over Taager's
--    minimum, not above Taager's maximum, margin under 70%, no shop found, not blocking sales, not a possible duplicate,
--    and the session's market check written (10+ characters, kept as market_check).
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.brain_session_control(jsonb)'::regprocedure);
  -- 1. drop the owner-look condition inside the publish_for_studio branch only (its approval block is the only one
  --    that also requires main_ok = 'false')
  n := replace(d, $a$       and a.content->'pictures'->>'main_ok' = 'false'
       and a.content->>'error' is null and btrim(coalesce(a.content->>'title', '')) <> ''
       and jsonb_typeof(a.decision->'price_minor') = 'number'
       and coalesce(a.content->'pictures'->>'needs_owner_look', 'false') <> 'true'$a$,
    $a$       and a.content->'pictures'->>'main_ok' = 'false'
       and a.content->>'error' is null and btrim(coalesce(a.content->>'title', '')) <> ''
       and jsonb_typeof(a.decision->'price_minor') = 'number'$a$);
  -- 2 and 3. before the price check of publish_for_studio
  n := replace(n, $a$      raise exception 'publish_for_studio needs product_ids and a session build of %', v_store using errcode = '22023';
    end if;$a$,
    $a$      raise exception 'publish_for_studio needs product_ids and a session build of %', v_store using errcode = '22023';
    end if;
    if jsonb_typeof(p->'price_up') = 'array' then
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
             >= case v_store when 'sa' then 1875 when 'ae' then 1102 when 'om' then 1154 when 'eg' then 14400 else 3930000 end
         and (a.decision->>'margin_on_price_pct') ~ '^[0-9.]+$' and (a.decision->>'margin_on_price_pct')::numeric < 70;
      get diagnostics v_studio_up = row_count;
    end if;
    v_studio_twins := public.brain_run_twin_hold(v_store, v_run);$a$);
  n := replace(n, $a$jsonb_build_object('approved_for_studio', v_n, 'published_hidden', v_up, 'price_checked', v_cleared);$a$,
    $a$jsonb_build_object('approved_for_studio', v_n, 'published_hidden', v_up, 'price_checked', v_cleared,
                                         'priced_up', v_studio_up, 'held_as_possible_duplicates', v_studio_twins);$a$);
  n := replace(n, $a$v_up integer := 0;$a$, $a$v_up integer := 0; v_studio_up integer := 0; v_studio_twins integer := 0;$a$);
  if n = d or position('v_studio_twins := public.brain_run_twin_hold' in n) = 0 or position('v_studio_up integer' in n) = 0
     or position($a$'priced_up', v_studio_up$a$ in n) = 0 then
    raise exception 'brain_session_control patch did not apply';
  end if;
  execute n;
end $patch$;
