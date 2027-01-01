-- The names Supabase gives its own roles, so that ownership and permissions in the backup find them. Throw-away database only.
do $$ declare r text; begin
  foreach r in array array['anon','authenticated','service_role','authenticator','dashboard_user','supabase_auth_admin','supabase_storage_admin',
    'supabase_functions_admin','supabase_replication_admin','supabase_read_only_user','supabase_etl_admin','supabase_realtime_admin',
    'supabase_privileged_role','pgbouncer','pgsodium_keyholder','pgsodium_keyiduser','pgsodium_keymaker','master_agent'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I nologin', r); end if;
  end loop;
  if not exists (select 1 from pg_roles where rolname = 'supabase_admin') then create role supabase_admin superuser nologin; end if;
end $$;
