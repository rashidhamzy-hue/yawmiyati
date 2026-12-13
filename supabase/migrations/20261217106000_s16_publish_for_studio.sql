-- Session 16 (13 Dec 2026): a new pick whose supplier photos all fail the main-picture standard goes to the picture
-- studio, but studio_restore only brings back a product that is ON the store and hidden for its picture. This adds the
-- step between: publish such a page HIDDEN (paused.kind = main_picture), so it is never shown until studio_restore gives
-- it an approved studio picture.
--
-- {"action":"publish_for_studio","store":"ae","run_id":"…","product_ids":[…],"price_check":true,"price_check_pct":40}
-- A listed pick is published hidden only when its page has main_ok false and passes every other condition of
-- brain_claude_publish (no checker issues, no error, a title, a price, nothing for the owner to look at, no price left for
-- review: price_check and price_up are applied first, exactly as for "publish"). Picks held as possible duplicates are
-- not published. The listing is hidden in the same transaction (the public snapshot is rebuilt from marks afterwards,
-- so it never shows). The same "seen" photo list as session 13's hide is recorded.
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.brain_session_control(jsonb)'::regprocedure);
  n := replace(d, $a$  elsif p->>'action' = 'skip_research' then$a$,
    $a$  elsif p->>'action' = 'publish_for_studio' then
    v_run := (p->>'run_id')::uuid;
    if v_ids is null or not exists (select 1 from public.brain_runs where id = v_run and store_code = v_store
                    and (coalesce((summary->'build'->>'session')::boolean, false) or status = 'awaiting_review')) then
      raise exception 'publish_for_studio needs product_ids and a session build of %', v_store using errcode = '22023';
    end if;
    -- price clearing as for "publish"
    if coalesce((p->>'price_check')::boolean, false) then
      update public.brain_product_analysis a
         set decision = a.decision || jsonb_build_object('needs_owner_review', false,
               'reviewed_by_claude', 'No shop found; the price is at most ' || v_pct || '% over Taager''s minimum.'), updated_at = now()
       where a.run_id = v_run and a.store_code = v_store and a.stage = 'selected' and a.owner_decision is null
         and a.product_id = any(v_ids)
         and a.decision->>'needs_owner_review' = 'true' and a.decision->>'positioning' = 'unknown'
         and not (a.decision ? 'possible_duplicate_of')
         and (a.decision->>'price_minor') ~ '^[0-9]+$' and (a.decision->>'taager_minimum_minor') ~ '^[0-9]+$'
         and (a.decision->>'price_minor')::bigint between (a.decision->>'taager_minimum_minor')::bigint
                                                     and ((a.decision->>'taager_minimum_minor')::bigint * (100 + v_pct)) / 100;
      get diagnostics v_cleared = row_count;
    end if;
    update public.brain_product_analysis a set owner_decision = 'approved', decided_by = null, decided_via = 'claude', decided_at = now(), updated_at = now()
     where a.run_id = v_run and a.store_code = v_store and a.stage = 'selected' and a.owner_decision is null
       and a.product_id = any(v_ids)
       and jsonb_typeof(a.content) = 'object' and coalesce(jsonb_array_length(case when jsonb_typeof(a.content->'issues') = 'array' then a.content->'issues' end), 0) = 0
       and a.content->'pictures'->>'main_ok' = 'false'
       and a.content->>'error' is null and btrim(coalesce(a.content->>'title', '')) <> ''
       and jsonb_typeof(a.decision->'price_minor') = 'number'
       and coalesce(a.content->'pictures'->>'needs_owner_look', 'false') <> 'true'
       and coalesce(a.decision->>'needs_owner_review', 'false') <> 'true'
       and not (a.decision ? 'possible_duplicate_of');
    get diagnostics v_n = row_count;
    perform set_config('yawmiyati.claude_publish', v_store, true);
    r := public.brain_publish_approved_core(v_store, v_run);
    perform set_config('yawmiyati.claude_publish', '', true);
    update public.brain_listings b
       set paused = jsonb_build_object('by', 'brain', 'kind', 'main_picture', 'at', now(),
             'reason', 'Session 16: published for the picture studio; no supplier photo meets the main-picture standard. Shown only after studio_restore gives it an approved picture.',
             'seen', coalesce((select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m), '[]'::jsonb)),
           updated_at = now()
     where b.store_code = v_store and b.run_id = v_run and b.paused is null
       and exists (select 1 from public.brain_product_analysis a
                    where (a.run_id, a.store_code, a.product_id, a.variation_id) = (v_run, v_store, b.taager_product_id, b.taager_variant_id)
                      and a.product_id = any(v_ids) and a.content->'pictures'->>'main_ok' = 'false' and a.decided_via = 'claude');
    get diagnostics v_up = row_count;
    update public.brain_runs set status = 'done', finished_at = coalesce(finished_at, now()), updated_at = now()
     where id = v_run and store_code = v_store and status = 'awaiting_review'
       and not exists (select 1 from public.brain_product_analysis where run_id = v_run and stage = 'selected' and owner_decision is null);
    return coalesce(r, '{}'::jsonb) || jsonb_build_object('approved_for_studio', v_n, 'published_hidden', v_up, 'price_checked', v_cleared);
  elsif p->>'action' = 'skip_research' then$a$);
  if n = d or position('publish_for_studio' in n) = 0 then raise exception 'brain_session_control patch did not apply'; end if;
  execute n;
end $patch$;
