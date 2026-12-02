-- 2 Dec 2026: the first shopper-review run (20 pages) was refused by the cost ledger's list of steps, so every page
-- counted as failed and its cost (US$0.009133) was not recorded. "review" is now a ledger step, and the unrecorded
-- cost is written once so the monthly budget stays exact.
alter table public.brain_cost_ledger drop constraint if exists brain_cost_ledger_step_check;
alter table public.brain_cost_ledger add constraint brain_cost_ledger_step_check
  check (step = any (array['field_mapping', 'research', 'content', 'pictures', 'smoke', 'review', 'other']));
insert into public.brain_cost_ledger(run_id, store_code, step, item_ref, model, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, web_searches, cost_microusd)
select null, 'sa', 'review', 'review:first run 2 Dec (20 pages, not recorded at the time)', 'claude-haiku-5-5', 0, 0, 0, 0, 0, 9133
 where not exists (select 1 from public.brain_cost_ledger where item_ref = 'review:first run 2 Dec (20 pages, not recorded at the time)');
