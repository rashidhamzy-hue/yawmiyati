-- Makes a practice database behave like the real one, so a rollback-only test that passes in CI does not fail in its first lines
-- on Staging SQL (29 Dec 2026: seven tests did). Practice copy only. Every value is made up.
--   psql -h 127.0.0.1 -p 54329 -U postgres -c "create database like_live template yawmiyati"
--   psql -h 127.0.0.1 -p 54329 -U postgres -d like_live -f scripts/local-db/like-live.sql
--   PGOPTIONS="-c session_preload_libraries=safeupdate" psql -h 127.0.0.1 -p 54329 -U postgres -d like_live -v ON_ERROR_STOP=1 -f docs/<name>-test.sql
-- Stores shown, ordering off; Telegram linked and the customer form on; robot check on; Taager's offers in use and unconfirmed; one full sync done.
do $$ begin if (select count(*) from public.brain_listings) > 200 then raise exception 'practice copy only'; end if; end $$;
update public.stores set checkout_enabled=false, catalog_release_enabled=true where true;
update public.owner_channel set tg_user=99, tg_chat=99, tg_name='x', bot_name='YawmiyatiBot', last_update=1, form_enabled=true, linked_at=now(), checks_at=now(), cleaned_at=now(), linked_by=(select user_id from public.dashboard_members limit 1) where true;
update public.store_day_caps set per_day=20 where true; -- made up: the owner has set a cap (31 Dec 2026: a test that took in 60 orders failed on the real database)
update public.order_safety set robot_site_key='0x4AAAAAAApractice', robot_orders=true, robot_messages=true, decide_unanswered=true where true;
create or replace function public.taager_offer_types_used(p_store text) returns table(offer_type text) language sql stable security definer set search_path = '' as $$ select unnest(array['bundle','quantity','sale','second_product']) $$;
insert into public.taager_sync_batches(market,country,source,is_full,started_at,completed_at,imported_at,handled_at,reported_at) select m, c, 'practice', true, now()-interval '9 hours', now()-interval '8 hours', now()-interval '8 hours', now(), now() from (values ('sa','SAU'),('ae','ARE'),('om','OMN'),('eg','EGY'),('iq','IRQ')) v(m,c);
-- Three products on sale in every store, read by Taager's sync eight hours ago: one invented old product does not make such a store late.
do $$ declare k text; r uuid; u uuid; fin jsonb; img text := 'https://media.taager.com/77777777-2222-3333-4444-555555555555.jpg'; begin
  select user_id into u from public.dashboard_members limit 1; insert into public.dashboard_members(user_id, store_code) select u, s.code from public.stores s on conflict do nothing;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
  foreach k in array array['sa', 'ae', 'om', 'eg', 'iq'] loop
    fin := case k when 'iq' then '{"price":45000,"originalPrice":40000,"profit":5000}' when 'eg' then '{"price":600,"originalPrice":400,"profit":200}' when 'om' then '{"price":13,"originalPrice":10,"profit":3}' else '{"price":130,"originalPrice":100,"profit":30}' end;
    insert into public.brain_runs(store_code, stage, status) values (k, 'review', 'awaiting_review') returning id into r;
    insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at, seen_in_full_batch)
      select k, 'LIVE' || g || k, 700000 + g, 0, 'product', 'منتج ' || g, jsonb_build_object('financials', fin, 'stockAvailability', jsonb_build_object('stockBucket', 'more_than_50')),
        jsonb_build_object('active', true, 'variant', jsonb_build_object('images', jsonb_build_array(img), 'merchantInfo', jsonb_build_object('orderable', true), 'availability', 'available')), fin, now() - interval '8 hours',
        (select b.id from public.taager_sync_batches b where b.market = k and b.source = 'practice') from generate_series(1, 3) g;
    insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, score, decision, content, owner_decision)
      select r, k, 700000 + g, 0, 'منتج ' || g, 'single', 'home', 'selected', 9, jsonb_build_object('state', 'priced', 'price_minor', case k when 'iq' then 70000000 when 'eg' then 89900 when 'om' then 24900 else 24900 end),
        jsonb_build_object('title', 'منتج ' || g, 'description', 'وصف.', 'image_alt', '["صورة"]'::jsonb, 'category', 'home', 'seo', jsonb_build_object('slug', 'live-' || g || '-' || k), 'issues', '[]'::jsonb), 'approved' from generate_series(1, 3) g;
    perform public.brain_publish_approved(k, r);
    update public.brain_listings set extras = extras || jsonb_build_object('main_picture_ok', media->0->>'id') where store_code = k and sku like 'LIVE%';
  end loop;
end $$;
