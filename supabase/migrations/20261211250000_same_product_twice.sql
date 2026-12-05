-- 5 Dec 2026: the Saudi store showed two cards for one product: "transparent foldable 5-tier storage cabinet" at 239 and
-- 259 SAR. Taager sells it under two SKUs with the same name, description and size; builds skipped only the same Taager
-- product id. The store check now reports a product whose Taager name is the same as another one on the store
-- ("same_product_twice"); builds skip a product whose Taager name matches one already on the store (runner.ts).

do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.store_check_core(text)'::regprocedure);
  n := replace(d, $a$  shown_deals as materialized ($a$,
    $a$  twin as materialized (
    select st.sku from st join public.taager_catalog t on (t.market, t.sku) = (p_store, st.sku)
     where st.hidden_reason is null and btrim(coalesce(t.name, '')) <> ''
       and exists (select 1 from st s2 join public.taager_catalog t2 on (t2.market, t2.sku) = (p_store, s2.sku)
                    where s2.hidden_reason is null and s2.sku <> st.sku and lower(btrim(t2.name)) = lower(btrim(t.name)))),
  shown_deals as materialized ($a$);
  n := replace(n, $a$then 'duplicate_on_store' end,$a$,
    $a$then 'duplicate_on_store' end,
      case when p.hidden_reason is null and p.sku in (select twin.sku from twin) then 'same_product_twice' end,$a$);
  if n = d or position('same_product_twice' in n) = 0 or position('twin as materialized' in n) = 0 then
    raise exception 'store_check_core patch did not apply';
  end if;
  execute n;
end $patch$;
