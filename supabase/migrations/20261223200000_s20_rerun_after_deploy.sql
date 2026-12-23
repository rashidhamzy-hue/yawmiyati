-- Session 20 (23 Dec 2026): the nightly loop once more in every store, to prove the shorter Saudi run (applied after the deploy).
select public.brain_daily_rerun_all(now() + interval '2 minutes');
