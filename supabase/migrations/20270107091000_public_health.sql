-- What the storefront's health address (/api/health, docs/handoff/UPTIME.md) may tell anybody: per store, how old the visitors' prepared
-- copy is, how old the last Taager sync is, and its step. No product count, price, stock, order or error text.
create function public.public_health() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(s.code, jsonb_build_object(
      'shown', s.catalog_release_enabled,
      'snapshot_minutes', case when p.built_at > '-infinity' then greatest(floor(extract(epoch from now() - p.built_at) / 60), 0) end,
      'sync_hours', greatest(floor(extract(epoch from now() - public.store_last_sync(s.code)) / 3600), 0),
      'sync', public.store_sync_step(s.code))), '{}')
    from public.stores s left join public.public_snapshot p on p.store_code = s.code
$$;
revoke all on function public.public_health() from public;
grant execute on function public.public_health() to anon, authenticated, service_role;
comment on function public.public_health() is 'Public. Ages only, for the uptime monitor: no figure about products, prices, stock or orders.';
