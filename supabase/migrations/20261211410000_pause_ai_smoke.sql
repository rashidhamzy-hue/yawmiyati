-- 7 Dec 2026 (session 9): the owner's Anthropic credit is paused until he recharges on 16 Dec (spend limit: $0).
-- The 7 Dec pause switched off the hourly upkeep jobs (8 and 9) but missed the scheduled smoke test, which makes three
-- paid calls (research, page, pictures; about $0.03) every Monday and Thursday. It is switched off here by name.
-- The same test also runs after every brain deploy: do not deploy the brain functions until the credit is back.
-- When the owner says he has recharged: select cron.alter_job(jobid, active := true) from cron.job
--   where jobname in ('yawmiyati-brain-smoke', 'yawmiyati-upkeep-review', 'yawmiyati-upkeep-revise');
do $$
declare j bigint;
begin
  -- The test database's scheduler stand-in has no alter_job; the real pg_cron does.
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'cron' and p.proname = 'alter_job') then
    for j in select jobid from cron.job where jobname = 'yawmiyati-brain-smoke' loop
      execute 'select cron.alter_job($1, active := false)' using j;
    end loop;
  end if;
end $$;
