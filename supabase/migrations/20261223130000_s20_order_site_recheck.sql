-- Session 20 (23 Dec 2026): the owner ran "Taager add all" and a Taager sync; every store checks its order site again, one every four minutes.
select public.brain_daily_rerun_all(now() + interval '2 minutes');
