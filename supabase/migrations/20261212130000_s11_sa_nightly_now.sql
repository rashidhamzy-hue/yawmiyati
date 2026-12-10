-- Session 11 (10 Dec 2026): run Saudi's nightly loop once now, so the order-site check reads the Saudi order site
-- again after the owner's "Taager add all" (the last read was 06:31 UTC, with 105 products missing). Products now on
-- the site come back by themselves. AI is paused (brain_ai_paused() = true), so the run makes no paid call; the file
-- does nothing if the pause is off: it must never be the reason a paid review runs.
do $$
declare v_url text; v_secret text;
begin
  if not public.brain_ai_paused() then raise notice 's11: AI is not paused; the nightly loop is not started from here'; return; end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  if v_url is null or v_secret is null or v_url !~ '^https://' then raise notice 's11: no daily URL or secret'; return; end if;
  perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret),
                        body := jsonb_build_object('store', 'sa', 'action', 'run'), timeout_milliseconds := 150000);
end $$;
