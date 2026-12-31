-- G1, Saudi, file 1 of the run sheet: stock control on (owner's yes, 31 Dec 2026). No store opens without it; no store opens by this.
update public.stock_rules set enabled = true, changed_at = now() where store_code = 'sa' and not enabled;
select public.stock_counts_refresh('sa');
select public.stock_follow('sa');
select public.stock_steps_refresh('sa');
select public.stock_mark('sa');
select step, count(*) from public.stock_steps where store_code = 'sa' group by step;
