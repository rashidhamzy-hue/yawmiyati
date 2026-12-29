-- Undo of migration 20261231200000_refresh_once.sql (the faster store refresh). Not a migration: to use it, copy it into a new one.
-- Tested on the practice copy: every function is exactly as it was before.
do $undo$
declare d text := pg_get_functiondef('public.store_listing_family_rows_compute(text)'::regprocedure); x record;
begin
  execute replace(d, 'FUNCTION public.store_listing_family_rows_compute(', 'FUNCTION public.store_listing_family_rows(');
  d := pg_get_functiondef('public.public_snapshot_refresh(text)'::regprocedure);
  for x in select * from (values
    ($b$  delete from public.snapshot_work_state where store_code = p_store;
  insert into public.snapshot_work_state select p_store, row_number() over (), x.* from public.store_listing_family_rows_compute(p_store) x;
  perform set_config('yawmiyati.snapshot_build', p_store, true);
  insert into public.snapshot_work_costs select$b$, $a$  insert into public.snapshot_work_costs select$a$),
    ($b$store_listing_costs_compute(p_store) x;$b$, $a$store_listing_costs_compute(p_store) x;
  perform set_config('yawmiyati.snapshot_build', p_store, true);$a$),
    ($b$  delete from public.snapshot_work_state where store_code = p_store;
  return jsonb_build_object($b$, $a$  return jsonb_build_object($a$)) v(o, n) loop
    if (length(d) - length(replace(d, x.o, ''))) / length(x.o) <> 1 then raise exception 'not the refresh to undo: %', left(x.o, 80); end if;
    d := replace(d, x.o, x.n);
  end loop;
  execute d;
end $undo$;
create or replace function public.taager_max(p_financials jsonb, p_digits smallint) returns bigint language sql immutable set search_path = '' as $$
  select coalesce(public.taager_minor(p_financials->'pricingRange'->'max', p_digits), public.taager_minor(p_financials->'maxPrice', p_digits))
$$;
drop function public.store_listing_family_rows_compute(text);
drop table public.snapshot_work_state;
