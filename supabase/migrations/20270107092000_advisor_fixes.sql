-- What the Supabase advisors found on 28 Dec 2026 and is safe to close (the whole list with reasons: docs/handoff/ADVISORS-2026-12-28.md).
-- 1. A trigger's function runs by its trigger; no visitor needs the right to call it. (A trigger never checks that right when it fires.)
do $$ declare f record; begin
  for f in select p.oid::regprocedure as fn from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prorettype = 'trigger'::regtype loop
    execute format('revoke all on function %s from public, anon, authenticated', f.fn);
  end loop;
end $$;
-- 2. Supabase gives every NEW table to visitors unless its migration takes it back. From now on a new table starts closed.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
-- 3. The links the orders will use. Today these tables are empty, so the indexes cost nothing.
create index if not exists order_lines_order on public.order_lines(store_code, order_id);
create index if not exists order_lines_variant on public.order_lines(store_code, variant_id);
create index if not exists financial_entries_order on public.financial_entries(store_code, order_id);
create index if not exists commerce_analytics_events_order on public.commerce_analytics_events(store_code, order_id) where order_id is not null;
