-- Takes 20270113101000_watch_on.sql back: the watcher's clock stands still, everything it knows stays.
do $$ begin perform cron.unschedule('yawmiyati-watch'); exception when others then null; end $$;
