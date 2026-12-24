-- Session 21 (24 Dec 2026, 06:21 UTC): the owner synced all five stores again and ran the four "Taager add all" blocks (eg 10, sa 4,
-- om 5, ae 2): look for the products on the order sites again, one store every 4 minutes.
select public.brain_daily_rerun_all(now() + interval '2 minutes');
