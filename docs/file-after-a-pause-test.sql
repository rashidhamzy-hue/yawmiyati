-- Rollback-only test for 20270129090000_file_after_a_pause.sql: an honest file after three weeks passes, half a file does not, a file the owner accepted becomes the
-- store's whole file, and the pause ends once. The whole story, with the real bookmark's steps: scripts/pause-end-sim.ts.
begin;
do $$
declare u uuid := gen_random_uuid(); b0 uuid := gen_random_uuid(); b uuid; v jsonb; k integer; n integer; d integer; gone integer;
begin
  alter table public.taager_sync_batches disable trigger user; alter table public.taager_catalog disable trigger user;
  delete from public.taager_sync_batches where market = 'om'; delete from public.taager_catalog where market = 'om';
  insert into public.taager_sync_batches(id, market, country, source, is_full, rows_received, listing_count, finished_at, completed_at, verdict) values (b0, 'om', 'OMN', 'taager-browser', true, 200, 200, now(), now(), 'passed');
  insert into public.taager_catalog(market, sku, product_id, listing, synced_at, seen_in_full_batch, batch_id) select 'om', 'PAUSE-' || g, 880000 + g, '{}', now(), b0, b0 from generate_series(1, 200) g;
  -- days since the whole file, products gone, held or not
  for d, gone, k in values (0, 10, 0), (0, 60, 1), (21, 60, 0), (21, 100, 1), (60, 100, 1) loop
    b := gen_random_uuid(); update public.taager_sync_batches set completed_at = now() - make_interval(days => d, mins => 1) where id = b0;
    insert into public.taager_sync_batches(id, market, country, source, is_full, rows_received, listing_count, finished_at) values (b, 'om', 'OMN', 'taager-browser', true, 200 - gone, 200 - gone, now());
    insert into public.taager_file_rows(batch_id, row, sku, known) select b, '{}', 'PAUSE-' || g, true from generate_series(1, 200 - gone) g;
    v := public.taager_file_compare('om', b); if (v->'why' ? 'half_file') <> (k = 1) then raise exception '% days, % gone: %', d, gone, v; end if;
  end loop;
  -- The last one: 100 of 200. Accepted by the owner it is the whole file from now on, and the products it does not hold are gone.
  update public.taager_sync_batches set verdict = 'accepted' where id = b; update public.taager_catalog set batch_id = b, seen_in_full_batch = b where market = 'om' and product_id <= 880100;
  perform public.taager_import_end('om', b); if not (select x.is_full from public.taager_sync_batches x where x.id = b) then raise exception 'an accepted file is not whole'; end if;
  select count(*) into n from public.taager_changes c where c.market = 'om' and c.batch_id = b and c.kind = 'gone'; if n <> 100 then raise exception '% gone', n; end if;
  -- Without a yes, half as many rows the day after is a partial read, as before; three weeks later a file judged good is whole.
  for d, k in values (1, 0), (21, 1) loop
    update public.taager_sync_batches set completed_at = now() - make_interval(days => d), is_full = true where id = b; b0 := gen_random_uuid();
    insert into public.taager_sync_batches(id, market, country, source, is_full, rows_received, listing_count, finished_at, verdict) values (b0, 'om', 'OMN', 'taager-browser', true, 70, 70, now(), 'passed');
    perform public.taager_import_end('om', b0); if (select x.is_full from public.taager_sync_batches x where x.id = b0) <> (k = 1) then raise exception '% days later: wrong', d; end if;
    delete from public.taager_sync_batches where id = b0;
  end loop;
  -- "End the pause" ends it once; what it answers the second time is that there was nothing to end.
  insert into auth.users(id) values (u); insert into public.dashboard_members(store_code, user_id) select code, u from public.stores;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true), set_config('request.jwt.claim.sub', u::text, true);
  update public.catalogue_pause set since = now() - interval '9 days', ended_at = null where one;
  v := public.owner_catalogue_resume(); if v <> '{"ended": true}' or public.catalogue_paused() then raise exception 'not ended: %', v; end if;
  v := public.owner_catalogue_resume(); if v <> '{"ended": false}' then raise exception 'ended twice: %', v; end if;
end $$;
rollback;
