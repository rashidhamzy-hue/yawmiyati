-- Rollback-only test for 20261211330000_taager_sections.sql.
begin;
do $$
declare u uuid; r jsonb; before jsonb; f text; begin
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 -- The real database holds real lists: the test begins with none (rolled back).
 delete from public.taager_sections where market = 'sa'; delete from public.taager_list_reads where market = 'sa';
 -- Not a member: refused.
 perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
 begin perform public.taager_sections_import('sa', '{"best_seller":{"skus":["A"]}}'); raise exception 'non-member import accepted';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 r := public.taager_sections_import('sa', '{"best_seller":{"read_at":"2026-12-05T09:00:00Z","skus":["SEC1","SEC2","SEC1","bad sku"]},"featured":{"skus":["SEC3"]},"offers":{"skus":["X"]}}');
 if r <> '{"best_seller":2,"featured":1}'::jsonb then raise exception 'import: %', r; end if;
 if (select jsonb_agg(jsonb_build_array(section, sku, rank) order by section, rank) from public.taager_sections where market = 'sa')
    <> '[["best_seller","SEC1",1],["best_seller","SEC2",2],["featured","SEC3",1]]'::jsonb then
   raise exception 'stored: %', (select jsonb_agg(t) from public.taager_sections t where market = 'sa'); end if;
 -- A new list replaces the old one; an empty list (the page did not load) keeps it.
 r := public.taager_sections_import('sa', '{"best_seller":{"skus":["SEC9"]},"featured":{"skus":[]}}');
 if r <> '{"best_seller":1,"featured":"kept"}'::jsonb then raise exception 'second import: %', r; end if;
 if (select count(*) from public.taager_sections where market = 'sa' and section = 'best_seller') <> 1
    or not exists (select 1 from public.taager_sections where market = 'sa' and section = 'featured' and sku = 'SEC3') then raise exception 'replace/keep'; end if;
 -- Sync v9 (28 Dec 2026): how a list was read, what differs from what we hold, and the price of several pieces never the price of one.
 delete from public.taager_sections where market = 'sa'; delete from public.taager_list_reads where market = 'sa'; delete from public.taager_catalog where market = 'sa' and sku like 'LISTS%';
 insert into public.taager_catalog(market, sku, product_id, variant_id, name, listing, financials, detail, synced_at, detail_synced_at)
 select 'sa', x.sku, x.n, 1, x.sku, '{}', x.f, jsonb_build_object('active', true, 'variant', jsonb_build_object('merchantInfo', '{"orderable":true}'::jsonb, 'availability', 'available', 'financials', jsonb_build_object('discounts', coalesce(x.d, '[]'::jsonb)))), now(), now()
   from (values ('LISTS1', 900001, '{"price":100,"profit":30,"tieredPricing":[{"quantity":2,"price":180,"profit":50}]}'::jsonb, '[{"type":"sale","price":80,"profit":20}]'::jsonb),
                ('LISTS2', 900002, '{"price":100,"profit":30}', null), ('LISTS3', 900003, '{"price":50,"profit":10,"tieredPricing":[{"quantity":2,"price":90,"profit":20}]}', '[{"type":"sale","price":40,"profit":5},{"type":"second_placement","price":45,"profit":8}]')) as x(sku, n, f, d);
 select jsonb_agg(to_jsonb(t) - 'updated_at' order by t.sku) into before from public.taager_catalog t where t.market = 'sa' and t.sku like 'LISTS%';
 r := public.taager_sections_import('sa', jsonb_build_object(
   'list:offers', jsonb_build_object('state', 'read', 'read_at', now(), 'pages', 3, 'complete', true, 'skus', '["LISTS1","LISTS2","LISTSX"]'::jsonb, 'prices', '{"LISTS1":{"one":100,"sale":75,"second":null,"tiers":[]}}'::jsonb),
   'list:discount-on-quantities', jsonb_build_object('state', 'read', 'read_at', now(), 'pages', 1, 'complete', true, 'skus', '["LISTS1","LISTS2"]'::jsonb, 'prices', '{"LISTS1":{"one":180,"sale":null,"second":null,"tiers":[[2,180]]}}'::jsonb),
   'list:second-in-placement', jsonb_build_object('state', 'missing', 'read_at', now(), 'skus', '[]'::jsonb), 'featured', jsonb_build_object('state', 'empty', 'complete', true, 'read_at', now(), 'skus', '[]'::jsonb)));
 if r->>'list:offers' <> '3' or r->>'list:second-in-placement' <> 'kept' then raise exception 'fixed lists: %', r; end if;
 r := public.taager_list_check('sa')->'diff';
 if r->'offers'->'no_sale_here'->'skus' <> '["LISTS2"]' or r->'offers'->'other_price'->'skus' <> '["LISTS1"]' or r->'offers'->'not_in_catalogue'->'skus' <> '["LISTSX"]' or not r->'offers'->'not_in_list'->'skus' ? 'LISTS3' then raise exception 'offers differ: %', r; end if;
 if r->'quantity'->'no_quantity_price_here'->'skus' <> '["LISTS2"]' or r->'quantity'->'shows_price_of_several'->'skus' <> '["LISTS1"]' or r->'quantity' ? 'other_price' then raise exception 'quantity differs: %', r; end if;
 if r ? 'second' then raise exception 'a page that is not there is no difference: %', r; end if;
 if (select state from public.taager_list_reads where market = 'sa' and section = 'list:second-in-placement') <> 'missing' then raise exception 'missing page not noted'; end if;
 if (select jsonb_agg(to_jsonb(t) - 'updated_at' order by t.sku) from public.taager_catalog t where t.market = 'sa' and t.sku like 'LISTS%') is distinct from before then raise exception 'a list changed the catalogue'; end if;
 -- An older reading never replaces a newer one.
 perform public.taager_sections_import('sa', jsonb_build_object('list:offers', jsonb_build_object('state', 'missing', 'read_at', now() - interval '1 day', 'skus', '[]'::jsonb)));
 if (select state from public.taager_list_reads where market = 'sa' and section = 'list:offers') <> 'read' then raise exception 'older reading won'; end if;
 foreach f in array array['taager_list_reads', 'taager_list_checks'] loop
  if has_table_privilege('anon', 'public.' || f, 'select') or has_table_privilege('authenticated', 'public.' || f, 'select') then raise exception '% readable', f; end if; end loop;
 if has_function_privilege('authenticated', 'public.taager_list_check(text, timestamptz)', 'execute') then raise exception 'comparison open'; end if;
 -- Private: visitors and signed-in users cannot read the table.
 if has_table_privilege('anon', 'public.taager_sections', 'select') or has_table_privilege('authenticated', 'public.taager_sections', 'select') then raise exception 'table readable'; end if;
end $$;
rollback;
