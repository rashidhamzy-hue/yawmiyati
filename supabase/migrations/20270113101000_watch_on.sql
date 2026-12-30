-- The watcher's clock, after yawmiyati-watch and the Telegram function are deployed (docs/handoff/WATCH.md). Off again: select cron.unschedule('yawmiyati-watch');
select cron.schedule('yawmiyati-watch', '*/5 * * * *', 'select public.watch_tick();');
