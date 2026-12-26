-- Clean-up of 26 Dec 2026 (approved by the owner that day), 1 of 3: old working data. The database stood at 336 MB of 500 MB.
-- brain_housekeeping() gets three more steps, so that the tables stay small, and runs once here:
--   * a "shortlisted" row of a finished build that nobody researched, priced or decided goes when a newer row says what
--     became of the product (two failed Saudi builds of early December left 4,871 of them);
--   * the working figures (economics) of products a finished build left out are emptied: they repeat Taager's catalogue. The row, its
--     stage, reasons, flags and score stay. The newest build of each store keeps them, because the owner's page shows that build;
--   * the per-product lines of old price audits go; the two newest audits of each store stay whole, and every audit keeps
--     its date, counts and sets. The scheduler's log is kept 3 days (was 7).
-- No row's updated_at changes: ceiling-report.sql and session-pick.sql read the newest row by that date.
create or replace function public.brain_housekeeping() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_repeats integer := 0; v_prompts integer := 0; v_log integer := 0; v_short integer := 0; v_figures integer := 0; v_audits integer := 0;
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
  -- 3. "Shortlisted" in a build that ended before it looked at the product, when a newer row exists for the product.
  with newest as (
    select store_code, product_id, max(updated_at) as at from public.brain_product_analysis group by 1, 2)
  delete from public.brain_product_analysis a using newest n, public.brain_runs r
   where a.stage = 'shortlisted' and (n.store_code, n.product_id) = (a.store_code, a.product_id) and a.updated_at < n.at
     and a.research is null and a.decision is null and a.content is null and a.owner_decision is null and coalesce(a.cost_microusd, 0) = 0
     and r.id = a.run_id and r.status in ('done', 'awaiting_review', 'failed', 'cancelled') and r.updated_at < now() - interval '12 hours';
  get diagnostics v_short = row_count;
  -- 4. The working figures of a product a finished build left out; never those of the store's newest build.
  update public.brain_product_analysis a set economics = '{}'::jsonb
    from public.brain_runs r
   where a.stage in ('excluded', 'killed') and a.economics <> '{}'::jsonb
     and a.research is null and a.decision is null and a.content is null and a.owner_decision is null and coalesce(a.cost_microusd, 0) = 0
     and r.id = a.run_id and r.status in ('done', 'awaiting_review', 'failed', 'cancelled') and r.updated_at < now() - interval '12 hours'
     and exists (select 1 from public.brain_runs l where l.store_code = r.store_code and l.created_at > r.created_at);
  get diagnostics v_figures = row_count;
  -- 5. The per-product lines of old price audits: only the newest audit of a store is ever read; two are kept.
  update public.price_audit_runs p set result = p.result || '{"rows": [], "rows_trimmed": true}'::jsonb
    from (select store_code, audited_at, row_number() over (partition by store_code order by audited_at desc) as rn from public.price_audit_runs) k
   where (k.store_code, k.audited_at) = (p.store_code, p.audited_at) and k.rn > 2 and not (p.result ? 'rows_trimmed');
  get diagnostics v_audits = row_count;
  -- 6. The scheduler's own log ("job ran", once a minute): 3 days.
  if to_regclass('cron.job_run_details') is not null then
    execute 'delete from cron.job_run_details where start_time < now() - interval ''3 days''';
    get diagnostics v_log = row_count;
  end if;
  return jsonb_build_object('repeated_rows', v_repeats, 'prompts', v_prompts, 'old_shortlists', v_short, 'left_out_figures', v_figures,
    'audits_trimmed', v_audits, 'log_lines', v_log, 'database_mb', pg_database_size(current_database()) / 1048576);
end $$;
revoke all on function public.brain_housekeeping() from public, anon, authenticated;
grant execute on function public.brain_housekeeping() to service_role;

-- The old "page could not be written" proposals in the owner's queue are closed. The product is not judged: the row says so
-- (closed_unwritten), has no "rejected_by_claude", and brain_daily_candidates skips it as a verdict.
do $$
declare n integer; f text; g text;
begin
  update public.brain_product_analysis a
     set owner_decision = 'rejected', decided_by = null, decided_via = 'claude', decided_at = now(),
         decision = coalesce(a.decision, '{}'::jsonb) || jsonb_build_object('closed_unwritten', 'Clean-up, 26 Dec 2026: no page was written; the product may be picked again.')
    from public.brain_runs r
   where r.id = a.run_id and r.status = 'awaiting_review' and a.stage = 'selected' and a.owner_decision is null
     and jsonb_typeof(a.content) = 'object' and a.content ? 'error';
  get diagnostics n = row_count;
  raise notice 'proposals closed: %', n;
  update public.brain_runs r set status = 'done', finished_at = coalesce(r.finished_at, now())
   where r.status = 'awaiting_review'
     and exists (select 1 from public.brain_product_analysis a where a.run_id = r.id and a.decision ? 'closed_unwritten')
     and not exists (select 1 from public.brain_product_analysis a where a.run_id = r.id and a.stage = 'selected' and a.owner_decision is null);
  select pg_get_functiondef(p.oid) into f from pg_proc p where p.proname = 'brain_daily_candidates' and p.pronamespace = 'public'::regnamespace;
  if f not like '%closed_unwritten%' then
    g := replace(f, 'a.owner_decision = ''rejected'')', 'a.owner_decision = ''rejected'' and not (coalesce(a.decision, ''{}''::jsonb) ? ''closed_unwritten''))');
    if g = f then raise exception 'brain_daily_candidates: the line to change was not found'; end if;
    execute g;
  end if;
end $$;

select public.brain_housekeeping();
