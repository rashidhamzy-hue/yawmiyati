-- Rollback-only test for 20261211330000_taager_sections.sql.
begin;
do $$
declare u uuid; r jsonb; begin
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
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
 -- Private: visitors and signed-in users cannot read the table.
 if has_table_privilege('anon', 'public.taager_sections', 'select') or has_table_privilege('authenticated', 'public.taager_sections', 'select') then raise exception 'table readable'; end if;
end $$;
rollback;
