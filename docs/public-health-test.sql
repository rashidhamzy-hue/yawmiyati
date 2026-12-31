-- Rollback-only test for 20270107091000_public_health.sql: the public health answer holds ages and nothing else, for every store.
begin;
update public.catalogue_pause set since = null where one; -- as without the owner's pause (20270124090000)
do $$
declare j jsonb; k text;
begin
 if not has_function_privilege('anon', 'public.public_health()', 'execute') or has_table_privilege('anon', 'public.taager_catalog', 'select') then raise exception 'rights'; end if;
 insert into public.taager_catalog(market, sku, product_id, item_type, name, listing, financials, synced_at) values ('sa', 'HEALTH1', 987001, 'product', 'secret name', '{}', '{}', now());
 update public.taager_catalog set synced_at = now() - interval '50 hours 10 minutes' where market = 'sa';
 insert into public.public_snapshot(store_code) values ('sa') on conflict do nothing; update public.public_snapshot set built_at = now() - interval '7 minutes 30 seconds', products = 4321 where store_code = 'sa';
 j := public.public_health();
 if (select count(*) from jsonb_object_keys(j)) <> (select count(*) from public.stores) then raise exception 'stores: %', j; end if;
 for k in select jsonb_object_keys(j) loop
  if (select array_agg(x order by x) from jsonb_object_keys(j->k) x) <> array['shown', 'snapshot_minutes', 'sync', 'sync_hours'] then raise exception 'something else is told: %', j->k; end if;
 end loop;
 if j->'sa'->>'snapshot_minutes' <> '7' or j->'sa'->>'sync_hours' <> '50' or j->'sa'->>'sync' <> 'late' or j::text ~ '4321|secret|HEALTH1' then raise exception 'sa: %', j->'sa'; end if;
end $$;
rollback;
