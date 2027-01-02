-- Rollback-only test for 20270107090000_late_sync.sql: what a late Taager sync does, step by step, in Iraq (24 h) and elsewhere (48 h), then at
-- 72 h, and what the next sync brings back. Made-up products, videos and accounts only.
begin;
update public.catalogue_pause set since = null where one; -- as without the owner's pause (20270124090000)
update public.sync_rhythm set rhythm = 'needed' where true; -- while it is off and every store is closed nothing is said (20270131090000)
-- This test is about something else than the launch gate (docs/launch-gate-test.sql). Undone at the end, like everything here.
alter table public.stores disable trigger zz_launch_gate_guard;
-- Levels A and B, countries and own money have their own test (docs/ad-levels-test.sql): here every product the code calls good counts as level A and every country may advertise.
create or replace function public.ad_levels_rebuild(p_store text, p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path to '' as $$ begin
 insert into public.ad_levels(store_code, listing_id, level, earning_usd) select p_store, b.listing_id, 'A', 20 from public.brain_listings b where b.store_code = p_store on conflict (store_code, listing_id) do update set level = 'A', reasons = '{}'; return '{}'; end $$;
create function pg_temp.level_a() returns trigger language plpgsql as $$ begin perform public.ad_levels_rebuild(new.store_code); new.level := case when new.ok then 'A' end; return new; end $$;
create trigger a_test_level before insert or update on public.ad_verdicts for each row execute function pg_temp.level_a();
update public.ad_rules set needs_proof = false, min_products = 1, own_money_delivered = 1 where store_code <> '';
do $$
declare u uuid; r uuid; k text; n integer; j jsonb; t timestamptz := now(); fin jsonb; v uuid[]; c uuid[]; e text; h integer; late integer; m text;
 img text := 'https://media.taager.com/99000001-2222-3333-4444-555555555555.jpg'; noon timestamptz := ((now() at time zone 'Asia/Beirut')::date + 1 + time '12:00') at time zone 'Asia/Beirut';
begin
 -- Nobody outside the server may ask how old a sync is.
 foreach m in array array['public.store_last_sync(text)', 'public.store_sync_step(text, timestamptz)', 'public.owner_sync_steps(timestamptz)'] loop
  if has_function_privilege('anon', m, 'execute') or has_function_privilege('authenticated', m, 'execute') then raise exception '% is open', m; end if;
 end loop;
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1; insert into public.dashboard_members(user_id, store_code) select u, s.code from public.stores s on conflict do nothing;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
 -- The real store has had a full Taager sync, and what it did not bring counts as gone: set aside here, inside the test only.
 update public.taager_sync_batches set is_full = false where market in ('sa', 'iq');
 update public.stores set checkout_enabled = false, catalog_release_enabled = false where true;
 delete from public.owner_channel_problems where true; delete from public.owner_channel_outbox where true; delete from public.owner_channel_shown where true;
 -- The real database has the owner's account linked: taken off here, inside the test only.
 update public.owner_channel set tg_user = null, tg_chat = null, tg_name = null, linked_by = null, linked_at = null, form_enabled = false, questions_enabled = false, email_enabled = false where true;
 perform public.owner_channel_code(repeat('1', 64), 'YawmiyatiBot'); perform public.owner_channel_link(repeat('1', 64), 7, 7, 'Owner');

 -- Four products per store: two with plenty, one nearly out, one that the last sync did not read (partial read).
 foreach k in array array['sa', 'iq'] loop
  fin := case k when 'iq' then '{"price":45000,"originalPrice":40000,"profit":5000}' else '{"price":130,"originalPrice":100,"profit":30}' end;
  update public.brain_listings set paused = '{"by":"test"}' where store_code = k and paused is null;
  insert into public.brain_runs(store_code, stage, status) values (k, 'review', 'awaiting_review') returning id into r;
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at)
  select k, 'LATE' || g || k, 980000 + g, 0, 'product', 'منتج ' || g, jsonb_build_object('financials', fin, 'stockAvailability', jsonb_build_object('stockBucket', 'more_than_50')),
         jsonb_build_object('active', true, 'variant', jsonb_build_object('images', jsonb_build_array(img), 'merchantInfo', jsonb_build_object('orderable', true), 'availability', case g when 3 then 'available_with_low_qty' else 'available' end)), fin, t from generate_series(1, 4) g;
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, score, decision, content, owner_decision)
  select r, k, 980000 + g, 0, 'منتج ' || g, 'single', 'home', 'selected', 9, jsonb_build_object('state', 'priced', 'price_minor', case k when 'iq' then 70000000 else 24900 end),
         jsonb_build_object('title', 'منتج ' || g, 'description', 'وصف.', 'image_alt', '["صورة"]'::jsonb, 'category', 'home', 'seo', jsonb_build_object('slug', 'late-' || g || '-' || k), 'issues', '[]'::jsonb), 'approved' from generate_series(1, 4) g;
  perform public.brain_publish_approved(k, r);
  -- A session approved the first pictures: without that a product is hidden whatever the sync says (rule of 29 Dec 2026).
  update public.brain_listings set extras = extras || jsonb_build_object('main_picture_ok', media->0->>'id') where store_code = k and sku like 'LATE%';
 end loop;
 -- On the real database ordering may open only when Taager's offers are confirmed: confirmed here, inside the test only.
 update public.taager_offer_trust set state = 'confirmed' where store_code in ('sa', 'iq');
 update public.stock_rules set enabled = true where store_code in ('sa', 'iq'); update public.stores set checkout_enabled = true, catalog_release_enabled = true where code in ('sa', 'iq');

 foreach k in array array['sa', 'iq'] loop
  late := case k when 'iq' then 24 else 48 end;
  if public.store_sync_late_hours(k) <> late then raise exception 'late hours %', k; end if;
  -- One stray fresh reading is not a sync, one old reading does not make the store late.
  update public.taager_catalog set synced_at = t - interval '100 hours' where market = k and sku = 'LATE1' || k;
  if public.store_sync_step(k) <> 'fresh' or public.store_last_sync(k) <> t then raise exception 'one old reading: %', k; end if;
  -- (That product is hidden: the last sync did not read it and its own reading is older than 72 hours.)
  if (select hidden_reason from public.brain_listing_state(k) where sku = 'LATE1' || k) is distinct from 'stale_sync' then raise exception 'a product nobody read stays: %', k; end if;
  update public.taager_catalog set synced_at = t - interval '100 hours' where market = k and sku like 'LATE%'; update public.taager_catalog set synced_at = t where market = k and sku = 'LATE1' || k;
  if public.store_sync_step(k) <> 'closed' then raise exception 'a stray reading counted as a sync: %', k; end if;

  foreach h in array array[1, late - 1, late, 71, 72, 200] loop
   update public.taager_catalog set synced_at = t - make_interval(hours => h) where market = k and sku like 'LATE%';
   e := case when h >= 72 then 'closed' when h >= late then 'late' else 'fresh' end;
   if public.store_sync_step(k) <> e then raise exception '% at % h: %', k, h, public.store_sync_step(k); end if;
   -- Products: all four before; the nearly-out one is hidden from the late step on; the other three stay whatever the age.
   select count(*) filter (where hidden_reason is null), max(hidden_reason) into n, m from public.brain_listing_state(k) where sku like 'LATE%';
   if n <> (case when e = 'fresh' then 4 else 3 end) or m is distinct from (case when e <> 'fresh' then 'few_left_old_sync' end) then raise exception '% at % h: % shown, %', k, h, n, m; end if;
   if e <> 'fresh' and (select hidden_reason from public.brain_listing_state(k) where sku = 'LATE3' || k) is distinct from 'few_left_old_sync' then raise exception 'the wrong product is hidden'; end if;
   -- Ordering: on until 72 hours, then off, with the reason; the owner's switch is not touched.
   j := public.order_checkout_state(k);
   if (j->>'checkout')::boolean <> (h < 72) or j->>'why' is distinct from (case when h >= 72 then 'sync' end) then raise exception '% at % h: %', k, h, j; end if;
   if not (select checkout_enabled from public.stores where code = k) then raise exception 'the owner''s switch moved'; end if;
   begin perform public.order_begin(k, gen_random_uuid(), repeat('a', 64), repeat('b', 64), repeat('c', 64), null, '{"items":[]}'); raise exception 'an empty order passed';
   exception when insufficient_privilege then if h < 72 or sqlerrm <> 'checkout_off' then raise exception '% at % h: refused: %', k, h, sqlerrm; end if;
             when invalid_parameter_value then if h >= 72 then raise exception '% at % h: an order was looked at', k, h; end if; end;
  end loop;
  update public.taager_catalog set synced_at = t where market = k and sku like 'LATE%';
 end loop;

 -- Ads: one running per store, one more video ready for each.
 perform public.owner_ads_set('live', null, 'true'); perform public.owner_ads_set('mode', 'snapchat', 'api'); perform public.owner_ads_set('credit', 'snapchat', '500 ' || (public.ads_day(t) + 60));
 foreach k in array array['snapchat', 'total'] loop perform public.owner_ads_set('day', k, '50'); perform public.owner_ads_set('month', k, '900'); end loop;
 perform public.owner_ad_target_set('sa', 5); perform public.owner_ad_target_set('iq', 5);
 foreach k in array array['sa', 'iq'] loop
  for n in 1..2 loop
   perform public.ads_video_save(jsonb_build_object('store', k, 'sku', 'LATE' || n || k, 'idea', 'How it works', 'hook', 'First seconds', 'seconds', 9, 'version', 'ad', 'price_minor', (select price_minor from public.brain_listings where store_code = k and sku = 'LATE' || n || k), 'music', 'licensed', 'file_url', 'https://files.example/a.mp4', 'key', '98000' || n || '-' || k || '-ad-a-v1'));
  end loop;
  perform public.ads_verdicts_save(k, (select jsonb_agg(jsonb_build_object('id', listing_id, 'ok', true, 'pieces', 90)) from public.brain_listings where store_code = k and sku like 'LATE%'), t);
  c := public.ads_propose(k, 'snapchat', (select array[id] from public.ad_videos where key = '980001-' || k || '-ad-a-v1'), array['late-1-' || k], 5, array['l'], null, t);
  e := public.ads_approve(c[1], 5, t); if e <> 'ok' then raise exception 'not started: %', e; end if;
 end loop;
 foreach k in array array['iq', 'sa'] loop
  late := public.store_sync_late_hours(k); v := (select array[id] from public.ad_videos where key = '980002-' || k || '-ad-a-v1');
  update public.taager_catalog set synced_at = t - make_interval(hours => late, mins => -1) where market = k and sku like 'LATE%';
  if public.ads_watch(t) <> 0 or (select state from public.ad_campaigns where name = 'late-1-' || k) <> 'on' then raise exception 'paused too early: %', k; end if;
  -- An ad question that was sent just before the step is refused at the tap; a new one is not asked.
  c := public.ads_propose(k, 'snapchat', v, array['late-2-' || k], 5, array['l'], null, t); if c is null then raise exception 'a fresh store may not test: %', k; end if;
  update public.taager_catalog set synced_at = t - make_interval(hours => late) where market = k and sku like 'LATE%';
  e := public.ads_approve(c[1], 5, t); if e <> 'sync_late' then raise exception 'started late: % %', k, e; end if;
  update public.ad_campaigns set state = 'declined' where id = c[1];
  if public.ads_propose(k, 'snapchat', v, array['late-3-' || k], 5, array['l'], null, t) is not null then raise exception 'asked while late: %', k; end if;
  if public.ads_watch(t) <> 1 or public.ads_watch(t) <> 0 or (select state || ' ' || want || ' ' || why from public.ad_campaigns where name = 'late-1-' || k) <> 'stopped paused sync_late' then raise exception 'not paused: %', k; end if;
  if not exists (select 1 from public.ad_moves m join public.ad_campaigns x on x.id = m.campaign_id where x.name = 'late-1-' || k and m.kind = 'pause') then raise exception 'the platform is not told: %', k; end if;
 end loop;

 -- Telegram: each step once per store, however often the check runs; nothing before it; nothing about "lost" products because of it.
 delete from public.owner_channel_outbox where true; delete from public.owner_channel_problems where true;
 update public.taager_catalog set synced_at = noon where market in ('sa', 'iq') and sku like 'LATE%';
 for h in 0..23 loop perform public.owner_channel_checks(noon + make_interval(hours => h)); end loop;
 if exists (select 1 from public.owner_channel_outbox where dedupe like 'sync:%') then raise exception 'told too early'; end if;
 for h in 24..47 loop perform public.owner_channel_checks(noon + make_interval(hours => h)); end loop;
 select count(*), max(payload::text) into n, m from public.owner_channel_outbox where dedupe like 'sync:%';
 if n <> 1 or m !~ 'Iraq: last sync 24 hours ago. 1 product that was nearly out is hidden' or m ~ 'Saudi' then raise exception 'Iraq late: % %', n, m; end if;
 for h in 48..71 loop perform public.owner_channel_checks(noon + make_interval(hours => h)); end loop;
 select count(*), max(payload::text) filter (where payload::text like '%Saudi%') into n, m from public.owner_channel_outbox where dedupe like 'sync:%';
 if n <> 2 or m !~ 'Saudi Arabia: last sync 48 hours ago' or m ~ 'Iraq' then raise exception 'Saudi late: % %', n, m; end if;
 for h in 72..200 loop perform public.owner_channel_checks(noon + make_interval(hours => h)); end loop;
 select count(*), max(payload->>'title'), max(payload::text), bool_and(urgent)::text into n, e, m, k from public.owner_channel_outbox where dedupe like 'sync:closed:%';
 if n <> 1 or e !~ '^Ordering stopped' or m !~ 'Saudi Arabia: last sync 72 hours ago' or m !~ 'Iraq: last sync 72 hours ago' or k <> 'true' then raise exception 'closed: % % %', n, e, m; end if;
 if (select count(*) from public.owner_channel_outbox where dedupe like 'sync:%') <> 3 or exists (select 1 from public.owner_channel_outbox where kind in ('sync_late', 'products_lost')) then raise exception 'told twice: %', (select jsonb_agg(payload) from public.owner_channel_outbox); end if;
 if m ~* 'cost_|minor|LATE' then raise exception 'a figure in the message'; end if;

 -- The next sync brings everything back; the step after it is a new one and is told again.
 update public.taager_catalog set synced_at = noon + interval '201 hours' where market in ('sa', 'iq') and sku like 'LATE%';
 perform public.owner_channel_checks(noon + interval '201 hours');
 if exists (select 1 from public.owner_channel_problems where kind in ('sync_late', 'sync_closed') and closed_at is null) then raise exception 'still open after a sync'; end if;
 perform public.owner_channel_checks(noon + interval '249 hours'); if (select count(*) from public.owner_channel_outbox where dedupe like 'sync:late:%') <> 3 then raise exception 'the next late sync is not told'; end if;
 update public.taager_catalog set synced_at = now() where market in ('sa', 'iq') and sku like 'LATE%';
 if (select count(*) from public.brain_listing_state('sa') where sku like 'LATE%' and hidden_reason is null) <> 4 or public.order_checkout_state('sa') <> '{"market":"sa","checkout":true,"why":null}' then raise exception 'not back after the sync'; end if;

 -- The owner's own switch gives its own reason, whatever the sync.
 update public.stores set checkout_enabled = false where code = 'sa'; if public.order_checkout_state('sa')->>'why' <> 'off' then raise exception 'the switch'; end if;

 -- The visitors' copy: rebuilt when the step comes, and the product pages are still there after 72 hours.
 update public.taager_catalog set synced_at = now() - interval '47 hours' where market = 'sa' and sku like 'LATE%'; perform public.public_snapshot_refresh('sa');
 if (select hard_until from public.public_snapshot where store_code = 'sa') > now() + interval '1 hour' or (select count(*) from public.public_snapshot_pages where store_code = 'sa' and slug like 'late-%') <> 4 then raise exception 'the copy waits too long'; end if;
 update public.taager_catalog set synced_at = now() - interval '90 hours' where market = 'sa' and sku like 'LATE%'; perform public.public_snapshot_refresh('sa');
 if (select count(*) from public.public_snapshot_pages where store_code = 'sa' and slug like 'late-%') <> 3 or public.public_product_status('sa', 'late-3-sa-980003')->>'state' <> 'out_of_stock' then raise exception 'the pages did not stay: % %', (select array_agg(slug) from public.public_snapshot_pages where store_code = 'sa' and slug like 'late-%'), public.public_product_status('sa', 'late-3-sa-980003'); end if;
end $$;
rollback;
