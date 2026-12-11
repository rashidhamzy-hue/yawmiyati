-- Session 13b (11 Dec 2026): one more by-hand nightly run of the Saudi store, to save a price audit after the
-- offer-rule fix (refused inside the nightly window by brain_daily_rerun itself).
select public.brain_daily_rerun('sa');
