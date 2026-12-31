-- Rollback-only test for 20270123120000_second_try.sql: one second try and no third, none after a good night, no page rebuild in the middle of a store's
-- own run, and the gate, the report and the owner's message notice a missed night from 04:15 UTC.
begin;
update public.catalogue_pause set since = null where one; -- as without the owner's pause (20270124090000)
do $$
declare d date := (now() at time zone 'utc')::date; morning timestamptz := (d + time '04:20') at time zone 'UTC'; early timestamptz := (d + time '04:10') at time zone 'UTC'; r jsonb; s text; v text; w text; f text; m timestamptz;
begin
  delete from public.brain_daily_kicks where day >= d; delete from public.brain_health where trigger = 'schedule'; update public.brain_settings set daily_loop_enabled = true where true;
  foreach s in array array['sa', 'ae', 'om', 'eg', 'iq'] loop v := public.brain_daily_next_store(d); if v is distinct from s then raise exception 'first tries: % instead of %', v, s; end if; end loop;
  if public.brain_daily_next_store(d) is not null then raise exception 'a second try before the first is over'; end if;
  -- Twenty minutes later: sa left no record, om a red one, eg is still within its eight minutes, the others are good. A red record of the day before is not this night's.
  update public.brain_daily_kicks set tried_at = now() - case store_code when 'sa' then interval '20 minutes' when 'eg' then interval '7 minutes' else interval '15 minutes' end where day = d;
  insert into public.brain_health(checked_at, trigger, store_code, ok, results, cost_microusd) values
    (now() - interval '26 hours', 'schedule', 'sa', true, '[]', 0), (now() - interval '14 minutes', 'schedule', 'ae', true, '[]', 0), (now() - interval '14 minutes', 'schedule', 'iq', true, '[]', 0),
    (now() - interval '14 minutes', 'schedule', 'om', false, '[{"name":"nightly price_audit","ok":false,"detail":"failed"}]', 0), (now() - interval '26 hours', 'schedule', 'ae', false, '[]', 0);
  v := public.brain_daily_next_store(d); w := public.brain_daily_next_store(d);
  if v is distinct from 'sa' or w is distinct from 'om' then raise exception 'second tries: %, %', v, w; end if;
  if public.brain_daily_next_store(d) is not null then raise exception 'eg was tried again too early, or a good store'; end if;
  update public.brain_daily_kicks set tried_at = now() - interval '20 minutes' where day = d and store_code in ('sa', 'om');
  if public.brain_daily_next_store(d) is not null then raise exception 'a third try'; end if;
  update public.brain_settings set daily_loop_enabled = false where store_code = 'eg'; update public.brain_daily_kicks set tried_at = now() - interval '9 minutes' where store_code = 'eg';
  if public.brain_daily_next_store(d) is not null then raise exception 'a store whose loop is off was tried again'; end if;
  update public.brain_settings set daily_loop_enabled = true where store_code = 'eg'; if public.brain_daily_next_store(d) is distinct from 'eg' then raise exception 'eg had no second try'; end if;

  -- The rebuild waits for the store's own run, keeps the change, and comes as soon as the run has left its record.
  delete from public.public_snapshot_changes where true; update public.stores set catalog_release_enabled = true where true; update public.brain_daily_kicks set tried_at = now() - interval '1 hour' where true;
  update public.public_snapshot set built_at = now(), valid_until = now() + interval '1 hour', last_error = null where true;
  insert into public.public_snapshot_changes(at, soft, store_code) values (now(), false, 'sa'), (now(), false, 'ae'); update public.brain_daily_kicks set tried_at = now() - interval '1 minute' where store_code = 'sa' and day = d;
  r := public.public_snapshot_refresh_due();
  if not exists (select 1 from jsonb_array_elements(r) e where e->>'store' = 'sa' and e->>'waits' = 'true') or not exists (select 1 from jsonb_array_elements(r) e where e->>'store' = 'ae' and e->>'waits' is null) then raise exception 'in the middle of a run: %', r; end if;
  if not exists (select 1 from public.public_snapshot_changes where store_code = 'sa') then raise exception 'the change was lost'; end if;
  update public.public_snapshot set valid_until = now() + interval '1 minute' where store_code = 'sa'; r := public.public_snapshot_refresh_due();
  if not exists (select 1 from jsonb_array_elements(r) e where e->>'store' = 'sa' and e->>'waits' is null) then raise exception 'a lapsing copy waited: %', r; end if;
  update public.public_snapshot set built_at = now(), valid_until = now() + interval '1 hour' where true; insert into public.public_snapshot_changes(at, soft, store_code) values (now(), false, 'sa');
  insert into public.brain_health(checked_at, trigger, store_code, ok, results, cost_microusd) values (now(), 'schedule', 'sa', true, '[]', 0); r := public.public_snapshot_refresh_due();
  if not exists (select 1 from jsonb_array_elements(r) e where e->>'store' = 'sa' and e->>'waits' is null) then raise exception 'after the run it still waits: %', r; end if;
  -- A run that died without a record holds the pages 150 seconds, not longer.
  delete from public.brain_health where store_code = 'sa' and checked_at = now(); update public.brain_daily_kicks set tried_at = now() - interval '151 seconds' where store_code = 'sa' and day = d;
  update public.public_snapshot set built_at = now(), valid_until = now() + interval '1 hour' where true; insert into public.public_snapshot_changes(at, soft, store_code) values (now(), false, 'sa'); r := public.public_snapshot_refresh_due();
  if not exists (select 1 from jsonb_array_elements(r) e where e->>'store' = 'sa' and e->>'waits' is null) then raise exception 'a dead run holds the pages: %', r; end if;

  -- The gate: yesterday's good night counts until 04:15 UTC, not after; the line on prices keeps its own time.
  delete from public.brain_health where trigger = 'schedule'; insert into public.brain_health(checked_at, trigger, store_code, ok, results, cost_microusd) values (morning - interval '24 hours', 'schedule', 'sa', true, '[]', 0);
  if (select l.why from public.launch_lines_now('sa', false, early) l where l.line = 'night') is not null then raise exception 'red before the second try is over'; end if;
  if (select l.ok or l.why <> 'missing' from public.launch_lines_now('sa', false, morning) l where l.line = 'night') then raise exception 'a missed night is green'; end if;
  if (select l.why = 'old' from public.launch_lines_now('sa', false, morning) l where l.line = 'prices_offers') and (select l.why is distinct from 'old' from public.launch_lines_now('sa', false, early) l where l.line = 'prices_offers') then raise exception 'one missed night stopped the ads'; end if;
  -- The owner's message, at 04:20 and not at 04:10; it closes when the run done by hand is good.
  delete from public.owner_channel_problems where kind = 'nightly'; perform public.owner_channel_checks(early); if exists (select 1 from public.owner_channel_problems where key = 'nightly:sa' and closed_at is null) then raise exception 'told too early'; end if;
  perform public.owner_channel_checks(morning); if not exists (select 1 from public.owner_channel_problems where key = 'nightly:sa' and closed_at is null and detail->'steps' ? 'missing') then raise exception 'the missed night was not noticed'; end if;
  insert into public.brain_health(checked_at, trigger, store_code, ok, results, cost_microusd) values (morning + interval '1 hour', 'schedule', 'sa', true, '[]', 0);
  if not (select l.ok from public.launch_lines_now('sa', false, morning + interval '2 hours') l where l.line = 'night') then raise exception 'red after a good run by hand'; end if;
  m := morning + interval '2 hours'; perform public.owner_channel_checks(m); perform public.owner_channel_checks(m + interval '20 minutes');
  if exists (select 1 from public.owner_channel_problems where key = 'nightly:sa' and closed_at is null) then raise exception 'the problem stays open'; end if;
  foreach f in array array['brain_daily_next_store(date)', 'brain_daily_rerun(text)', 'public_snapshot_refresh_due()'] loop
    if has_function_privilege('anon', 'public.' || f, 'execute') or has_function_privilege('authenticated', 'public.' || f, 'execute') then raise exception 'open to strangers: %', f; end if; end loop;
end $$;
rollback;
