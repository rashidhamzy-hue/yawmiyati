begin;
do $$ declare r uuid := gen_random_uuid(); b text := 'session_' || gen_random_uuid()::text; ok boolean; refused boolean := false; begin
  insert into public.brain_runs(id, store_code, stage, status, summary) values (r, 'sa', 'research', 'running', '{"build":{"target":1,"session":true}}');
  insert into public.brain_session_requests(batch_id, run_id, store_code, custom_id, kind, params) values (b, r, 'sa', 'r_1_0', 'r', '{"system":"x"}');
  -- a malformed answer is refused and writes nothing
  begin perform public.brain_session_answer(b, 'r_1_0', '{"text":"no content"}'); exception when invalid_parameter_value then refused := true; end;
  assert refused, 'malformed answer refused';
  assert (select answered_at is null from public.brain_session_requests where batch_id = b), 'nothing written';
  ok := public.brain_session_answer(b, 'r_1_0', '{"content":[{"type":"text","text":"{}"}]}');
  assert ok, 'answered';
  -- a second answer changes nothing
  assert not public.brain_session_answer(b, 'r_1_0', '{"refused":"late"}'), 'answered once';
  assert (select answer->'content'->0->>'text' = '{}' from public.brain_session_requests where batch_id = b), 'first answer kept';
  assert not public.brain_session_answer(b, 'c_9_0', '{"refused":"x"}'), 'unknown request';
  -- a bad batch id never enters
  refused := false;
  begin insert into public.brain_session_requests(batch_id, run_id, store_code, custom_id, kind, params) values ('msgbatch_1', r, 'sa', 'r_2_0', 'r', '{}'); exception when check_violation then refused := true; end;
  assert refused, 'batch id checked';
end $$;
do $$ declare r jsonb; v uuid; refused boolean := false; begin
  r := public.brain_session_control('{"action":"start","store":"ae","product_ids":[11,12],"note":"wave 1"}');
  v := (r->>'started')::uuid;
  assert (select summary->'build'->>'session' = 'true' and summary->>'source' = 'taager_api' and summary->'build'->>'target' = '2' and status = 'running' and stage = 'ingest' from public.brain_runs where id = v), 'session build started';
  begin perform public.brain_session_control('{"action":"start","store":"ae","product_ids":[13]}'); exception when invalid_parameter_value then refused := true; end;
  assert refused, 'one open build per store';
  refused := false;
  begin perform public.brain_session_control('{"action":"start","store":"om","product_ids":[]}'); exception when invalid_parameter_value then refused := true; end;
  assert refused, 'needs products or a target';
  r := public.brain_session_control('{"action":"start","store":"om","target":120}');
  assert (select summary->'build'->>'target' = '120' and not (summary->'build' ? 'product_ids') from public.brain_runs where id = (r->>'started')::uuid), 'rules pick';
  refused := false;
  begin perform public.brain_session_control(jsonb_build_object('action','publish','store','sa','run_id',v)); exception when invalid_parameter_value then refused := true; end;
  assert refused, 'publish only a session build of the same store';
end $$;
-- price check: an unknown-positioning price at most 15% over Taager's minimum is cleared; a dearer one is not
do $$ declare v uuid := gen_random_uuid(); r jsonb; begin
  insert into public.brain_runs(id, store_code, stage, status, summary) values (v, 'iq', 'review', 'awaiting_review', '{"build":{"target":2,"session":true}}');
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, decision, content)
  values (v, 'iq', 901, 0, 'a', 'simple', 'selected', '{"price_minor":1150,"taager_minimum_minor":1000,"positioning":"unknown","needs_owner_review":true}', '{"title":"x","issues":[]}'),
         (v, 'iq', 902, 0, 'b', 'simple', 'selected', '{"price_minor":1160,"taager_minimum_minor":1000,"positioning":"unknown","needs_owner_review":true}', '{"title":"y","issues":[]}');
  r := public.brain_session_control(jsonb_build_object('action','publish','store','iq','run_id',v,'product_ids',jsonb_build_array(901,902),'price_check',true));
  assert (r->>'price_checked')::int = 1, 'one cleared: ' || r::text;
  assert (select decision->>'needs_owner_review' = 'false' and decision ? 'reviewed_by_claude' from public.brain_product_analysis where run_id = v and product_id = 901), '901 cleared';
  assert (select decision->>'needs_owner_review' = 'true' from public.brain_product_analysis where run_id = v and product_id = 902), '902 held';
  r := public.brain_session_control(jsonb_build_object('action','publish','store','iq','run_id',v,'product_ids',jsonb_build_array(902),'price_check',true,'price_check_pct',40));
  assert (r->>'price_checked')::int = 1, '902 cleared at 40%: ' || r::text;
end $$;
-- price_up (owner, 13 Dec 2026): a pick priced up to earn the floor is cleared only with a market check written, under
-- Taager's maximum, under a 70% margin, earning the floor, and not held as a possible duplicate
do $$ declare v uuid := gen_random_uuid(); r jsonb; begin
  insert into public.brain_runs(id, store_code, stage, status, summary) values (v, 'ae', 'review', 'awaiting_review', '{"build":{"target":6,"session":true}}');
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, decision, content)
  select v, 'ae', id, 0, 't' || id, 'simple', 'selected', d::jsonb, '{"title":"x","issues":[]}'::jsonb from (values
    (911, '{"price_minor":3900,"taager_minimum_minor":2500,"positioning":"unknown","needs_owner_review":true,"taager_position":"within","profit_delivered_minor":1150,"margin_on_price_pct":29.5}'),
    (912, '{"price_minor":3900,"taager_minimum_minor":2500,"positioning":"unknown","needs_owner_review":true,"taager_position":"above_maximum","profit_delivered_minor":1150,"margin_on_price_pct":29.5}'),
    (913, '{"price_minor":2900,"taager_minimum_minor":2500,"positioning":"unknown","needs_owner_review":true,"taager_position":"within","profit_delivered_minor":2050,"margin_on_price_pct":70.7}'),
    (914, '{"price_minor":3900,"taager_minimum_minor":2500,"positioning":"unknown","needs_owner_review":true,"taager_position":"within","profit_delivered_minor":900,"margin_on_price_pct":23.1}'),
    (915, '{"price_minor":3900,"taager_minimum_minor":2500,"positioning":"unknown","needs_owner_review":true,"taager_position":"within","profit_delivered_minor":1150,"margin_on_price_pct":29.5,"possible_duplicate_of":"abc"}'),
    (916, '{"price_minor":3900,"taager_minimum_minor":2500,"positioning":"unknown","needs_owner_review":true,"taager_position":"within","profit_delivered_minor":1150,"margin_on_price_pct":29.5}')) t(id, d);
  r := public.brain_session_control(jsonb_build_object('action','publish','store','ae','run_id',v,'product_ids',jsonb_build_array(911,912,913,914,915,916),
    'price_up', jsonb_build_array(
      jsonb_build_object('product_id',911,'market','Amazon.ae, Noon: no identical item'),
      jsonb_build_object('product_id',912,'market','Amazon.ae, Noon: no identical item'),
      jsonb_build_object('product_id',913,'market','Amazon.ae, Noon: no identical item'),
      jsonb_build_object('product_id',914,'market','Amazon.ae, Noon: no identical item'),
      jsonb_build_object('product_id',915,'market','Amazon.ae, Noon: no identical item'),
      jsonb_build_object('product_id',916,'market','none'))));
  assert (r->>'priced_up')::int = 1, 'only 911 cleared: ' || r::text;
  assert (select decision->>'needs_owner_review' = 'false' and decision->'market_check'->>'note' like 'Amazon.ae%' from public.brain_product_analysis where run_id = v and product_id = 911), '911 cleared with its market check';
  assert (select bool_and(decision->>'needs_owner_review' = 'true') from public.brain_product_analysis where run_id = v and product_id in (912,913,914,915,916)), 'the others held';
end $$;
-- publish_for_studio (session 16): only a pick whose photos all fail the main-picture standard is approved, to be published hidden
do $$ declare v uuid := gen_random_uuid(); r jsonb; begin
  insert into public.brain_runs(id, store_code, stage, status, summary) values (v, 'om', 'review', 'awaiting_review', '{"build":{"target":2,"session":true}}');
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, decision, content)
  values (v, 'om', 931, 0, 'a', 'simple', 'selected', '{"price_minor":5900,"taager_minimum_minor":5000,"positioning":"unknown","needs_owner_review":true}', '{"title":"x","issues":[],"pictures":{"main_ok":false,"needs_owner_look":true}}'),
         (v, 'om', 932, 0, 'b', 'simple', 'selected', '{"price_minor":5900,"taager_minimum_minor":5000,"positioning":"unknown","needs_owner_review":true}', '{"title":"y","issues":[],"pictures":{"main_ok":true}}'),
         -- priced up to the floor (8000 > 140% of 5000): cleared only by price_up with a market check
         (v, 'om', 933, 0, 'c', 'simple', 'selected', '{"price_minor":8000,"taager_minimum_minor":5000,"positioning":"unknown","needs_owner_review":true,"taager_position":"within","profit_delivered_minor":1300,"margin_on_price_pct":30}', '{"title":"z","issues":[],"pictures":{"main_ok":false,"needs_owner_look":true}}'),
         (v, 'om', 934, 0, 'd', 'simple', 'selected', '{"price_minor":8000,"taager_minimum_minor":5000,"positioning":"unknown","needs_owner_review":true,"taager_position":"within","profit_delivered_minor":1300,"margin_on_price_pct":30}', '{"title":"w","issues":[],"pictures":{"main_ok":false,"needs_owner_look":true}}');
  r := public.brain_session_control(jsonb_build_object('action','publish_for_studio','store','om','run_id',v,'product_ids',jsonb_build_array(931,932,933,934),'price_check',true,'price_check_pct',40,
    'price_up', jsonb_build_array(jsonb_build_object('product_id',933,'market','local shops in Oman: no identical item'))));
  assert (r->>'approved_for_studio')::int = 2, 'the main_ok false picks, the one without a market check held: ' || r::text;
  assert (r->>'priced_up')::int = 1, 'price_up applied: ' || r::text;
  assert (select owner_decision = 'approved' and decision->'market_check'->>'note' like 'local shops%' from public.brain_product_analysis where run_id = v and product_id = 933), '933 priced up and approved';
  assert (select owner_decision is null from public.brain_product_analysis where run_id = v and product_id = 934), '934 held: no market check';
  assert (select owner_decision is null from public.brain_product_analysis where run_id = v and product_id = 932), 'a pick with a passing photo is left for publish';
end $$;
-- publish_for_studio honours not_duplicates: a held look-alike that a session found different is approved for the studio
do $$ declare v uuid := gen_random_uuid(); r jsonb; begin
  insert into public.brain_runs(id, store_code, stage, status, summary) values (v, 'om', 'review', 'awaiting_review', '{"build":{"target":2,"session":true}}');
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, decision, content)
  values (v, 'om', 941, 0, 'a', 'simple', 'selected', '{"price_minor":5900,"taager_minimum_minor":5000,"positioning":"unknown","needs_owner_review":true,"possible_duplicate_of":"pick:1"}', '{"title":"x","issues":[],"pictures":{"main_ok":false,"needs_owner_look":true}}');
  r := public.brain_session_control(jsonb_build_object('action','publish_for_studio','store','om','run_id',v,'product_ids',jsonb_build_array(941),'not_duplicates',jsonb_build_array(941),'price_check',true,'price_check_pct',40));
  assert (select owner_decision = 'approved' and decision->>'not_a_duplicate' is not null and not decision ? 'possible_duplicate_of' from public.brain_product_analysis where run_id = v and product_id = 941), '941 cleared and approved: ' || r::text;
end $$;
-- skip_research answers only the waiting research requests of that session build
do $$ declare v uuid := gen_random_uuid(); b text := 'session_' || gen_random_uuid()::text; r jsonb; begin
  insert into public.brain_runs(id, store_code, stage, status, summary) values (v, 'eg', 'research', 'running', '{"build":{"target":2,"session":true}}');
  insert into public.brain_session_requests(batch_id, run_id, store_code, custom_id, kind, params) values
    (b, v, 'eg', 'r_1_0', 'r', '{}'), (b, v, 'eg', 'r_2_0', 'r', '{}'), (b, v, 'eg', 'c_3_0', 'c', '{}');
  r := public.brain_session_control(jsonb_build_object('action','skip_research','store','eg','run_id',v));
  assert (r->>'research_skipped')::int = 2, r::text;
  assert (select answered_at is null from public.brain_session_requests where batch_id = b and custom_id = 'c_3_0'), 'pages untouched';
  assert (select bool_and(answer->'content'->0->>'type' = 'text') from public.brain_session_requests where batch_id = b and kind = 'r'), 'answered as text';
end $$;
-- shoppers and members cannot read or answer
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
do $$ declare refused boolean := false; begin
  begin perform 1 from public.brain_session_requests; exception when insufficient_privilege then refused := true; end;
  assert refused, 'no read for authenticated';
  refused := false;
  begin perform public.brain_session_answer('session_00000000-0000-4000-8000-000000000000', 'r_1_0', '{"refused":"x"}'); exception when insufficient_privilege then refused := true; end;
  assert refused, 'no answer for authenticated';
end $$;
rollback;
