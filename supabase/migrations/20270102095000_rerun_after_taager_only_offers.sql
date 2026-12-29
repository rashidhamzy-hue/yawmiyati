-- Step 5 of docs/handoff/TAAGER-ONLY-OFFERS-2027-01-02.md: the nightly work once for each store, one store every 4 minutes, Saudi Arabia
-- first, so that quantity prices, pairs and price cuts are made anew by the rules of 20270102092000 without waiting for the night.
-- Nothing is scheduled between 03:15 and 04:05 UTC (brain_daily_rerun refuses then).
select public.brain_daily_rerun_all(now() + interval '2 minutes');
