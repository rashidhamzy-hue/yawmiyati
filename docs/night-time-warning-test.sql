-- Rollback-only test for 20270128100000_night_time_warning.sql: a night above 100 of its 150 seconds is told once, and closes after a shorter one.
begin;
update public.catalogue_pause set since = null, ended_at = null where one; -- as without the owner's pause (20270124090000)
do $$
declare d date := (now() at time zone 'utc')::date; morning timestamptz := (d + time '04:20') at time zone 'UTC'; j jsonb; g text; n integer;
begin
  delete from public.brain_health where trigger = 'schedule'; delete from public.owner_channel_problems where true; delete from public.owner_channel_outbox where kind in ('night_long', 'nightly');
  update public.stores set catalog_release_enabled = true where true;
  insert into public.brain_health(checked_at, trigger, store_code, ok, results, cost_microusd) select morning - interval '24 hours', 'schedule', s.code, true, '[]', 0 from public.stores s;
  insert into public.brain_health(checked_at, trigger, store_code, ok, results, cost_microusd) values
    (morning - interval '50 minutes', 'schedule', 'sa', true, '[{"name":"nightly time_work","ok":true,"ms":112400},{"name":"nightly time_checks","ok":true,"ms":61000}]', 0),
    (morning - interval '46 minutes', 'schedule', 'ae', true, '[{"name":"nightly time_work","ok":true,"ms":99900},{"name":"nightly standing_offers","ok":true,"ms":140000}]', 0),
    (morning - interval '42 minutes', 'schedule', 'om', false, '[{"name":"nightly time_work","ok":true,"ms":130000},{"name":"nightly price_audit","ok":false,"ms":1}]', 0),
    (morning - interval '38 minutes', 'schedule', 'eg', true, '[{"name":"nightly price_audit","ok":true,"ms":1}]', 0);
  select l.ok::text || coalesce(l.why, '') into g from public.launch_lines_now('sa', false, morning) l where l.line = 'night';
  perform public.owner_channel_checks(morning); perform public.owner_channel_checks(morning + interval '20 minutes');
  -- Saudi Arabia only: the Emirates are under it, Oman has a step that failed (told by itself), Egypt ran with older code, Iraq did not run.
  select count(*), min(payload->>'stores') into n, g from public.owner_channel_outbox where kind = 'night_long';
  if n <> 1 or g::jsonb <> '[{"store":"sa","n":112}]' then raise exception 'told % times: %', n, g; end if;
  select payload->'stores' into j from public.owner_channel_outbox where kind = 'nightly';
  if (select jsonb_agg(x->>'store' order by x->>'store') from jsonb_array_elements(j) x) <> '["iq","om"]' then raise exception 'the red nights: %', j; end if;
  if not (select l.ok from public.launch_lines_now('sa', false, morning) l where l.line = 'night') then raise exception 'a long night that finished closed the gate'; end if;
  insert into public.brain_health(checked_at, trigger, store_code, ok, results, cost_microusd) values (morning + interval '1 hour', 'schedule', 'sa', true, '[{"name":"nightly time_work","ok":true,"ms":70000}]', 0);
  perform public.owner_channel_checks(morning + interval '2 hours');
  if exists (select 1 from public.owner_channel_problems where kind = 'night_long' and closed_at is null) then raise exception 'it stays open after a short night'; end if;
  -- While the catalogue is paused there is no night to judge.
  update public.catalogue_pause set since = now() where one; insert into public.brain_health(checked_at, trigger, store_code, ok, results, cost_microusd) values (morning + interval '3 hours', 'schedule', 'ae', true, '[{"name":"nightly time_work","ok":true,"ms":149000}]', 0);
  perform public.owner_channel_checks(morning + interval '4 hours'); if exists (select 1 from public.owner_channel_problems where key = 'night_long:ae' and closed_at is null) then raise exception 'told during the pause'; end if;
end $$;
rollback;
