-- Saudi Arabia's nightly work once more. The run of 20:53 UTC on 29 December 2026 saved its price audit and was then cut off at 150 seconds
-- during the duplicate check; the store check and the daily-offer inputs are now read from costs worked out once too.
select public.brain_daily_rerun('sa');
