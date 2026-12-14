-- Session 16 (14 Dec 2026): rerun Saudi Arabia's nightly loop after 20261218108000 (the broken Taager read of
-- 14 Dec is partial again, so the 177 products it hid as "missing from the catalogue" are shown) and 20261218109000
-- (the rules reopen the wall laundry basket's delivery-included offer). The audit that follows must show 0 flagged.
select public.brain_daily_rerun('sa');
