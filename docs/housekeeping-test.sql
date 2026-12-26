begin;
-- brain_housekeeping(): repeated "left out" rows, prompts of finished builds; everything else stays.
do $$ declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); r jsonb; begin
  insert into public.brain_runs(id, store_code, stage, status, summary, updated_at) values
    (a, 'sa', 'review', 'done', '{}', now() - interval '3 days'), (b, 'sa', 'review', 'awaiting_review', '{}', now() - interval '2 days'),
    (c, 'sa', 'research', 'running', '{}', now());
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, reasons, cost_microusd, owner_decision, updated_at) values
    (a, 'sa', 990001, 0, 't', 'simple', 'excluded', '["spread≈$8.00 at Taager minimum", "not_in_this_batch"]', 0, null, now() - interval '3 days'),  -- repeat: goes
    (b, 'sa', 990001, 0, 't', 'simple', 'excluded', '["spread≈$7.00 at Taager minimum", "not_in_this_batch"]', 0, null, now() - interval '2 days'),  -- newest of the verdict: stays
    (a, 'sa', 990002, 0, 't', 'simple', 'excluded', '["out_of_stock"]', 0, null, now() - interval '3 days'),                                          -- another verdict: stays
    (b, 'sa', 990002, 0, 't', 'simple', 'excluded', '["not_for_audience:car"]', 0, null, now() - interval '2 days'),
    (a, 'sa', 990003, 0, 't', 'simple', 'excluded', '["no_lead_photo"]', 5, null, now() - interval '3 days'),                                         -- paid for: stays
    (b, 'sa', 990003, 0, 't', 'simple', 'excluded', '["no_lead_photo"]', 0, null, now() - interval '2 days'),
    (a, 'sa', 990004, 0, 't', 'simple', 'selected', '["x"]', 0, 'approved', now() - interval '3 days'),                                               -- another stage: stays
    (b, 'sa', 990004, 0, 't', 'simple', 'selected', '["x"]', 0, null, now() - interval '2 days'),
    (b, 'sa', 990005, 0, 't', 'simple', 'excluded', '["out_of_stock"]', 0, null, now() - interval '2 days'),                                          -- repeat of an open build's row: goes
    (c, 'sa', 990005, 0, 't', 'simple', 'excluded', '["out_of_stock"]', 0, null, now()),
    (c, 'sa', 990001, 0, 't', 'simple', 'killed', '["kill:x"]', 0, null, now());
  insert into public.brain_session_requests(batch_id, run_id, store_code, custom_id, kind, params, answer, answered_at) values
    ('session_' || a, a, 'sa', 'c_1_0', 'c', '{"system":"x"}', '{"content":[]}', now()),
    ('session_' || a, a, 'sa', 'c_2_0', 'c', '{"system":"x"}', null, null),
    ('session_' || c, c, 'sa', 'c_1_0', 'c', '{"system":"x"}', '{"content":[]}', now());
  r := public.brain_housekeeping();
  assert (r->>'repeated_rows')::int = 2, 'two repeats: ' || r::text;
  assert (r->>'prompts')::int = 1, 'one prompt: ' || r::text;
  assert (select array_agg(run_id = b) = array[true] from public.brain_product_analysis where product_id = 990001 and stage = 'excluded'), 'newest kept';
  assert (select count(*) from public.brain_product_analysis where product_id = 990002) = 2, 'different verdicts kept';
  assert (select count(*) from public.brain_product_analysis where product_id = 990003) = 2, 'paid row kept';
  assert (select count(*) from public.brain_product_analysis where product_id = 990004) = 2, 'selected rows kept';
  assert (select count(*) from public.brain_product_analysis where run_id = c) = 2, 'open build untouched';
  assert (select params = '{}' and answer = '{"content":[]}' from public.brain_session_requests where run_id = a and custom_id = 'c_1_0'), 'answer kept, prompt emptied';
  assert (select params <> '{}' from public.brain_session_requests where run_id = a and custom_id = 'c_2_0'), 'unanswered prompt kept';
  assert (select params <> '{}' from public.brain_session_requests where run_id = c), 'open build prompt kept';
  r := public.brain_housekeeping();
  assert (r->>'repeated_rows')::int = 0 and (r->>'prompts')::int = 0, 'second run finds nothing';
  assert not has_function_privilege('anon', 'public.brain_housekeeping()', 'execute'), 'not for visitors';
end $$;
-- 26 Dec 2026: old shortlists, the figures of products left out, old audits. Reports read stage, reasons and the newest row: all stay.
do $$ declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); r jsonb; t timestamptz := now() - interval '3 days'; begin
  insert into public.brain_runs(id, store_code, stage, status, summary, created_at, updated_at) values
    (a, 'om', 'review', 'failed', '{}', now() - interval '3 days', now() - interval '3 days'), (b, 'om', 'review', 'done', '{}', now() + interval '1 minute', now() - interval '1 day');
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, reasons, economics, decision, cost_microusd, updated_at) values
    (a, 'om', 990101, 0, 't', 'simple', 'shortlisted', '[]', '{"cost_minor": 1}', null, 0, t),                              -- a newer row exists: goes
    (b, 'om', 990101, 0, 't', 'simple', 'excluded', '["out_of_stock"]', '{"cost_minor": 1}', null, 0, now() - interval '1 day'), -- newest build of the store: keeps its figures
    (a, 'om', 990102, 0, 't', 'simple', 'shortlisted', '[]', '{"cost_minor": 1}', null, 0, t),                              -- the only row: stays
    (a, 'om', 990103, 0, 't', 'simple', 'excluded', '["not_in_this_batch"]', '{"cost_minor": 1}', null, 0, t),              -- figures emptied, row stays
    (a, 'om', 990104, 0, 't', 'simple', 'excluded', '["no_lead_photo"]', '{"cost_minor": 1}', null, 7, t),                  -- paid for: untouched
    (a, 'om', 990105, 0, 't', 'simple', 'selected', '[]', '{"cost_minor": 1}', '{"price_minor": 5}', 0, t);                 -- chosen: untouched
  insert into public.price_audit_runs(store_code, audited_at, products, flagged, result)
    select 'om', now() - make_interval(days => d), 9, 1, '{"rows": [{"x": 1}], "counts": {"y": 2}}' from generate_series(1, 4) d;
  r := public.brain_housekeeping();
  assert (r->>'old_shortlists')::int = 1, 'one old shortlist: ' || r::text;
  assert (select count(*) from public.brain_product_analysis where product_id = 990102) = 1, 'the only row of a product stays';
  assert (select economics <> '{}' from public.brain_product_analysis where product_id = 990101), 'newest build keeps its figures';
  assert (select economics = '{}' and reasons = '["not_in_this_batch"]' and updated_at = t from public.brain_product_analysis where product_id = 990103), 'figures emptied; verdict and date kept';
  assert (select bool_and(economics <> '{}') from public.brain_product_analysis where product_id in (990104, 990105)), 'paid for and chosen rows untouched';
  assert (select array_agg(jsonb_array_length(result->'rows') order by audited_at desc) from public.price_audit_runs where store_code = 'om' and audited_at < now()) = array[1, 1, 0, 0], 'two newest audits whole';
  assert (select bool_and(result->'counts' = '{"y": 2}' and products = 9 and flagged = 1) from public.price_audit_runs where store_code = 'om'), 'audit counts kept';
  r := public.brain_housekeeping();
  assert (r->>'old_shortlists')::int = 0 and (r->>'left_out_figures')::int = 0 and (r->>'audits_trimmed')::int = 0, 'second run finds nothing: ' || r::text;
end $$;
rollback;
