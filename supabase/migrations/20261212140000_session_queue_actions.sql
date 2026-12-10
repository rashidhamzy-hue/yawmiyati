-- Session 11 (10 Dec 2026): a Claude session can clean the owner's approval queue (owner: "What needs you" shows only
-- what he must decide). Two new moves for brain_session_control, sent as control files like start/publish:
--   {"action":"reject","store":"sa","items":[{"run_id":"…","product_id":1,"variation_id":0}],"reason":"…"}
--      A page waiting in a build's queue (any build of the store: session or API) is taken out of the queue for good
--      (owner_decision 'rejected', decided_via 'claude'); the reason is kept in the decision. A build left with nothing
--      waiting is closed, as brain_decide does.
--   {"action":"reword","store":"sa","run_id":"…","product_id":1,"variation_id":0,"content":{…}}
--      A page still waiting (not published) gets new words: only the text the shopper reads is replaced (title,
--      subtitle, description, bullets, specs, in_box, how_to_use, faq, set_pieces, image_alt, benefit_line, seo, tags,
--      upsell_angle); prices, pictures, the checker's issues and the decision are kept. First use: pages written before
--      10 Dec in the feminine address are passed through scripts/session-voice.py and the checker before publishing.
--   "publish" now also takes a build that was not started by a session (the API builds of 6 Dec waiting in the
--   smaller stores' queues). brain_claude_publish keeps every one of its strict conditions.
-- Plus one cleanup of the 10 Dec queues that needs no judgement:
--   * "Retire a product" proposals whose product Taager no longer lists: retired with brain_retire_listing.

create or replace function public.brain_session_control(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_store text := p->>'store'; v_ids bigint[]; v_run uuid; r jsonb; v_target integer; v_cleared integer := 0;
  v_pct integer := least(40, greatest(0, coalesce(case when p->>'price_check_pct' ~ '^[0-9]{1,2}$' then (p->>'price_check_pct')::integer end, 15)));
  v_keys constant text[] := array['title', 'subtitle', 'description', 'bullets', 'specs', 'in_box', 'how_to_use', 'faq', 'set_pieces',
                                  'image_alt', 'benefit_line', 'seo', 'tags', 'upsell_angle'];
  v_new jsonb; v_n integer := 0; i jsonb; v_reason text;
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
    if not exists (select 1 from public.brain_runs where id = v_run and store_code = v_store
                    and (coalesce((summary->'build'->>'session')::boolean, false) or status = 'awaiting_review')) then
      raise exception 'not a session build or a build waiting for review in %', v_store using errcode = '22023';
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
    v_run := (p->>'run_id')::uuid;
    if not exists (select 1 from public.brain_runs where id = v_run and store_code = v_store and (summary->'build'->>'session')::boolean) then
      raise exception 'not a session build of %', v_store using errcode = '22023';
    end if;
    update public.brain_session_requests set answered_at = now(), answer = jsonb_build_object('content', jsonb_build_array(jsonb_build_object(
        'type', 'text', 'text', '{"search_terms":[],"listings":[],"facts":[],"buyer_questions":[],"demand_signals":[],"seasonality":"","risks":[],"summary":"Not researched in this session; shop prices are left to the scheduled research."}')))
     where run_id = v_run and store_code = v_store and kind = 'r' and answered_at is null;
    get diagnostics v_cleared = row_count;
    return jsonb_build_object('research_skipped', v_cleared);
  elsif p->>'action' = 'reject' then
    v_reason := left(coalesce(nullif(btrim(p->>'reason'), ''), 'Taken out of the queue by a Claude session.'), 300);
    if jsonb_typeof(p->'items') <> 'array' then raise exception 'reject needs items' using errcode = '22023'; end if;
    for i in select * from jsonb_array_elements(p->'items') loop
      update public.brain_product_analysis a
         set owner_decision = 'rejected', decided_by = null, decided_via = 'claude', decided_at = now(), updated_at = now(),
             decision = a.decision || jsonb_build_object('rejected_by_claude', coalesce(nullif(btrim(i->>'reason'), ''), v_reason))
       where a.store_code = v_store and a.stage = 'selected' and a.owner_decision is null
         and a.run_id = (i->>'run_id')::uuid and a.product_id = (i->>'product_id')::bigint
         and a.variation_id = coalesce((i->>'variation_id')::bigint, a.variation_id);
      get diagnostics v_cleared = row_count;
      v_n := v_n + v_cleared;
    end loop;
    update public.brain_runs x set status = 'done', finished_at = coalesce(x.finished_at, now()), updated_at = now()
     where x.store_code = v_store and x.status = 'awaiting_review'
       and not exists (select 1 from public.brain_product_analysis a where a.run_id = x.id and a.stage = 'selected' and a.owner_decision is null);
    get diagnostics v_cleared = row_count;
    return jsonb_build_object('rejected', v_n, 'builds_closed', v_cleared);
  elsif p->>'action' = 'reword' then
    if jsonb_typeof(p->'content') <> 'object' then raise exception 'reword needs content' using errcode = '22023'; end if;
    select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into v_new from jsonb_each(p->'content') e(k, v) where k = any(v_keys);
    if btrim(coalesce(v_new->>'title', 'x')) = '' then raise exception 'reword: empty title' using errcode = '22023'; end if;
    update public.brain_product_analysis a
       set content = a.content || v_new || jsonb_build_object('reworded_by_claude', now()), updated_at = now()
     where a.store_code = v_store and a.stage = 'selected' and a.owner_decision is null and jsonb_typeof(a.content) = 'object'
       and a.run_id = (p->>'run_id')::uuid and a.product_id = (p->>'product_id')::bigint
       and a.variation_id = coalesce((p->>'variation_id')::bigint, a.variation_id);
    get diagnostics v_n = row_count;
    return jsonb_build_object('reworded', v_n);
  end if;
  raise exception 'unknown action' using errcode = '22023';
end $$;
revoke all on function public.brain_session_control(jsonb) from public, anon, authenticated;
grant execute on function public.brain_session_control(jsonb) to service_role;

-- The cleanup that needs no judgement (each row re-checked here; a test database without them changes nothing).
do $$
declare p record; l uuid; n_ret integer := 0;
begin
  for p in select d.* from public.brain_daily_proposals d
            join public.brain_listings b on b.store_code = d.store_code and b.listing_id::text = d.ref
           where d.status = 'proposed' and d.kind = 'retire_product'
             and not exists (select 1 from public.taager_catalog c where c.market = d.store_code and c.sku = b.sku and c.orderable)
  loop
    l := p.ref::uuid;
    if not exists (select 1 from public.brain_listings where store_code = p.store_code and listing_id = l and paused->>'kind' = 'retired') then
      perform public.brain_retire_listing(p.store_code, array[l], 'Session 11: Taager no longer lists this product (retire proposal, 10 Dec 2026).');
    end if;
    update public.brain_daily_proposals set status = 'done', decided_at = now() where id = p.id;
    n_ret := n_ret + 1;
  end loop;
  raise notice 's11 queue cleanup: % retirements of products Taager no longer lists', n_ret;
end $$;
