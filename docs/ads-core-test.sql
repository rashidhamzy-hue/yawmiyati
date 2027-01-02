-- Rollback-only test for 20261231151000 and 20261231152000 (ads and social media). How the money, the stops and the tests behave over a
-- pretend month is scripts/ads-month-sim.ts; here: who may call what, everything starts off, empty limits mean no spending, the names,
-- TikTok closed until a first winner, two openings of one test start together or not at all, a second one that differs is refused.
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
declare u uuid; f text; r jsonb; e text; l record; v1 uuid; v2 uuid; v3 uuid; c uuid[]; run uuid; t timestamptz := now(); fin jsonb := '{"price":130,"originalPrice":100,"profit":30}';
 one jsonb := '{"active":true,"variant":{"images":["https://media.taager.com/99000001-2222-3333-4444-555555555555.jpg"],"merchantInfo":{"orderable":true},"availability":"available"}}';
begin
 -- 1. Tables: nobody reads them but through the functions. Functions: the machine's ones for the machine, the owner's three for a signed-in owner.
 foreach f in array array['ads_settings', 'ad_platforms', 'ad_limits', 'ad_store_gates', 'ad_order_checks', 'ad_videos', 'ad_campaigns', 'ad_holds', 'ad_results', 'ad_moves', 'ad_changes', 'ad_verdicts', 'social_networks', 'social_posts', 'social_sends', 'ad_lessons', 'ad_ideas'] loop
  if has_table_privilege('anon', 'public.' || f, 'select') or has_table_privilege('authenticated', 'public.' || f, 'select, insert, update, delete') or not (select relrowsecurity from pg_class where oid = ('public.' || f)::regclass) then raise exception '% is open', f; end if;
 end loop;
 for l in select p.oid::regprocedure::text as fn, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname ~ '^(ads|social)_' or p.proname ~ '^owner_ads') loop
  if has_function_privilege('anon', l.fn, 'execute') then raise exception 'anon may call %', l.fn; end if;
  if has_function_privilege('authenticated', l.fn, 'execute') <> (l.proname in ('owner_ads_tables', 'owner_ads_settings', 'owner_ads_set')) then raise exception 'signed-in rights of %', l.fn; end if;
 end loop;
 -- 2. As installed: everything off, every limit empty, Iraq at 10 dollars until three right orders.
 if (select live or posting from public.ads_settings) or exists (select 1 from public.ad_platforms where mode <> 'off') or exists (select 1 from public.social_networks where mode <> 'off') or exists (select 1 from public.ad_limits where day_usd is not null or month_usd is not null) then raise exception 'something is on'; end if;
 if (select row(day_usd, right_needed, told_orders, state)::text from public.ad_store_gates where store_code = 'iq') <> '(10.00,3,5,checking)' then raise exception 'iraq'; end if;
 -- 3. Not the owner: nothing. The owner: may set, a wrong name is refused, TikTok stays closed without a winner.
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 insert into public.dashboard_members(user_id, store_code) select u, s.code from public.stores s on conflict do nothing;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
 foreach f in array array[$q$select public.owner_ads_set('live', null, 'true')$q$, 'select public.owner_ads_settings()', $q$select public.owner_ads_tables('all', 30)$q$] loop
  begin execute f; raise exception 'open to a stranger: %', f; exception when insufficient_privilege then null; end; end loop;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
 if not public.owner_alert_owner() then raise exception 'no owner in the test data'; end if;
 foreach f in array array[$q$select public.owner_ads_set('mode', 'tiktok', 'clicks')$q$, $q$select public.owner_ads_set('visitors', 'tiktok', 'abc')$q$, $q$select public.owner_ads_set('day', 'nowhere', '5')$q$, $q$select public.owner_ads_set('live', null, null)$q$] loop
  begin execute f; raise exception 'accepted: %', f; exception when invalid_parameter_value or not_null_violation then null; end; end loop;
 -- 4. The videos: a name that says product, country, ad or reel, opening, version; an ad with its price; a source that needs a note has one.
 insert into public.brain_runs(store_code, stage, status) values ('sa', 'review', 'awaiting_review') returning id into run;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values ('sa', 'ADCORE', 990001, 0, 'product', 'p', jsonb_build_object('financials', fin), one, fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (run, 'sa', 990001, 0, 'p', 'single', 'selected', 9, '{"state":"priced","price_minor":24900}', '{"title":"منتج","description":"وصف.","image_alt":["صورة"],"category":"home","seo":{"slug":"ad-core"},"issues":[]}', 'approved');
 perform public.brain_publish_approved('sa', run);
 select b.store_code, b.listing_id, b.sku, b.price_minor into l from public.brain_listings b join public.brain_listing_state('sa') s using (listing_id) where b.store_code = 'sa' and b.sku = 'ADCORE' and s.hidden_reason is null;
 if l.sku is null then raise exception 'no Saudi product in the test data'; end if;
 r := jsonb_build_object('store', 'sa', 'sku', l.sku, 'idea', 'How it works', 'hook', 'First seconds', 'seconds', 9, 'version', 'ad', 'price_minor', l.price_minor, 'music', 'licensed', 'file_url', 'https://files.example/a.mp4');
 v1 := public.ads_video_save(r || '{"key":"990001-sa-ad-a-v1"}'); v2 := public.ads_video_save(r || '{"key":"990001-sa-ad-b-v1"}'); v3 := public.ads_video_save(r || jsonb_build_object('key', '990001-sa-ad-c-v1', 'price_at_door', true));
 if (select count(distinct test_key) <> 1 or count(distinct opening) <> 3 from public.ad_videos where id in (v1, v2, v3)) then raise exception 'one test, three openings'; end if;
 foreach r in array array[r || '{"key":"990001-ae-ad-a-v1"}', r || '{"key":"my-video"}', r || '{"key":"990001-sa-ad-d-v1","music":"app"}', (r - 'price_minor') || '{"key":"990001-sa-ad-d-v1"}', r || '{"key":"990001-sa-ad-d-v1","sources":["ai"]}', r || '{"key":"990001-sa-ad-d-v1","sources":["filmed"]}'] loop
  begin perform public.ads_video_save(r); raise exception 'accepted: %', r; exception when check_violation then null; end; end loop;
 -- 5. Two openings, one question. With empty limits nothing starts: neither of the two.
 update public.stock_rules set enabled = true where store_code in ('sa'); update public.stores set checkout_enabled = true, catalog_release_enabled = true where code = 'sa';
 insert into public.ad_verdicts(store_code, listing_id, ok, made_at) values ('sa', l.listing_id, true, t);
 update public.owner_channel set tg_user = 1, tg_chat = 1, linked_at = t, linked_by = u where true;
 if public.ads_propose('sa', 'snapchat', array[v1], array['990001-sa-ad-a-v1-snapchat-28dec26'], 5, array['a line'], null, t) is not null then raise exception 'asked while ads are off'; end if;
 perform public.owner_ads_set('live', null, 'true'); perform public.owner_ads_set('mode', 'snapchat', 'api'); perform public.owner_ads_set('credit', 'snapchat', '500 ' || (public.ads_day(t) + 60));
 c := public.ads_propose('sa', 'snapchat', array[v1, v2], array['990001-sa-ad-a-v1-snapchat-28dec26', '990001-sa-ad-b-v1-snapchat-28dec26'], 5, array['a line'], null, t);
 if cardinality(c) <> 2 or (select count(*) from public.ad_campaigns where id = any(c) and state = 'proposed' and want = 'paused') <> 2 then raise exception 'proposed: %', c; end if;
 if public.ads_propose('sa', 'snapchat', array[v1], array['990001-sa-ad-a-v1-snapchat-28dec26'], 5, array['a line'], null, t) is not null then raise exception 'asked twice'; end if;
 e := public.ads_approve(c[1], 5, t); if e not like 'no\_room%' or exists (select 1 from public.ad_moves) then raise exception 'started with empty limits'; end if;
 -- The platform's limit alone is not enough; the total must be given too.
 perform public.owner_ads_set('day', 'snapchat', '10'); perform public.owner_ads_set('month', 'snapchat', '300');
 e := public.ads_approve(c[1], 5, t); if e not like 'no\_room%' then raise exception 'started without a total limit: %', e; end if;
 perform public.owner_ads_set('day', 'total', '10'); perform public.owner_ads_set('month', 'total', '300');
 -- 10 dollars hold one opening (5 x 125%), not two: so neither starts.
 e := public.ads_answer('ad_start', jsonb_build_object('campaigns', to_jsonb(c), 'budget', 5), 'yes', t); if exists (select 1 from public.ad_campaigns where id = any(c) and state = 'on') or exists (select 1 from public.ad_holds) or e <> 'no_room_day' then raise exception 'half a test started: %', e; end if;
 perform public.owner_ads_set('day', 'snapchat', '20'); perform public.owner_ads_set('day', 'total', '20');
 update public.ad_campaigns set state = 'proposed', why = null where id = any(c);
 e := public.ads_answer('ad_start', jsonb_build_object('campaigns', to_jsonb(c), 'budget', 5), 'yes', t); if (select count(*) from public.ad_campaigns where id = any(c) and state = 'on') <> 2 then raise exception 'both should run: % %', e, (select jsonb_agg(jsonb_build_array(state, why)) from public.ad_campaigns where id = any(c)); end if;
 if (select sum(usd) from public.ad_holds) <> 12.5 or (select sum(cap_usd) from public.ad_campaigns where id = any(c)) * 1.05 > 300 then raise exception 'holds and caps'; end if;
 -- 6. While a test runs nothing in it grows, and an opening with another offer is no part of it.
 if public.ads_approve(c[1], 6, t + interval '1 day') <> 'test_running' and public.ads_approve(c[1], 6, t + interval '1 day') <> 'ad_rule' then raise exception 'raised during a test'; end if;
 insert into public.ad_verdicts(store_code, listing_id, ok, made_at) values ('sa', l.listing_id, true, t + interval '1 day') on conflict (store_code, listing_id) do update set made_at = excluded.made_at;
 e := public.ads_approve(c[1], 6, t + interval '1 day'); if e <> 'test_running' then raise exception 'raised during a test: %', e; end if;
 c := c || public.ads_propose('sa', 'snapchat', array[v3], array['990001-sa-ad-c-v1-snapchat-29dec26'], 5, array['a line'], null, t + interval '1 day');
 e := public.ads_approve(c[3], 5, t + interval '1 day'); if e = 'ok' then raise exception 'an opening with another price joined the test'; end if;
 -- 7. The product goes off sale: both stop by themselves.
 update public.brain_listings set paused = '{"kind":"out_of_stock"}' where store_code = 'sa' and listing_id = l.listing_id;
 perform public.ads_watch(t + interval '1 day');
 if exists (select 1 from public.ad_campaigns where id = any(c) and want = 'running') then raise exception 'still running without stock'; end if;
 raise notice 'ads core ok';
end $$;
rollback;
