-- Rollback-only test for 20270124090000_catalogue_pause.sql and 20270124092000_pause_stock_stands_still.sql: the night does not start, no message or problem about syncs, nights and lost products, every
-- product stays, no store opens (customers or test window), the other alarms go on, only the owner ends it, and then everything is as before.
begin;
do $$
declare night timestamptz := ((now() at time zone 'utc')::date + time '04:30') at time zone 'UTC'; before text; r jsonb; s text; n integer; n0 integer; j boolean; u uuid := gen_random_uuid();
begin
  update public.catalogue_pause set since = null, ended_at = null where one; delete from public.owner_channel_problems where kind in ('nightly', 'sync_late', 'sync_closed'); delete from public.owner_channel_outbox where sent_at is null;
  update public.stores set catalog_release_enabled = true where not catalog_release_enabled; update public.stores set checkout_enabled = false where checkout_enabled;
  delete from public.brain_health where trigger = 'schedule'; insert into public.brain_health(checked_at, trigger, store_code, ok, results, cost_microusd) select night - interval '30 hours', 'schedule', code, true, '[]', 0 from public.stores;
  -- A store whose last sync is ten days old. Without the pause it is "closed" and its night is missed.
  update public.taager_catalog set synced_at = synced_at - interval '10 days' where market = 'sa'; update public.taager_sync_batches set completed_at = completed_at - interval '10 days' where market = 'sa' and completed_at is not null;
  if exists (select 1 from public.taager_catalog where market = 'sa') and public.store_sync_step('sa') <> 'closed' then raise exception 'the store is not late: %', public.store_sync_step('sa'); end if;
  perform public.owner_channel_checks(night);
  if not exists (select 1 from public.owner_channel_problems where key = 'nightly:sa' and closed_at is null) then raise exception 'a missed night is not noticed without the pause'; end if;
  insert into public.owner_channel_problems(key, kind, store_code, detail, bad, opened_at, seen_at) values ('dry_order:qa', 'dry_order', 'sa', '{}', 2, now(), now());

  -- The gate must refuse by itself: the older guard on offers nobody confirmed is not asked in this test.
  alter table public.stores disable trigger taager_offer_opening_guard;
  -- Never with an open store.
  alter table public.stores disable trigger user; update public.stores set checkout_enabled = true where code = 'om';
  begin perform public.catalogue_pause_start(); raise exception 'paused with an open store'; exception when invalid_parameter_value then null; end;
  update public.stores set checkout_enabled = false where code = 'om'; alter table public.stores enable trigger user; alter table public.stores disable trigger taager_offer_opening_guard;

  perform public.catalogue_pause_start();
  if not public.catalogue_paused() then raise exception 'not paused'; end if;
  if exists (select 1 from public.owner_channel_problems where kind in ('nightly', 'sync_late', 'sync_closed') and opened_at is not null and closed_at is null) then raise exception 'a late sync or a missed night is still a problem'; end if;
  if not exists (select 1 from public.owner_channel_problems where key = 'dry_order:qa' and closed_at is null) then raise exception 'another alarm was closed'; end if;
  if exists (select 1 from public.owner_channel_outbox where sent_at is null and (kind in ('nightly', 'products_lost') or dedupe like 'sync:%')) then raise exception 'an old message still waits'; end if;
  -- A week of checks: nothing about syncs, nights or lost products, even when the page list shrinks.
  update public.owner_channel_shown set listings = listings || array(select gen_random_uuid() from generate_series(1, 50)), seen_at = now() - interval '30 days' where true;
  select count(*) into n0 from public.owner_channel_outbox;
  for n in 1..7 loop perform public.owner_channel_checks(night + make_interval(days => n)); end loop;
  if exists (select 1 from public.owner_channel_problems where kind in ('nightly', 'sync_late', 'sync_closed') and opened_at is not null and closed_at is null)
     or exists (select 1 from public.owner_channel_outbox where kind in ('nightly', 'products_lost') and sent_at is null or dedupe like 'sync:%' and sent_at is null) then raise exception 'told during the pause'; end if;
  -- An alarm that has nothing to do with the catalogue is still told.
  if not public.owner_channel_problem(now(), 'order_site:qa', 'order_site', 'sa', true, '{}') then raise exception 'another alarm is silent'; end if;

  if public.brain_daily_kick() <> 0 or public.brain_daily_rerun('sa') <> 0 then raise exception 'the night starts'; end if;
  if exists (select 1 from public.brain_daily_kicks where tried_at >= now()) then raise exception 'a start was written down'; end if;
  if exists (select 1 from public.brain_listing_state('sa') where hidden_reason in ('stale_sync', 'few_left_old_sync')) then raise exception 'a product hides because of the old sync'; end if;
  if exists (select 1 from public.taager_catalog where market = 'sa') and public.store_sync_step('sa') <> 'paused' then raise exception 'step %', public.store_sync_step('sa'); end if;
  if public.taager_in_sync('sa')->'why' ? 'old_sync' then raise exception 'the comparison calls the sync old'; end if;
  r := public.store_state_report('sa'); if r->>'catalogue_paused_since' is null or r->'stores'->'sa'->'night'->>'missed' = 'true' then raise exception 'the report: %', r; end if;

  insert into public.stock_rules(store_code, enabled) select code, true from public.stores on conflict (store_code) do update set enabled = true;
  -- Stock control: a hundred days of pause take no piece away; a count read during the pause is used as it is; without the pause the guess grows.
  insert into public.stock_counts(store_code, sku, pieces, likely, read_at, others_per_day) values ('sa', 'QA-PAUSE', 100, 100, (select since from public.catalogue_pause) - interval '1 day', 5) on conflict (store_code, sku) do update set pieces = 100, likely = 100, read_at = excluded.read_at, others_per_day = 5;
  select l.pieces_left into n from public.stock_left('sa', array['QA-PAUSE'], now()) l; if n is null or n < 1 or n > 95 then raise exception 'pieces left when the pause begins: %', n; end if;
  if (select l.pieces_left from public.stock_left('sa', array['QA-PAUSE'], now() + interval '100 days') l) is distinct from n then raise exception 'the pause takes pieces away'; end if;
  update public.stock_counts set read_at = now() + interval '1 day' where store_code = 'sa' and sku = 'QA-PAUSE';
  if (select l.pieces_left from public.stock_left('sa', array['QA-PAUSE'], now() + interval '9 days') l) is distinct from 100 then raise exception 'a count of the pause is not used as it is'; end if;
  foreach s in array array['sa', 'ae', 'om', 'eg', 'iq'] loop
    foreach j in array array[true, false] loop r := public.launch_gate(s, j);
      if (r->>'ready')::boolean or (select count(*) from jsonb_array_elements(r->'lines') l where l->>'why' = 'paused' and l->>'line' in ('taager_file', 'prices_offers', 'night') and not (l->>'ok')::boolean) <> 3 then raise exception 'the gate of % (test %): %', s, j, r; end if; end loop;
    begin update public.stores set checkout_enabled = true where code = s; raise exception 'opened %', s; exception when invalid_parameter_value then if sqlerrm not like 'launch_gate:%taager_file%' then raise; end if; end;
    begin perform public.launch_window_open(s); raise exception 'a test window in %', s; exception when invalid_parameter_value or insufficient_privilege then null; end;
  end loop;

  -- Only the owner ends it. The night runs again and this last night is not called missed.
  perform set_config('request.jwt.claim.sub', u::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
  begin perform public.owner_catalogue_resume(); raise exception 'a stranger ended the pause'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub', '', true); perform set_config('request.jwt.claims', '', true);
  if has_function_privilege('anon', 'public.owner_catalogue_resume()', 'execute') or has_function_privilege('authenticated', 'public.catalogue_pause_start(timestamptz)', 'execute') or has_function_privilege('anon', 'public.catalogue_paused()', 'execute')
     or has_table_privilege('authenticated', 'public.catalogue_pause', 'select') then raise exception 'open to strangers'; end if;
end $$;
-- The owner's button, played with an owner of the test's own.
create or replace function public.owner_alert_owner() returns boolean language sql stable security definer set search_path = '' as 'select true';
do $$
declare night timestamptz := ((now() at time zone 'utc')::date + time '04:30') at time zone 'UTC';
begin
  if public.owner_catalogue_resume()->>'ended' <> 'true' then raise exception 'the button found no pause'; end if;
  if public.catalogue_paused() then raise exception 'the button did not end it'; end if;
  if not (select active from cron.job where jobname = 'yawmiyati-brain-daily') then raise exception 'the night stays off'; end if;
  if (select l.pieces_left from public.stock_left('sa', array['QA-PAUSE'], now() + interval '9 days') l) >= 100 then raise exception 'after the pause the guess stands still'; end if;
  if public.owner_catalogue_resume()->>'ended' <> 'false' then raise exception 'a second press'; end if;
  if exists (select 1 from public.taager_catalog where market = 'sa') and public.store_sync_step('sa') <> 'closed' then raise exception 'the sync is not old again'; end if;
  update public.catalogue_pause set ended_at = night - interval '10 minutes' where one; perform public.owner_channel_checks(night);
  if exists (select 1 from public.owner_channel_problems where kind = 'nightly' and closed_at is null and opened_at is not null) then raise exception 'the night of the pause is called missed'; end if;
  perform public.owner_channel_checks(night + interval '1 day');
  if not exists (select 1 from public.owner_channel_problems where key = 'nightly:sa' and closed_at is null) then raise exception 'the next missed night is not noticed'; end if;
end $$;
rollback;
