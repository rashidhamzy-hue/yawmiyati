-- The owner paused the catalogue work on 31 Dec 2026. The pause goes on where the owner has already switched the night off (the real database);
-- a practice copy, where the night's job runs, stays as it is. It ends with the button on /admin.
select public.catalogue_pause_start() where exists (select 1 from cron.job j where j.jobname = 'yawmiyati-brain-daily' and not j.active);
