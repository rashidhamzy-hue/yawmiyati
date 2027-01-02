-- Rollback-only test for 20261231170000: a switch, an amount and every automatic stop wait for no price check; a price that cannot be checked is
-- "not_confirmed": that video does not start, the other one does, and a running ad goes on. The daily offers are broken on purpose inside this test.
begin;
update public.catalogue_pause set since = null where one; -- as without the owner's pause (20270124090000)
-- This test is about something else than the launch gate (docs/launch-gate-test.sql). Undone at the end, like everything here.
alter table public.stores disable trigger zz_launch_gate_guard;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
-- Levels A and B, countries and own money have their own test (docs/ad-levels-test.sql): here every product the code calls good counts as level A and every country may advertise.
create or replace function public.ad_levels_rebuild(p_store text, p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path to '' as $$ begin
 insert into public.ad_levels(store_code, listing_id, level, earning_usd) select p_store, b.listing_id, 'A', 20 from public.brain_listings b where b.store_code = p_store on conflict (store_code, listing_id) do update set level = 'A', reasons = '{}'; return '{}'; end $$;
create function pg_temp.level_a() returns trigger language plpgsql as $$ begin perform public.ad_levels_rebuild(new.store_code); new.level := case when new.ok then 'A' end; return new; end $$;
create trigger a_test_level before insert or update on public.ad_verdicts for each row execute function pg_temp.level_a();
update public.ad_rules set needs_proof = false, min_products = 1, own_money_delivered = 1 where store_code <> '';
do $$
declare u uuid; e text; b record; run uuid; v uuid[] := '{}'; c uuid; c2 uuid; t timestamptz := now(); fin jsonb := '{"price":130,"originalPrice":100,"profit":30}'; i integer; f text;
 one jsonb := '{"active":true,"variant":{"images":["https://media.taager.com/99000001-2222-3333-4444-555555555555.jpg"],"merchantInfo":{"orderable":true},"availability":"available"}}';
begin
 foreach f in array array['ads_checks(timestamptz, integer)', 'ads_check_store(text, timestamptz)', 'ads_stops(timestamptz, boolean)', 'ads_keep(text, text)', 'social_watch(timestamptz, text, boolean)'] loop
  if has_function_privilege('authenticated', 'public.' || f, 'execute') or has_function_privilege('anon', 'public.' || f, 'execute') then raise exception 'open: %', f; end if; end loop;
 if (select count(*) from cron.job where jobname in ('yawmiyati-ads', 'yawmiyati-ads-checks')) <> 2 then raise exception 'two clocks'; end if;
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1; insert into public.dashboard_members(user_id, store_code) select u, s.code from public.stores s on conflict do nothing;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);

 -- 1. Two products of the UAE. The first has a daily offer today, the second has none.
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into run;
 for i in 1..2 loop
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at) values ('ae', 'STF' || i, 990010 + i, 0, 'product', 'p' || i, jsonb_build_object('financials', fin, 'stockAvailability', '{"stockBucket":"from_60_to_70"}'::jsonb), one, fin, t);
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
   (run, 'ae', 990010 + i, 0, 'p' || i, 'single', 'selected', 9, '{"state":"priced","price_minor":24900}', jsonb_build_object('title', 'منتج ' || i, 'description', 'وصف.', 'image_alt', '["صورة"]'::jsonb, 'category', 'home', 'seo', jsonb_build_object('slug', 'stf-' || i), 'issues', '[]'::jsonb), 'approved');
 end loop;
 perform public.brain_publish_approved('ae', run);
 update public.stock_rules set enabled = true where store_code in ('ae'); update public.stores set checkout_enabled = true, catalog_release_enabled = true where code = 'ae'; update public.owner_channel set tg_user = 1, tg_chat = 1, linked_at = t, linked_by = u where true;
 for b in select x.listing_id, x.price_minor, x.sku from public.brain_listings x where x.store_code = 'ae' and x.sku like 'STF%' order by x.sku loop
  v := v || public.ads_video_save(jsonb_build_object('store', 'ae', 'sku', b.sku, 'idea', 'How it works', 'hook', 'First seconds', 'seconds', 9, 'version', 'ad', 'price_minor', b.price_minor, 'file_url', 'https://files.example/a.mp4', 'key', '99001' || right(b.sku, 1) || '-ae-ad-a-v1'));
  insert into public.ad_verdicts(store_code, listing_id, ok, made_at) values ('ae', b.listing_id, true, t);
 end loop;
 if cardinality(v) <> 2 then raise exception 'not published'; end if;
 insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, price_minor, position, status, decided_at, proposed_at) select 'ae', public.store_day('ae'), 'markdown', x.listing_id, x.price_minor, 99, 'approved', t - interval '1 minute', t - interval '1 minute' from public.ad_videos x where x.id = v[1];

 -- 2. A healthy running ad goes on through a check and a clock.
 perform public.owner_ads_set('live', null, 'true'); perform public.owner_ads_set('mode', 'snapchat', 'api'); perform public.owner_ads_set('credit', 'snapchat', '500 ' || (public.ads_day(t) + 60));
 perform public.owner_ads_set(k.w, k.s, '400') from (values ('day', 'snapchat'), ('month', 'snapchat'), ('day', 'total'), ('month', 'total')) k(w, s); update public.ad_store_gates set day_usd = 400 where store_code = 'ae';
 c := (public.ads_propose('ae', 'snapchat', array[v[2]], array['990012-ae-ad-a-v1-snapchat-28dec26'], 5, array['l'], null, t))[1]; e := public.ads_approve(c, 5, t); if e <> 'ok' then raise exception 'the second did not start: %', e; end if;
 perform public.ads_checks(t, 0); perform public.ads_tick(t);
 if (select state from public.ad_campaigns where id = c) <> 'on' or exists (select 1 from public.ad_videos where id = v[2] and (state <> 'ready' or checked_at is null)) then raise exception 'a healthy ad was stopped: %', (select why from public.ad_campaigns where id = c); end if;

 -- 3. The daily offers break. The first video is not confirmed and does not start; the second is checked as ever and its ad goes on.
 create or replace function public.store_daily_live_compute(p_store text) returns table(id uuid, kind text, listing_id uuid, quantity integer, price_minor bigint, "position" integer, slug text, title text, category text, image text, regular_minor bigint, profit_minor bigint, was_price_minor bigint, starts_at timestamptz, ends_at timestamptz)
  language plpgsql stable security definer set search_path = '' as 'begin raise exception ''broken on purpose''; end';
 perform public.ads_checks(t, 0); perform public.ads_tick(t);
 if (select row(state, why)::text from public.ad_videos where id = v[1]) <> '(untrue,not_confirmed)' or (select state from public.ad_videos where id = v[2]) <> 'ready' or (select state from public.ad_campaigns where id = c) <> 'on' then raise exception 'a broken check: %', (select jsonb_agg(jsonb_build_array(key, state, why)) from public.ad_videos where id = any(v)); end if;
 c2 := (public.ads_propose('ae', 'snapchat', array[v[1]], array['990011-ae-ad-a-v1-snapchat-28dec26'], 5, array['l'], null, t))[1];
 e := public.ads_approve(c2, 5, t); if e <> 'not_confirmed' or (select state from public.ad_campaigns where id = c2) = 'on' then raise exception 'started unconfirmed: %', e; end if;
 -- An answer that is too old is no answer either.
 update public.ad_videos set state = 'ready', why = null, checked_at = t where id = v[1]; if public.ads_blocker((select x from public.ad_campaigns x where x.id = c2), t) is not null then raise exception 'a fresh answer counts'; end if;
 if public.ads_blocker((select x from public.ad_campaigns x where x.id = c2), t + interval '26 minutes') is distinct from 'not_confirmed' and public.store_day('ae', t + interval '26 minutes') = public.store_day('ae') then raise exception 'an old answer counted'; end if;

 -- 4. With the check still broken: a hidden product stops at the clock, a lowered amount and the switch stop at once.
 update public.brain_listings set paused = '{"kind":"out_of_stock"}' where store_code = 'ae' and sku = 'STF2'; perform public.ads_tick(t);
 if (select row(state, why)::text from public.ad_campaigns where id = c) <> '(stopped,product_hidden)' then raise exception 'hidden and still on'; end if;
 update public.ad_campaigns set state = 'on', want = 'running', why = null where id = c; perform public.owner_ads_set('day', 'total', '1');
 if (select row(state, why)::text from public.ad_campaigns where id = c) <> '(stopped,limit_lowered)' then raise exception 'a lowered amount stopped nothing'; end if;
 perform public.owner_ads_set('day', 'total', '400'); update public.ad_campaigns set state = 'on', want = 'running', why = null where id = c; perform public.owner_ads_set('live', null, 'false');
 if (select row(state, why)::text from public.ad_campaigns where id = c) <> '(stopped,ads_off)' or not exists (select 1 from public.ad_moves where campaign_id = c and kind = 'pause' and done_at is null) then raise exception 'the switch stopped nothing'; end if;
 raise notice 'ads stops first ok';
end $$;
rollback;
