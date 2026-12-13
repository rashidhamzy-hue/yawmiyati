-- Session 14 (13 Dec 2026): one by-hand run of the nightly loop in every store, four minutes apart, after the
-- main-picture hides (20261216110000) and with the reseller's delivery fee counted at the door. It rebuilds sets and
-- offers around the hidden products, re-reads Souq Waffar with its fee, re-prices by the rules, and saves a fresh
-- price audit, duplicates, main-picture, integrity and amount report for each store.
select public.brain_daily_rerun_all(now() + interval '3 minutes');
