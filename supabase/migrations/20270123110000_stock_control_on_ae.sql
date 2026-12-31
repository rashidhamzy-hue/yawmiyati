-- G1, UAE, file 1 of the run sheet: stock control on (owner's yes, 31 Dec 2026). No store opens without it; no store opens by this.
update public.stock_rules set enabled = true, changed_at = now() where store_code = 'ae' and not enabled;
select public.stock_counts_refresh('ae');
select public.stock_follow('ae');
select public.stock_steps_refresh('ae');
select public.stock_mark('ae');
select step, count(*) from public.stock_steps where store_code = 'ae' group by step;
