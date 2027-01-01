-- Fresh before sending (20270131100000, docs/handoff/SYNC-RHYTHM.md): a waiting order whose products were read too long ago, the small sync that brings the
-- product's own page, a Taager price that rose since, the same questions in Telegram. Made-up products; rolled back.
begin;
alter table public.stores disable trigger zz_launch_gate_guard;
update public.stock_rules set enabled = false where true; update public.catalogue_pause set since = null where one;
update public.sync_limits set order_minutes = 300 where true;
do $$
declare u uuid; r uuid; n integer; j jsonb; a jsonb; m text; o text; l uuid; e uuid := gen_random_uuid(); q uuid; tok text; b uuid;
 img text := 'https://media.taager.com/99000001-2222-3333-4444-555555555555.jpg'; fin jsonb := '{"price":130,"originalPrice":100,"profit":30}'; det jsonb;
begin
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
 update public.taager_sync_batches set is_full = false where market = 'sa';
 update public.brain_listings set paused = '{"by":"test"}' where store_code = 'sa' and paused is null;
 insert into public.brain_runs(store_code, stage, status) values ('sa', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at)
 select 'sa', 'STK' || g, 970000 + g, 0, 'product', 'منتج ' || g, jsonb_build_object('sku', 'STK' || g, 'name', 'منتج ' || g, 'financials', fin, 'stockAvailability', jsonb_build_object('stockBucket', 'more_than_50')),
        jsonb_build_object('active', true, 'variant', jsonb_build_object('images', jsonb_build_array(img), 'merchantInfo', jsonb_build_object('orderable', true, 'remainingQuantity', 60), 'availability', 'available')), fin, now() from generate_series(1, 2) g;
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, score, decision, content, owner_decision)
 select r, 'sa', 970000 + g, 0, 'منتج ' || g, 'single', 'home', 'selected', 9, '{"state":"priced","price_minor":24900}',
        jsonb_build_object('title', 'منتج ' || g, 'description', 'وصف.', 'image_alt', '["صورة"]'::jsonb, 'category', 'home', 'seo', jsonb_build_object('slug', 'stk-' || g), 'issues', '[]'::jsonb), 'approved' from generate_series(1, 2) g;
 perform public.brain_publish_approved('sa', r);
 update public.brain_listings set extras = extras || jsonb_build_object('main_picture_ok', media->0->>'id') where store_code = 'sa' and sku like 'STK%';
 update public.taager_offer_trust set state = 'confirmed' where store_code = 'sa';
 select b.listing_id, c.slug into l, m from public.brain_listings b join public.country_listings c on (c.store_code, c.id) = (b.store_code, b.listing_id) where b.store_code = 'sa' and b.sku = 'STK1';
 create function pg_temp.ask(p_n integer, p_event uuid, p_k integer, p_name text default null) returns jsonb language sql as $f$
  select public.order_begin('sa', p_event, encode(sha256(('phone' || p_k)::bytea), 'hex'), null, encode(sha256(('basket' || p_n || p_event)::bytea), 'hex'), p_name,
   jsonb_build_object('subtotal_minor', 24900 * p_n, 'delivery_minor', 0, 'total_minor', 24900 * p_n, 'saving_minor', 0, 'items', jsonb_build_array(jsonb_build_object('sku', 'STK1', 'slug', 'stk-1', 'quantity', p_n, 'total_minor', 24900 * p_n))),
   '{}', jsonb_build_object('connection', repeat('c', 64), 'phone', 'ok', 'robot', 'ok')) $f$;
 create function pg_temp.left_now() returns integer language sql as $f$ select pieces_left from public.stock_left('sa', array['STK1']) $f$;
 create function pg_temp.count_is(p_n integer) returns void language plpgsql as $f$ begin update public.stock_counts set pieces = p_n, likely = p_n, others_per_day = 0.0001 where store_code = 'sa' and sku = 'STK1'; perform public.stock_steps_refresh('sa', array['STK1']); end $f$;
 create function pg_temp.kept(p_order text) returns integer language sql as $f$ select coalesce(sum(pieces), 0)::integer from public.stock_holds where store_code = 'sa' and order_number = p_order and released_at is null $f$;
 perform public.owner_stock_set('sa', 'enabled', 'true'); update public.stores set checkout_enabled = true, catalog_release_enabled = true where code = 'sa';
 delete from public.order_attempts where true; update public.order_safety_rules set value = high where true; update public.order_safety_rules set value = 1000 , high = 1000 where key in ('phone_hour', 'connection_flood', 'connection_hour', 'browser_hour');

 perform pg_temp.count_is(50);
 a := pg_temp.ask(2, e, 1, 'joke'); o := a->>'order_number'; select id into q from public.order_quality_queue where order_ref = o;
 -- 1. Read seven hours ago: he is told first, nothing is decided and no piece is kept.
 update public.taager_catalog set synced_at = now() - interval '7 hours', detail_synced_at = now() - interval '7 hours' where market = 'sa' and sku = 'STK1';
 j := public.brain_order_queue_decide('sa', q, 'released');
 if j->>'status' <> 'waiting' or (j->'old'->>'hours')::integer <> 7 or (j->'old'->>'minutes')::integer not between 1 and 3 or pg_temp.kept(o) <> 0 then raise exception 'old: %', j; end if;
 if (select h.sku from public.sync_hot_list('sa') h limit 1) <> 'STK1' then raise exception 'not first on the hot list'; end if;
 -- 2. The same in Telegram; a second quick tap changes nothing; the button of another question does nothing.
 update public.owner_channel set tg_user = 7, tg_chat = 7, linked_at = now(), linked_by = u where true;
 insert into public.owner_actions(type, store_code, subject, payload, token, expires_at) values ('order_held', 'sa', o, jsonb_build_object('queue', q), 'abcdefabcdefabcdefabcdef', now() + interval '1 day') returning token into tok;
 j := public.owner_channel_press(7, tok, 'released_old', true); if j->>'state' <> 'open' then raise exception 'a button nobody was shown: %', j; end if;
 j := public.owner_channel_press(7, tok, 'released', true); if j->>'choice' <> 'released_old' or j->>'ask' not like '%7 hours ago%sync bookmark%' then raise exception 'telegram: %', j; end if;
 j := public.owner_channel_press(7, tok, 'released', true); if j->>'state' <> 'repeat' then raise exception 'twice: %', j; end if;
 if (select status from public.order_quality_queue where id = q) <> 'waiting' then raise exception 'decided without him'; end if;
 -- 3. The small sync: list row and the product's own page. Another country's page is refused. The exact number counts from now on.
 det := jsonb_build_object('active', true, 'country', 'SAU', 'variant', jsonb_build_object('images', jsonb_build_array(img), 'merchantInfo', jsonb_build_object('orderable', true, 'remainingQuantity', 57), 'availability', 'available'));
 b := public.taager_import_begin('sa', jsonb_build_object('country', 'SAU', 'source', 'taager-stock', 'version', 15, 'started_at', now() - interval '1 minute', 'finished_at', now(), 'listing_count', 1, 'detail_count', 1, 'errors', '[]'::jsonb));
 begin perform public.taager_stock_rows('sa', b, jsonb_build_array(jsonb_build_object('sku', 'STK1', 'stock', '{"stockBucket":"more_than_50"}'::jsonb, 'financials', fin, 'detail', det || '{"country":"EGY"}'))); raise exception 'a page of Egypt'; exception when sqlstate '22023' then null; end;
 perform public.taager_stock_rows('sa', b, jsonb_build_array(jsonb_build_object('sku', 'STK1', 'stock', '{"stockBucket":"more_than_50"}'::jsonb, 'financials', fin, 'detail', det))); j := public.taager_stock_finish('sa', b);
 if j ? 'held' then raise exception 'held: %', j; end if;
 if (select pieces from public.stock_counts where store_code = 'sa' and sku = 'STK1') <> 57 or (select detail_synced_at < now() - interval '1 minute' from public.taager_catalog where market = 'sa' and sku = 'STK1') then raise exception 'the exact number: %', (select pieces from public.stock_counts where store_code = 'sa' and sku = 'STK1'); end if;
 if (select synced_at > now() - interval '1 hour' from public.taager_catalog where market = 'sa' and sku = 'STK2' and detail_synced_at is not null) then raise exception 'another product counts as read'; end if;
 if public.order_reading_old('sa', o) is not null then raise exception 'still old'; end if;
 -- 4. Taager's price rose so far that the order loses: asked with the dollars. A small rise is no question.
 if public.order_price_worse('sa', o) is not null then raise exception 'a question without a change'; end if;
 update public.taager_catalog set previous_financials = financials, price_changed_at = clock_timestamp() + interval '1 second', financials = '{"price":133,"originalPrice":103,"profit":30}' where market = 'sa' and sku = 'STK1';
 if public.order_price_worse('sa', o) is not null then raise exception 'a small rise: %', public.order_price_worse('sa', o); end if;
 update public.taager_catalog set financials = '{"price":330,"originalPrice":300,"profit":30}' where market = 'sa' and sku = 'STK1';
 j := public.brain_order_queue_decide('sa', q, 'released'); if j->>'status' <> 'waiting' or not (j->'price'->>'loses')::boolean or (j->'price'->>'usd')::numeric <= 0 then raise exception 'price: %', j; end if;
 perform pg_temp.count_is(1); j := public.brain_order_queue_decide('sa', q, 'released'); if j->'price' is null or (j->'short'->>'can')::integer <> 1 or pg_temp.kept(o) <> 0 then raise exception 'price and pieces: %', j; end if; perform pg_temp.count_is(50);
 j := public.owner_channel_press(7, tok, 'released', true, now() + interval '1 minute'); if j->>'choice' <> 'released_anyway' or j->>'ask' not like '%loses about $%' then raise exception 'price in telegram: %', j; end if;
 -- 5. Old again, and too few pieces: "with the old figures" still looks at the pieces.
 update public.taager_catalog set financials = fin, synced_at = now() - interval '9 hours' where market = 'sa' and sku = 'STK1'; perform pg_temp.count_is(1);
 j := public.brain_order_queue_decide('sa', q, 'released_old'); if j->'short' is null then raise exception 'the pieces were not looked at: %', j; end if;
 perform pg_temp.count_is(50); update public.owner_actions set payload = payload - 'short' - 'short_at' - 'old_at' where token = tok;
 j := public.owner_channel_press(7, tok, 'released', true, now() + interval '2 minutes'); j := public.owner_channel_press(7, tok, 'released_old', true, now() + interval '2 minutes');
 if j->>'state' <> 'done' or j->>'choice' <> 'released' or (select status from public.order_quality_queue where id = q) <> 'released' or pg_temp.kept(o) <> 2 then raise exception 'sent on with the old figures: %', j; end if;
 -- 6. A hot product Taager no longer knows.
 b := public.taager_import_begin('sa', jsonb_build_object('country', 'SAU', 'source', 'taager-stock', 'version', 15, 'started_at', now() + interval '1 second', 'finished_at', now() + interval '2 seconds', 'listing_count', 1, 'detail_count', 1, 'errors', '[{"productId":970002,"status":404}]'::jsonb));
 perform public.taager_stock_rows('sa', b, jsonb_build_array(jsonb_build_object('sku', 'STK1', 'stock', '{"stockBucket":"more_than_50"}'::jsonb, 'financials', fin, 'detail', det))); perform public.taager_stock_finish('sa', b);
 if not public.taager_gone('sa', 'STK2') or public.taager_gone('sa', 'STK1') then raise exception 'not found was not noted'; end if;
end $$;
rollback;
