-- Clean-up of 26 Dec 2026, 2 of 3: the space freed by 20261226190000 is given back. CLUSTER writes a table and its indexes
-- again without the empty room (it may run inside a transaction, VACUUM FULL may not). Not one row changes; the counts are checked.
set local lock_timeout = '20s';
set local statement_timeout = '240s';
do $$
declare t text; b bigint; a bigint;
begin
  if exists (select 1 from public.brain_runs where status not in ('done', 'awaiting_review', 'failed', 'cancelled')) then
    raise exception 'a build is open: run this when it has finished';
  end if;
  foreach t in array array['brain_product_analysis', 'brain_session_requests', 'price_audit_runs'] loop
    execute format('lock table public.%I in access exclusive mode', t);
    execute format('select coalesce(sum(hashtextextended(x::text, 0)::numeric), 0) %% 1000000007 + count(*) from public.%I x', t) into b;
    execute format('cluster public.%I using %I', t, t || '_pkey');
    execute format('alter table public.%I set without cluster', t);
    execute format('select coalesce(sum(hashtextextended(x::text, 0)::numeric), 0) %% 1000000007 + count(*) from public.%I x', t) into a;
    if a is distinct from b then raise exception '% changed while it was written again', t; end if;
    execute format('analyze public.%I', t);
  end loop;
  -- The scheduler's log belongs to Supabase, so it is emptied and its last 3 days are put back.
  if to_regclass('cron.job_run_details') is not null and has_table_privilege('cron.job_run_details', 'truncate') then
    execute 'create temp table cleanup_log on commit drop as select * from cron.job_run_details where start_time >= now() - interval ''3 days'' or end_time is null';
    execute 'truncate cron.job_run_details';
    execute 'insert into cron.job_run_details select * from cleanup_log';
  end if;
end $$;
