-- Session 16 (15 Dec 2026): rerun Saudi Arabia's nightly loop once the re-price holds no price more than 15% above the
-- cheapest identical item (economics.ts, deployed by the merge) and after 20261218115000; the audit must show 0 flagged.
select public.brain_daily_rerun('sa');
