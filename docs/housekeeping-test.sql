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
rollback;
