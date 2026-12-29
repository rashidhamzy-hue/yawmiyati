-- Rollback-only test for 20261231156000_taager_categories.sql (Taager Sync v11): categories, "not sure", the listing's one discount, and an unfinished read.
begin;
do $$
declare u uuid; r jsonb; b uuid; f text; k text[]; x record; n integer; seen timestamptz; cat jsonb;
  many text := (select jsonb_agg('CATS' || lpad(i::text, 3, '0'))::text from generate_series(1, 30) i);
begin
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
 begin perform public.taager_categories_import('sa', '{"read_at":"2026-12-28T00:00:00Z","list":[]}'); raise exception 'non-member accepted'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub', u::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 delete from public.taager_categories where market = 'sa';
 cat := jsonb_build_object('read_at', now() - interval '1 hour', 'complete', true, 'summary', '{"ok": true}'::jsonb, 'fields', '{"detail": {"a.b": {"n": 3}}}'::jsonb, 'list', jsonb_build_array(
   jsonb_build_object('id', 1, 'name', 'Taager  Offers', 'state', 'read', 'complete', true, 'pages', 1, 'read_at', now() - interval '1 hour', 'skus', many::jsonb),
   jsonb_build_object('id', 2, 'name', 'Kitchen', 'parent', 1, 'state', 'read', 'complete', true, 'pages', 1, 'read_at', now() - interval '1 hour', 'skus', '["CATS001","CATS001","bad sku","ONLY2"]'::jsonb),
   jsonb_build_object('id', 3, 'name', 'White Friday', 'parent', 3, 'state', 'read', 'complete', true, 'pages', 1, 'read_at', now() - interval '1 hour', 'skus', '["CATS001"]'::jsonb),
   jsonb_build_object('id', 'x', 'name', 'bad', 'state', 'read'), jsonb_build_object('id', 4, 'name', 'Gone', 'state', 'missing', 'complete', true)));
 r := public.taager_categories_import('sa', cat);
 if r <> '{"categories": 4, "new": 4, "not_sure": 0, "special": 2}'::jsonb then raise exception 'import: %', r; end if;
 select * into x from public.taager_categories where market = 'sa' and id = 2;
 if x.skus <> '{CATS001,ONLY2}' or x.parent <> 1 or (select parent from public.taager_categories where market = 'sa' and id = 3) is not null or (select name from public.taager_categories where market = 'sa' and id = 1) <> 'Taager Offers' then raise exception 'stored: %', x; end if;
 -- A product in several categories; a sub-category takes the kind of its named parent.
 select kinds into k from public.taager_category_signals('sa') where sku = 'CATS001'; if k <> '{friday,offers}' then raise exception 'signals: %', k; end if;
 select kinds into k from public.taager_category_signals('sa') where sku = 'ONLY2'; if k <> '{offers}' then raise exception 'parent signal: %', k; end if;
 -- Broken off, empty or much shorter: the good one stays, and says so. An older file changes nothing. A new category is taken in.
 foreach f in array array['{"state":"read","complete":false,"skus":["CATS001"]}', '{"state":"read","complete":true,"skus":["CATS001"]}', '{"state":"read","complete":true,"skus":[]}', '{"state":"failed","complete":false,"skus":[]}'] loop
  r := public.taager_categories_import('sa', jsonb_build_object('read_at', now(), 'complete', false, 'list', jsonb_build_array(jsonb_build_object('id', 1, 'name', '', 'read_at', now()) || f::jsonb)));
  select * into x from public.taager_categories where market = 'sa' and id = 1;
  if cardinality(x.skus) <> 30 or x.state <> 'unsure' or x.name <> 'Taager Offers' or x.read_at > now() - interval '30 minutes' or r->>'not_sure' <> '1' then raise exception 'short reading won: % % %', f, x, r; end if; end loop;
 perform public.taager_categories_import('sa', jsonb_build_object('read_at', now() - interval '2 days', 'list', jsonb_build_array(jsonb_build_object('id', 2, 'name', 'Old', 'state', 'read', 'complete', true, 'read_at', now() - interval '2 days', 'skus', '["OLD"]'::jsonb))));
 if (select name from public.taager_categories where market = 'sa' and id = 2) <> 'Kitchen' then raise exception 'older file won'; end if;
 r := public.taager_categories_import('sa', jsonb_build_object('read_at', now(), 'list', '[{"id":55,"name":"Ramadan","state":"read","complete":true,"skus":["CATS002"]}]'::jsonb)); if r->>'new' <> '1' then raise exception 'new category: %', r; end if;
 -- After a week the short one is the truth.
 update public.taager_categories set read_at = now() - interval '8 days' where market = 'sa' and id = 1;
 perform public.taager_categories_import('sa', jsonb_build_object('read_at', now(), 'list', '[{"id":1,"name":"","state":"read","complete":true,"skus":["CATS001"]}]'::jsonb));
 if (select cardinality(skus) from public.taager_categories where market = 'sa' and id = 1) <> 1 then raise exception 'a week later'; end if;

 -- Lists: the same rule, whoever says it.
 delete from public.taager_sections where market = 'sa'; delete from public.taager_list_reads where market = 'sa';
 perform public.taager_sections_import('sa', jsonb_build_object('best_seller', jsonb_build_object('state', 'read', 'complete', true, 'read_at', now() - interval '1 day', 'skus', many::jsonb, 'prices', '{"CATS001":{"one":9}}'::jsonb)));
 foreach f in array array['{"state":"unsure","skus":[],"stop":{"reason":"empty page","status":200}}', '{"state":"read","complete":true,"skus":["CATS001"]}', '{"state":"empty","complete":true,"skus":[]}'] loop
  r := public.taager_sections_import('sa', jsonb_build_object('best_seller', f::jsonb || jsonb_build_object('read_at', now())));
  select * into x from public.taager_list_reads where market = 'sa' and section = 'best_seller';
  if r->>'best_seller' <> 'kept' or x.state <> 'unsure' or x.complete or x.prices->'CATS001' is null or (select count(*) from public.taager_sections where market = 'sa' and section = 'best_seller') <> 30 then raise exception 'short list won: % % %', f, r, x; end if; end loop;
 r := public.taager_sections_import('sa', jsonb_build_object('best_seller', jsonb_build_object('state', 'read', 'complete', true, 'read_at', now(), 'skus', (select jsonb_agg('CATS' || lpad(i::text, 3, '0')) from generate_series(10, 30) i))));
 if r->>'best_seller' <> '21' or (select state from public.taager_list_reads where market = 'sa' and section = 'best_seller') <> 'read' then raise exception 'a good list was not taken: %', r; end if;

 -- Real products read in the last three days would be compared too: here they are four days old (rolled back).
 update public.taager_catalog set synced_at = now() - interval '4 days' where market = 'sa' and synced_at > now() - interval '4 days';
 -- The listing shows one discount: compared, never a price. A product page keeps the time it was read.
 r := jsonb_build_object('country', 'SAU', 'version', 11, 'is_full', true, 'started_at', now() - interval '3 hours', 'finished_at', now(), 'errors', '[]'::jsonb);
 b := public.taager_import_begin('sa', r);
 perform public.taager_import_rows('sa', b, (select jsonb_agg(jsonb_build_object('sku', 'CATS00' || i, 'product_id', 980000 + i, 'listing', jsonb_build_object('sku', 'CATS00' || i, 'financials', jsonb_build_object('price', 100, 'profit', 30) || p.f::jsonb),
    'detail_at', to_char(now() at time zone 'utc' - interval '2 hours', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'detail', jsonb_build_object('country', 'SAU', 'active', true, 'variant', jsonb_build_object('merchantInfo', '{"orderable":true}'::jsonb, 'availability', 'available', 'financials', jsonb_build_object('discounts', p.d::jsonb))))) from (values
      (1, '{"discountType":"second_placement","discountedPrice":60}', '[{"type":"second_placement","price":60,"profit":10},{"type":"sale","price":80,"profit":20}]'), (2, '{"discountType":"sale","discountedPrice":75}', '[{"type":"sale","price":80,"profit":20}]'),
      (3, '{"discountType":"sale","discountedPrice":70}', '[]'), (4, '{}', '[]')) p(i, f, d)));
 perform public.taager_import_finish('sa', b);
 if (select count(*) from public.taager_catalog where market = 'sa' and sku like 'CATS00%' and (financials->>'price')::numeric = 100) <> 4 then raise exception 'a discount became the price'; end if;
 if (select (sale->>'price_minor')::integer from public.taager_catalog where market = 'sa' and sku = 'CATS001') <> 8000 then raise exception 'the sale behind the second-product price'; end if;
 r := public.taager_list_check('sa')->'diff'->'listing';
 if r->'no_sale_here'->'skus' <> '["CATS003"]' or r->'other_price'->'skus' <> '["CATS002"]' or r ? 'no_second_price_here' then raise exception 'listing differs: %', r; end if;
 select detail_synced_at into seen from public.taager_catalog where market = 'sa' and sku = 'CATS001'; if seen > now() - interval '110 minutes' then raise exception 'page time: %', seen; end if;

 -- An unfinished country: what came is updated, nothing else is taken off, no "gone".
 select count(*) into n from public.taager_changes where market = 'sa' and kind = 'gone';
 b := public.taager_import_begin('sa', jsonb_build_object('country', 'SAU', 'version', 11, 'is_full', false, 'started_at', now(), 'finished_at', now() + interval '1 minute', 'errors', '[{"page": 12, "status": 401}]'::jsonb));
 perform public.taager_import_rows('sa', b, '[{"sku":"CATS004","product_id":980004,"listing":{"sku":"CATS004","financials":{"price":110,"profit":30}}}]');
 perform public.taager_import_finish('sa', b);
 if (select is_full from public.taager_sync_batches where id = b) or (select count(*) from public.taager_changes where market = 'sa' and kind = 'gone') <> n then raise exception 'unfinished read spoke of the rest'; end if;
 if (select count(*) from public.taager_catalog where market = 'sa' and sku like 'CATS00%' and orderable) <> 4 or (select financials->>'price' from public.taager_catalog where market = 'sa' and sku = 'CATS004') <> '110' then raise exception 'unfinished read'; end if;

 foreach f in array array['taager_categories', 'taager_reads'] loop if has_table_privilege('anon', 'public.' || f, 'select') or has_table_privilege('authenticated', 'public.' || f, 'select') then raise exception '% readable', f; end if; end loop;
 if has_function_privilege('anon', 'public.taager_categories_import(text, jsonb)', 'execute') or has_function_privilege('authenticated', 'public.taager_category_signals(text, timestamptz)', 'execute') then raise exception 'open'; end if;
end $$;
rollback;
