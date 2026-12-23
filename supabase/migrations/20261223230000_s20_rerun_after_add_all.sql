-- Session 20 (23 Dec 2026): the owner ran the seven "Taager add all" blocks: look for the products on the order sites again, one store every 4 minutes.
select public.brain_daily_rerun_all(now() + interval '2 minutes');
