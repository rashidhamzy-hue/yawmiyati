-- Rollback-only test for 20261231194000_taager_lists_each.sql: a list of more than 1,000 products is stored, one list that fails never stops the
-- others, and what was not stored makes "in sync with Taager" say no.
begin;
do $$
declare u uuid; r jsonb; v jsonb; t timestamptz := now(); b uuid; d integer; skus jsonb; s text := 'sa'; six text[] := array['best_seller', 'featured', 'list:offers', 'list:discount-on-quantities', 'list:second-in-placement', 'list:new-arrivals']; begin
 select user_id into u from public.dashboard_members where store_code = s limit 1; if u is null then raise exception 'No staging owner'; end if;
 perform set_config('request.jwt.claim.sub', u::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 delete from public.taager_sections where market = s; delete from public.taager_list_reads where market = s; delete from public.taager_reads where market = s;
 insert into public.taager_sync_batches(market, country, source, started_at, finished_at, imported_at, completed_at, is_full, rows_received, handled_at, reported_at) values (s, 'SAU', 'test', t, t, t + interval '1 second', t + interval '1 second', true, 1, t, t) returning id into b;
 select jsonb_agg('BIG' || g order by g) into skus from generate_series(1, 5000) g;
 -- What the button said it read: six lists, one of them not sure.
 insert into public.taager_reads(market, read_at, summary) values (s, t, '{"lists":{"best_seller":"1","featured":"not sure","list:offers":"1","list:discount-on-quantities":"5000","list:second-in-placement":"1","list:new-arrivals":"not read"}}');
 if public.taager_not_stored(s) <> array['best_seller', 'list:discount-on-quantities', 'list:offers', 'list:second-in-placement'] then raise exception 'nothing arrived, said: %', public.taager_not_stored(s); end if;
 -- The Saudi file of 29 December: a quantity list of 2,930, and one at the limit.
 r := public.taager_sections_import(s, jsonb_build_object('list:discount-on-quantities', jsonb_build_object('state', 'read', 'complete', true, 'read_at', t, 'pages', 60, 'skus', (select jsonb_agg('BIG' || g order by g) from generate_series(1, 2930) g))));
 if r <> '{"list:discount-on-quantities":2930}' or (select count(*) from public.taager_sections where market = s and section = 'list:discount-on-quantities' and rank between 1 and 2930) <> 2930 then raise exception '2930: %', r; end if;
 -- One list over the limit and one broken: they say so; the others are stored, before and after them.
 r := public.taager_sections_import(s, jsonb_build_object(
   'best_seller', jsonb_build_object('state', 'read', 'complete', true, 'read_at', t, 'skus', '["A1"]'::jsonb),
   'featured', jsonb_build_object('state', 'read', 'complete', true, 'read_at', t, 'skus', skus || '["ONE_MORE"]'::jsonb),
   'list:offers', jsonb_build_object('state', 'read', 'complete', true, 'read_at', 'no date', 'skus', '["A2"]'::jsonb),
   'list:discount-on-quantities', jsonb_build_object('state', 'read', 'complete', true, 'read_at', t + interval '1 minute', 'skus', skus),
   'list:second-in-placement', jsonb_build_object('state', 'read', 'complete', true, 'read_at', t, 'skus', '["A3"]'::jsonb)));
 if r->'best_seller' <> '1' or r->'list:discount-on-quantities' <> '5000' or r->'list:second-in-placement' <> '1' then raise exception 'good lists stopped: %', r; end if;
 if r->>'featured' not like 'failed: %' or r->>'list:offers' not like 'failed: %' then raise exception 'bad lists silent: %', r; end if;
 if exists (select 1 from public.taager_list_reads where market = s and section in ('featured', 'list:offers')) or exists (select 1 from public.taager_sections where market = s and section in ('featured', 'list:offers')) then raise exception 'half a list stayed'; end if;
 if (select count(*) from public.taager_sections where market = s and section = 'list:discount-on-quantities') <> 5000 then raise exception 'limit'; end if;
 -- The offers list is missing: said, by name.
 if public.taager_not_stored(s) <> array['list:offers'] then raise exception 'missing list: %', public.taager_not_stored(s); end if;
 v := public.taager_sync_check(s, t + interval '2 seconds');
 if v->'why'->'not_stored' <> '1' or v->'parts' <> '["list:offers"]' or (v->>'ok')::boolean then raise exception 'in sync all the same: %', v; end if;
 if exists (select 1 from public.taager_list_checks where market = s and checked_at = '-infinity') then raise exception 'comparison not made again'; end if;
 -- The page could not store the categories; then it could.
 d := public.taager_sync_parts(s, '{"categories":false,"places":true}'); if d <> 1 then raise exception 'noted %', d; end if;
 if public.taager_not_stored(s) <> array['categories', 'list:offers'] then raise exception 'categories: %', public.taager_not_stored(s); end if;
 d := public.taager_sync_parts(s, '{"categories":true}'); if d <> 0 or (select after ? 'not_stored' from public.taager_sync_batches where id = b) then raise exception 'still noted'; end if;
 -- The same file again: the missing list gets in, nothing newer is undone (an older quantity list, an older undated-against-dated one).
 r := public.taager_sections_import(s, jsonb_build_object('list:offers', jsonb_build_object('state', 'read', 'complete', true, 'read_at', t, 'skus', '["A2"]'::jsonb),
   'list:discount-on-quantities', jsonb_build_object('state', 'read', 'complete', true, 'read_at', t - interval '1 hour', 'skus', '["OLD"]'::jsonb)));
 if r <> '{"list:offers":1,"list:discount-on-quantities":"kept"}' or (select count(*) from public.taager_sections where market = s and section = 'list:discount-on-quantities') <> 5000 or (select products from public.taager_list_reads where market = s and section = 'list:discount-on-quantities') <> 5000 then raise exception 'older won: %', r; end if;
 if cardinality(public.taager_not_stored(s)) <> 0 or public.taager_sync_check(s, t + interval '3 seconds')->'why' ? 'not_stored' then raise exception 'still missing: %', public.taager_not_stored(s); end if;
 -- Refused: another person's store, unknown parts.
 begin perform public.taager_sync_parts(s, '{"prices":false}'); raise exception 'unknown part'; exception when invalid_parameter_value then null; end;
 perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
 begin perform public.taager_sync_parts(s, '{"pages":false}'); raise exception 'stranger'; exception when insufficient_privilege then null; end;
 if has_function_privilege('anon', 'public.taager_sync_parts(text, jsonb)', 'execute') or has_function_privilege('authenticated', 'public.taager_not_stored(text)', 'execute') then raise exception 'open'; end if;
end $$;
rollback;
