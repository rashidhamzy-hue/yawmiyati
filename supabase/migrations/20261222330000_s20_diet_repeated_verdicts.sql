-- Session 20 (22 Dec 2026), database diet 3 of 3. Approved by the owner on 22 Dec 2026: the repeated rows of products a
-- build left out. Every build wrote one row per Taager product, so one verdict stood there up to 80 times.
-- Kept: every row of any other stage; every row that was researched, priced, written, decided or paid for; and the newest
-- row of every different verdict per product. The same rule as brain_housekeeping(). Written again from a copy so that the
-- space (229 MB with its indexes) is given back at once.
do $$
declare n_other bigint; n_verdicts bigint; n_after bigint; n_verdicts_after bigint;
begin
  if exists (select 1 from public.brain_runs where status not in ('done', 'awaiting_review', 'failed', 'cancelled')) then
    raise exception 'a build is open: run the diet when it has finished';
  end if;
  lock table public.brain_product_analysis in access exclusive mode;
  create temp table diet_keys on commit drop as
    select run_id, product_id, variation_id, plain,
           row_number() over (partition by store_code, product_id, variation_id, stage, verdict order by updated_at desc, run_id) as rn
      from (select run_id, store_code, product_id, variation_id, stage, updated_at,
                   regexp_replace(reasons::text, '"spread≈[^"]*"(, )?', '', 'g') as verdict,
                   (research is null and decision is null and content is null and owner_decision is null and coalesce(cost_microusd, 0) = 0) as plain
              from public.brain_product_analysis where stage in ('excluded', 'killed')) x;
  select count(*) into n_other from public.brain_product_analysis where stage not in ('excluded', 'killed');
  select count(*) into n_verdicts from diet_keys where rn = 1 or not plain;
  create temp table diet_keep on commit drop as
    select a.* from public.brain_product_analysis a where a.stage not in ('excluded', 'killed')
    union all
    select a.* from public.brain_product_analysis a join diet_keys k using (run_id, product_id, variation_id) where k.rn = 1 or not k.plain;
  truncate public.brain_product_analysis;
  insert into public.brain_product_analysis select * from diet_keep;
  select count(*) filter (where stage not in ('excluded', 'killed')), count(*) filter (where stage in ('excluded', 'killed'))
    into n_after, n_verdicts_after from public.brain_product_analysis;
  if n_after <> n_other or n_verdicts_after <> n_verdicts then raise exception 'rows lost: % of %, verdicts % of %', n_after, n_other, n_verdicts_after, n_verdicts; end if;
end $$;
analyze public.brain_product_analysis;
analyze public.supplier_offers;
analyze public.brain_session_requests;
