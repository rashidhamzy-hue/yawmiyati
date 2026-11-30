-- LOCAL ONLY. Times what a visitor's browser asks for, as the visitors' role, after load-scale.sql.
-- Prints one line per call: milliseconds and shared buffers touched. Run right after a restart for the cold figure.
\set QUIET 1
\pset format unaligned
\pset tuples_only on
grant usage on schema public to anon;
create temp table _t(name text, ms numeric, buffers bigint); grant all on _t to anon;
do $$
declare r record; j json; slug text; offer_slug text;
begin
  select l.slug into slug from public.country_listings l join public.brain_listings b on b.listing_id = l.id where b.store_code = 'sa' order by l.slug limit 1;
  select l.slug into offer_slug from public.country_listings l join public.store_offers o on o.listing_id = l.id where o.store_code = 'sa' and o.kind = 'quantity' limit 1;
  set local role anon;
  for r in select * from (values
    ('catalogue, 100 products',   format('select * from public.public_catalog(%L,100,0)', 'sa')),
    ('catalogue, next 100',       format('select * from public.public_catalog(%L,100,100)', 'sa')),
    ('product page',              format('select public.public_product_page(%L,%L)', 'sa', slug)),
    ('product page with a deal',  format('select public.public_product_page(%L,%L)', 'sa', offer_slug)),
    ('store offers',              format('select public.public_store_offers(%L)', 'sa')),
    ('daily offers',              format('select public.public_daily_offers(%L)', 'sa')),
    ('search',                    format('select * from public.public_catalog_search(%L,%L,40)', 'sa', 'منتج')),
    ('checkout state',            format('select public.order_checkout_state(%L)', 'sa')),
    ('market facts',              format('select public.public_market_facts(%L)', 'sa'))
  ) v(n, q) loop
    execute 'explain (analyze, buffers, format json) ' || r.q into j;
    insert into _t values (r.n, (j->0->>'Execution Time')::numeric + coalesce((j->0->>'Planning Time')::numeric, 0),
      coalesce((j->0->'Plan'->>'Shared Hit Blocks')::bigint, 0) + coalesce((j->0->'Plan'->>'Shared Read Blocks')::bigint, 0));
  end loop;
end $$;
select rpad(name, 28) || lpad(round(ms)::text, 7) || ' ms' || lpad(buffers::text, 9) || ' buffers' from _t;
do $$ declare slow text; begin
  select string_agg(name || ' ' || round(ms) || ' ms', ', ') into slow from _t where ms > 150;
  if slow is not null then raise exception 'Too slow for a visitor (limit 150 ms): %', slow; end if;
end $$;
