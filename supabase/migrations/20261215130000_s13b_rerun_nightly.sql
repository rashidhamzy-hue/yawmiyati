-- Session 13b (11 Dec 2026): one by-hand run of the nightly loop in every store, four minutes apart, starting three
-- minutes after this is applied (outside the nightly window). It proves the new nightly steps (duplicates, main
-- pictures, integrity) and saves a fresh price audit after the re-price fix.
select public.brain_daily_rerun_all(now() + interval '3 minutes');
