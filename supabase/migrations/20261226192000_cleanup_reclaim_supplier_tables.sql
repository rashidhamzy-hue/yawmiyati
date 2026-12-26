-- Clean-up of 26 Dec 2026, 3 of 3: supplier_offers (39 MB for 22 MB of data) and taager_catalog (42 MB for 26 MB) are written
-- again without their empty room. Nothing is removed: every row is compared before and after.
set local lock_timeout = '20s';
set local statement_timeout = '240s';
do $$
declare t text; b bigint; a bigint;
begin
  foreach t in array array['supplier_offers', 'taager_catalog'] loop
    execute format('lock table public.%I in access exclusive mode', t);
    execute format('select coalesce(sum(hashtextextended(x::text, 0)::numeric), 0) %% 1000000007 + count(*) from public.%I x', t) into b;
    execute format('cluster public.%I using %I', t, t || '_pkey');
    execute format('alter table public.%I set without cluster', t);
    execute format('select coalesce(sum(hashtextextended(x::text, 0)::numeric), 0) %% 1000000007 + count(*) from public.%I x', t) into a;
    if a is distinct from b then raise exception '% changed while it was written again', t; end if;
    execute format('analyze public.%I', t);
  end loop;
end $$;
