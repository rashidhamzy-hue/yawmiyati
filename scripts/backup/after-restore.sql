-- Run this at once after a whole backup was restored into a database that will be used (docs/handoff/DATABASE-BACKUP.md). A backup brings the store back as it was at that
-- minute: open, with every scheduled job running and with messages that were waiting. The launch gate does not stop that, because a restore loads the rows before the triggers.
-- After this nothing sells, nothing runs and nothing old is sent; the owner opens again through the launch gate.
do $$
declare j record;
begin
  update public.stores set checkout_enabled = false where checkout_enabled;
  update public.mail_settings set sending = false where sending;
  update public.owner_channel_outbox set sent_at = now(), last_error = 'from a backup' where sent_at is null;
  if to_regprocedure('cron.alter_job(bigint,text,text,text,text,boolean)') is not null then
    for j in select jobid from cron.job where active loop execute format('select cron.alter_job(job_id := %s, active := false)', j.jobid); end loop;
  else update cron.job set active = false where active; end if;
end $$;
