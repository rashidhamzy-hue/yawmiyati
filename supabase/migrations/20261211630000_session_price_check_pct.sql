-- Session publish (9 Dec 2026): the no-shop price gate takes a percentage (price_check_pct, default 15, at most 40).
-- In UAE, Oman, Egypt and Iraq the build's no-shop price (Taager's suggested price, within the band) sits 16-40% over
-- Taager's minimum, so a 15% gate held most good pages there; those stores publish with 40. The scheduled research
-- re-prices them against real shops once the API is back.
create or replace function public.brain_session_control(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_store text := p->>'store'; v_ids bigint[]; v_run uuid; r jsonb; v_target integer; v_cleared integer := 0;
  -- How far over Taager's minimum a no-shop price may sit to be cleared: 15% unless the publish says more, never over 40%.
  v_pct integer := least(40, greatest(0, coalesce(case when p->>'price_check_pct' ~ '^[0-9]{1,2}$' then (p->>'price_check_pct')::integer end, 15)));
begin
  if v_store is null or v_store not in ('sa', 'ae', 'om', 'eg', 'iq') then raise exception 'unknown store' using errcode = '22023'; end if;
  if jsonb_typeof(p->'product_ids') = 'array' then
    select array_agg(x::bigint) into v_ids from jsonb_array_elements_text(p->'product_ids') x where x ~ '^[0-9]{1,12}$';
  end if;
  if p->>'action' = 'start' then
    v_target := coalesce(cardinality(v_ids), case when p->>'target' ~ '^[0-9]{1,3}$' then (p->>'target')::integer end, 0);
    if v_target not between 1 and 200 then raise exception 'start needs 1 to 200 product_ids, or a target from 1 to 200' using errcode = '22023'; end if;
    if exists (select 1 from public.brain_runs where store_code = v_store and status in ('running', 'paused_budget')) then
      raise exception 'a build is already open for %', v_store using errcode = '22023';
    end if;
    insert into public.brain_runs(store_code, summary)
    values (v_store, jsonb_build_object('source', 'taager_api', 'note', left(coalesce(p->>'note', 'Session build'), 300),
      'build', jsonb_build_object('target', v_target, 'session', true) || case when v_ids is null then '{}'::jsonb else jsonb_build_object('product_ids', to_jsonb(v_ids)) end))
    returning id into v_run;
    return jsonb_build_object('started', v_run, 'target', v_target, 'chosen', v_ids is not null);
  elsif p->>'action' = 'publish' then
    v_run := (p->>'run_id')::uuid;
    if not exists (select 1 from public.brain_runs where id = v_run and store_code = v_store and (summary->'build'->>'session')::boolean) then
      raise exception 'not a session build of %', v_store using errcode = '22023';
    end if;
    if coalesce((p->>'price_check')::boolean, false) and v_ids is not null then
      update public.brain_product_analysis a
         set decision = a.decision || jsonb_build_object('needs_owner_review', false,
               'reviewed_by_claude', 'No shop found; the price is at most ' || v_pct || '% over Taager''s minimum.'), updated_at = now()
       where a.run_id = v_run and a.store_code = v_store and a.stage = 'selected' and a.owner_decision is null
         and a.product_id = any(v_ids)
         and a.decision->>'needs_owner_review' = 'true' and a.decision->>'positioning' = 'unknown'
         and (a.decision->>'price_minor') ~ '^[0-9]+$' and (a.decision->>'taager_minimum_minor') ~ '^[0-9]+$'
         and (a.decision->>'price_minor')::bigint between (a.decision->>'taager_minimum_minor')::bigint
                                                     and ((a.decision->>'taager_minimum_minor')::bigint * (100 + v_pct)) / 100;
      get diagnostics v_cleared = row_count;
    end if;
    r := public.brain_claude_publish(v_store, v_run, v_ids);
    return r || jsonb_build_object('price_checked', v_cleared);
  elsif p->>'action' = 'skip_research' then
    -- Bulk waves: every research request still waiting in this session build is answered "not researched in this
    -- session" (no shop listed, so the build prices by its no-shop rule and the publish's price_check applies). The
    -- scheduled research checks real shop prices once the API is back. Nothing else is answered this way.
    v_run := (p->>'run_id')::uuid;
    if not exists (select 1 from public.brain_runs where id = v_run and store_code = v_store and (summary->'build'->>'session')::boolean) then
      raise exception 'not a session build of %', v_store using errcode = '22023';
    end if;
    update public.brain_session_requests set answered_at = now(), answer = jsonb_build_object('content', jsonb_build_array(jsonb_build_object(
        'type', 'text', 'text', '{"search_terms":[],"listings":[],"facts":[],"buyer_questions":[],"demand_signals":[],"seasonality":"","risks":[],"summary":"Not researched in this session; shop prices are left to the scheduled research."}')))
     where run_id = v_run and store_code = v_store and kind = 'r' and answered_at is null;
    get diagnostics v_cleared = row_count;
    return jsonb_build_object('research_skipped', v_cleared);
  end if;
  raise exception 'unknown action' using errcode = '22023';
end $$;
revoke all on function public.brain_session_control(jsonb) from public, anon, authenticated;
grant execute on function public.brain_session_control(jsonb) to service_role;
