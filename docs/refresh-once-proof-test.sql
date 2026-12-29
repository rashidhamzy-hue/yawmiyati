-- Rollback-only proof (29 Dec 2026) of the faster store refresh. NOTHING HERE STAYS: the change is made, measured and undone in one transaction.
-- Every store is refreshed as it is today and again with the change. Everything a shopper can read (cards, pages, offers, daily offers, colours, moved addresses)
-- and the whole list of products with the reason each hidden one is hidden must be exactly the same. The times go to the database log.
-- The change itself is ON HOLD until the owner says yes: it is a migration on its own branch, not on main.
begin;
set local statement_timeout = '110s';
-- The minute job waits here instead of skipping a store whose refresh "already runs".
lock table public.public_snapshot in share row exclusive mode;
do $t$ declare d text := pg_get_functiondef('public.public_snapshot_refresh(text)'::regprocedure); n text := replace(d, 'if not pg_try_advisory_xact_lock(', 'if false and not pg_try_advisory_xact_lock('); begin
  if n = d then raise exception 'the lock'; end if; execute n; end $t$;
create temp table seen(store text, phase text, ms numeric, shop text, state text) on commit drop;
create function pg_temp.look(p_phase text) returns void language plpgsql as $t$
declare r record; t timestamptz; ms numeric; a text; b text;
begin
  for r in select code from public.stores where catalog_release_enabled order by code loop
    t := clock_timestamp(); perform public.public_snapshot_refresh(r.code); ms := extract(epoch from clock_timestamp() - t) * 1000;
    select md5(concat_ws('|', s.catalog::text, s.store_offers::text, s.daily_offers::text, s.valid_until, s.hard_until, s.products,
             (select string_agg(md5(p::text), '' order by p.slug) from public.public_snapshot_pages p where p.store_code = r.code),
             (select string_agg(md5(m::text), '' order by m.slug) from public.public_snapshot_moves m where m.store_code = r.code),
             (select string_agg(md5(c::text), '' order by c.listing_id) from public.public_snapshot_colours c where c.store_code = r.code))) into a from public.public_snapshot s where s.store_code = r.code;
    select md5(string_agg(md5(x::text), '' order by x.listing_id)) into b from public.store_listing_family_rows(r.code) x;
    insert into seen values (r.code, p_phase, ms, a, b);
  end loop;
end $t$;
create temp table highest(phase text, h text) on commit drop;
-- Taager's highest price of every product in every market, and of invented odd values.
create function pg_temp.highest() returns text language sql as $t$
  select md5(string_agg(coalesce(public.taager_max(v, d)::text, '-'), ',' order by k, d)) from (
    select t.market || ':' || t.sku as k, t.financials as v from public.taager_catalog t
    union all select 'odd' || x.n, x.j from unnest(array[null, '{}', '[]', '5', '{"maxPrice":"12"}', '{"maxPrice":0}', '{"maxPrice":-3}', '{"maxPrice":12.345}', '{"pricingRange":{"max":9.5},"maxPrice":4}',
      '{"pricingRange":{"max":0},"maxPrice":4}', '{"pricingRange":{"max":"7"},"maxPrice":4.4449}', '{"pricingRange":null,"maxPrice":null}', '{"pricingRange":[1],"maxPrice":1e3}', '{"pricingRange":{"max":-1}}']::jsonb[]) with ordinality x(j, n)) q,
    unnest(array[0, 2, 3]::smallint[]) d $t$;
insert into highest values ('today', pg_temp.highest());
select pg_temp.look('today');
-- (1) Taager's highest price, worked out in one step. It asked another function twice for every product, which was the slowest new check since 29 December.
create or replace function public.taager_max(p_financials jsonb, p_digits smallint) returns bigint language plpgsql immutable set search_path = '' as $$
declare v jsonb := p_financials->'pricingRange'->'max'; n numeric;
begin
  if jsonb_typeof(v) = 'number' then n := (v #>> '{}')::numeric; end if;
  if n is null or n <= 0 then
    n := null; v := p_financials->'maxPrice';
    if jsonb_typeof(v) = 'number' then n := (v #>> '{}')::numeric; end if;
  end if;
  return case when n > 0 then round(n * power(10::numeric, p_digits))::bigint end;
end $$;
-- (2) One refresh asked eleven times "which products are on sale, and which are a pack of another". Nothing can change in between, so it asks once and keeps the answer in a
--     work table for the length of that refresh, as it already does for costs and offers. Everybody else (orders, the owner page, the nightly steps) still gets a new answer each time.
create table public.snapshot_work_state(store_code text not null, n integer not null, listing_id uuid, slug text, title text, description text, price_minor bigint, currency text, category text,
  image text, sku text, hidden_reason text, base_sku text, units integer, head_listing_id uuid, family_quantity integer);
create index on public.snapshot_work_state(store_code);
alter table public.snapshot_work_state enable row level security;
revoke all on public.snapshot_work_state from public, anon, authenticated;
do $fix$
declare d text := pg_get_functiondef('public.store_listing_family_rows(text)'::regprocedure); r text; x record;
begin
  execute replace(d, 'FUNCTION public.store_listing_family_rows(', 'FUNCTION public.store_listing_family_rows_compute(');
  execute 'revoke all on function public.store_listing_family_rows_compute(text) from public, anon, authenticated';
  execute 'grant execute on function public.store_listing_family_rows_compute(text) to service_role';
  execute $q$create or replace function public.store_listing_family_rows(p_store text) returns table(listing_id uuid, slug text, title text, description text, price_minor bigint, currency text,
    category text, image text, sku text, hidden_reason text, base_sku text, units integer, head_listing_id uuid, family_quantity integer) language plpgsql stable security definer set search_path = '' as $b$
begin
  if public.snapshot_building(p_store) then
    return query select w.listing_id, w.slug, w.title, w.description, w.price_minor, w.currency, w.category, w.image, w.sku, w.hidden_reason, w.base_sku, w.units, w.head_listing_id, w.family_quantity
                   from public.snapshot_work_state w where w.store_code = p_store order by w.n;
  else
    return query select * from public.store_listing_family_rows_compute(p_store);
  end if;
end $b$$q$;
  d := pg_get_functiondef('public.public_snapshot_refresh(text)'::regprocedure);
  for x in select * from (values
    ($a$  insert into public.snapshot_work_costs select$a$, $b$  delete from public.snapshot_work_state where store_code = p_store;
  insert into public.snapshot_work_state select p_store, row_number() over (), x.* from public.store_listing_family_rows_compute(p_store) x;
  perform set_config('yawmiyati.snapshot_build', p_store, true);
  insert into public.snapshot_work_costs select$b$),
    ($a$store_listing_costs_compute(p_store) x;
  perform set_config('yawmiyati.snapshot_build', p_store, true);$a$, $b$store_listing_costs_compute(p_store) x;$b$),
    ($a$  delete from public.snapshot_work_offers where store_code = p_store;
  return jsonb_build_object($a$, $b$  delete from public.snapshot_work_offers where store_code = p_store;
  delete from public.snapshot_work_state where store_code = p_store;
  return jsonb_build_object($b$)) v(o, n) loop
    if (length(d) - length(replace(d, x.o, ''))) / length(x.o) <> 1 then raise exception 'the refresh is not the one this was made for: %', left(x.o, 80); end if;
    d := replace(d, x.o, x.n);
  end loop;
  execute d;
end $fix$;

select pg_temp.look('changed');
do $t$ declare r record; v text := ''; begin
  if (select count(*) from seen) <> 2 * (select count(*) from public.stores where catalog_release_enabled) then raise exception 'a store is missing'; end if;
  for r in select a.store, a.ms t1, b.ms t2, a.shop = b.shop as shop, a.state is not distinct from b.state as state from seen a join seen b on b.store = a.store and b.phase = 'changed' where a.phase = 'today' order by 1 loop
    v := v || r.store || ' ' || round(r.t1) || ' -> ' || round(r.t2) || ' ms; ';
    if r.shop is not true or not r.state then raise exception '%: not the same result (shop %, list %)', r.store, r.shop, r.state; end if;
  end loop;
  if (select h from highest) is distinct from pg_temp.highest() then raise exception 'another highest price'; end if;
  if exists (select 1 from public.snapshot_work_state) then raise exception 'the work table is not empty'; end if;
  raise warning 'refresh proof, same result in every store: %', v;
end $t$;
rollback;
