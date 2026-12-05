-- 5 Dec 2026: two store-check entries that were not problems.
--   * set_not_described asked every piece of a Taager set for a line saying what it is. The line exists for mixed sets
--     (2 Dec: the "flying ball" nobody could identify). A pack of one product (the Afghan hair cream, 3 jars) is
--     described by its own page; its single piece needs only its name.
--   * supplier_tier_dearer_than_singles is a supplier fact the deals already handle (they count the dearer figure); the
--     owner cannot act on it. It stays in supplier_data_issues for the price audit, and leaves the store check.
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.store_check_core(text)'::regprocedure);
  n := replace(d, $a$or exists (select 1 from jsonb_array_elements(p.extras->'bundle') e where btrim(coalesce(e->>'name', '')) = '' or btrim(coalesce(e->>'what', '')) = '')) then 'set_not_described' end,$a$,
                  $a$or exists (select 1 from jsonb_array_elements(p.extras->'bundle') e where btrim(coalesce(e->>'name', '')) = ''
                        or (btrim(coalesce(e->>'what', '')) = '' and jsonb_array_length(p.extras->'bundle') > 1))) then 'set_not_described' end,$a$);
  n := replace(n, $a$sd as materialized (select d.sku, d.issues from public.supplier_data_issues(p_store) d$a$,
                  $a$sd as materialized (select d.sku, array_remove(d.issues, 'tier_dearer_than_singles') as issues from public.supplier_data_issues(p_store) d$a$);
  if n = d or position('jsonb_array_length(p.extras->''bundle'') > 1' in n) = 0 or position('array_remove(d.issues, ''tier_dearer_than_singles'')' in n) = 0 then
    raise exception 'store_check_core patch did not apply'; end if;
  execute n;
end $patch$;
