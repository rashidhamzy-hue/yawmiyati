-- Saudi Arabia's nightly work once more: on 29 December 2026 at 20:21 UTC it was cut off at 150 seconds, before its price audit was saved
-- and before the store check, the duplicate, picture and page checks. store_read_once (20270102096000) is what makes it fit now.
select public.brain_daily_rerun('sa');
