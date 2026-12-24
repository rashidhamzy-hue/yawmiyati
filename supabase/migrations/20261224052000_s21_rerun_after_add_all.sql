-- Session 21 (24 Dec 2026): the owner ran the four "Taager add all" blocks of session 20 (eg 16, sa 9, om 4, ae 1): look for the
-- products on the order sites again, one store every 4 minutes.
select public.brain_daily_rerun_all(now() + interval '2 minutes');
