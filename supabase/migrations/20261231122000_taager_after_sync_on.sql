-- Switches the after-sync work on (docs/handoff/TAAGER-DEALS-2026-12-27.md). Apply this one only after yawmiyati-daily is deployed with
-- the action "after_sync": the older function would answer an action it does not know with a whole nightly run.
select cron.schedule('yawmiyati-after-sync', '* * * * *', 'select public.taager_after_sync_tick();');
