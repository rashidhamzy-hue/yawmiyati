-- Session 20, 23 Dec 2026: the nightly store check timed out in Saudi Arabia (30 s limit; 1,254 products on sale).
-- "same_product_twice" compared every product with every other one. Grouping by Taager's name gives the same products
-- (checked in all five stores) in 0.3 s instead of 4.4 s. Nothing else in the function changes.
do $$
declare
  d text := pg_get_functiondef('public.store_check_core(text)'::regprocedure);
  a integer := position('  twin as materialized (' in d);
  b integer := position('  shown_deals as materialized (' in d);
begin
  if a = 0 or b <= a then raise exception 'store_check_core: the look-alike step was not found'; end if;
  execute left(d, a - 1) || $q$  twin as materialized (
    select g.sku from (
      select st.sku, min(st.sku) over (partition by lower(btrim(t.name))) as first_sku, max(st.sku) over (partition by lower(btrim(t.name))) as last_sku
        from st join public.taager_catalog t on (t.market, t.sku) = (p_store, st.sku)
       where st.hidden_reason is null and btrim(coalesce(t.name, '')) <> '') g
     where g.first_sku <> g.last_sku),
$q$ || substr(d, b);
end $$;

-- Proof on the store that timed out.
select public.brain_daily_rerun('sa');
