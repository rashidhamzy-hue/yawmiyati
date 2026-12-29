-- 29 December 2026 (the owner said yes that evening): a faster store refresh with exactly the same result.
-- Proven on the real database on 29 Dec 2026 by docs/refresh-once-proof-test.sql (made, measured, undone; Staging SQL runs 52577799136 and 52578009813). This pull request removes
-- that test, because it makes the same change again. Times and steps: docs/handoff/SESSION-24.md, section 4.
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
-- Every store's copy is renewed once with it, so the result can be compared with the copy made before.
insert into public.public_snapshot_changes(soft, store_code) select false, code from public.stores where catalog_release_enabled;
