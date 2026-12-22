-- Session 20 (22 Dec 2026), database diet 1 of 3. Approved by the owner on 22 Dec 2026: the prompts of finished session
-- builds and the scheduler's log older than 7 days. The database stood at 496 MB of the 500 MB the free plan allows.
-- Every row and every answer of brain_session_requests stays; only `params` (the prompt text) of an answered request of
-- a finished build is emptied. The table is written again from a copy so that its space is given back at once.
-- brain_housekeeping() does the same every night (job "yawmiyati-housekeeping"), so the tables do not grow back.
create or replace function public.brain_housekeeping() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_repeats integer := 0; v_prompts integer := 0; v_log integer := 0;
begin
  -- 1. A build writes one row for every Taager product it leaves out. Of a finished build, only the newest row of every
  --    different verdict per product is kept; a row that was researched, priced, written, decided or paid for always stays.
  with finished as (
    select id from public.brain_runs
     where status in ('done', 'awaiting_review', 'failed', 'cancelled') and updated_at < now() - interval '12 hours'),
  ranked as (
    select a.run_id, a.product_id, a.variation_id,
           (a.research is null and a.decision is null and a.content is null and a.owner_decision is null
             and coalesce(a.cost_microusd, 0) = 0 and a.run_id in (select id from finished)) as plain,
           row_number() over (partition by a.store_code, a.product_id, a.variation_id, a.stage,
             regexp_replace(a.reasons::text, '"spread≈[^"]*"(, )?', '', 'g') order by a.updated_at desc, a.run_id) as rn
      from public.brain_product_analysis a where a.stage in ('excluded', 'killed'))
  delete from public.brain_product_analysis a using ranked r
   where r.rn > 1 and r.plain and (a.run_id, a.product_id, a.variation_id) = (r.run_id, r.product_id, r.variation_id);
  get diagnostics v_repeats = row_count;
  -- 2. The prompt of an answered request of a finished build is never read again; its answer stays.
  update public.brain_session_requests q set params = '{}'::jsonb
    from public.brain_runs r
   where r.id = q.run_id and q.answered_at is not null and q.params <> '{}'::jsonb
     and r.status in ('done', 'awaiting_review', 'failed', 'cancelled') and r.updated_at < now() - interval '12 hours';
  get diagnostics v_prompts = row_count;
  -- 3. The scheduler's own log ("job ran", once a minute): 7 days.
  if to_regclass('cron.job_run_details') is not null then
    execute 'delete from cron.job_run_details where start_time < now() - interval ''7 days''';
    get diagnostics v_log = row_count;
  end if;
  return jsonb_build_object('repeated_rows', v_repeats, 'prompts', v_prompts, 'log_lines', v_log,
    'database_mb', pg_database_size(current_database()) / 1048576);
end $$;
revoke all on function public.brain_housekeeping() from public, anon, authenticated;
grant execute on function public.brain_housekeeping() to service_role;

do $$
declare n_before bigint; n_answers bigint; n_after bigint; n_answers_after bigint;
begin
  if exists (select 1 from public.brain_runs where status not in ('done', 'awaiting_review', 'failed', 'cancelled')) then
    raise exception 'a build is open: run the diet when it has finished';
  end if;
  lock table public.brain_session_requests in access exclusive mode;
  select count(*), count(answer) into n_before, n_answers from public.brain_session_requests;
  create temp table diet_requests on commit drop as select * from public.brain_session_requests;
  update diet_requests set params = '{}'::jsonb where answered_at is not null;
  truncate public.brain_session_requests;
  insert into public.brain_session_requests overriding system value select * from diet_requests;
  select count(*), count(answer) into n_after, n_answers_after from public.brain_session_requests;
  if n_after <> n_before or n_answers_after <> n_answers then raise exception 'requests lost: % of %, answers % of %', n_after, n_before, n_answers_after, n_answers; end if;
  if to_regclass('cron.job_run_details') is not null then
    execute 'delete from cron.job_run_details where start_time < now() - interval ''7 days''';
  end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'cron' and p.proname = 'schedule') then
    execute 'select cron.schedule($1, $2, $3)' using 'yawmiyati-housekeeping', '41 4 * * *', 'select public.brain_housekeeping();';
  end if;
end $$;
