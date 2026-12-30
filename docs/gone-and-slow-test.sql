-- Rollback-only test for 20270113110000_gone_and_slow.sql: "not found" at Taager is not sold and is no missing product; out of stock waits without an alarm;
-- a later look closes last night's red step; one failed read is no alarm, a real share is.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare b uuid; keep text[]; hr text; hid bigint; n integer; u uuid; r uuid; i int; st text; res jsonb; skus text[] := '{}'; h jsonb;
  img1 text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  fin jsonb := '{"price":140,"originalPrice":77,"profit":63}';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 insert into public.brain_runs(store_code,stage,status) values('sa','review','awaiting_review') returning id into r;
 for i in 1..8 loop
   insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials,synced_at) values
    ('sa','OSITE'||i,900000500+i,0,'product','p'||i,jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img1))),fin,now());
   insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision) values
    (r,'sa',900000500+i,0,'p'||i,'single','selected',9,'{"state":"priced","price_minor":14900}',format(tpl,'منتج '||i,'kitchen','osite-'||i)::jsonb,'approved');
 end loop;
 perform public.brain_publish_approved('sa',r);
 if (select count(*) from public.brain_listing_state('sa') where sku like 'OSITE%' and hidden_reason is null) <> 8 then raise exception 'setup: 8 shown expected'; end if;
 -- Every other product the local store shows is on the site too: only the OSITE products are in question.
 select coalesce(array_agg(distinct sku), '{}') into skus from public.brain_listing_state('sa') where sku is not null and sku not like 'OSITE%';

 keep := skus || array['OSITE1','OSITE2','OSITE3','OSITE4','OSITE5'];
 insert into public.brain_health(trigger, ok, results, store_code) values ('schedule', false, '[{"name":"nightly order_site","ok":false,"detail":"failed: 3 missing"},{"name":"nightly orders","ok":true,"detail":"ok"}]', 'sa') returning id into hid;

 -- 1. Three are not on the order site: all three hidden. One is there at Taager, one out of stock, one answers "not found".
 update public.taager_catalog set orderable = false where market = 'sa' and sku = 'OSITE7';
 res := public.woo_site_apply('sa', keep, '{"ok":true}');
 if res->'missing' <> '["OSITE6", "OSITE8"]' or (res->>'hidden')::int <> 3 then raise exception '1: %', res; end if;
 if (select ok from public.brain_health where id = hid) then raise exception '1: the night became green too early'; end if;

 -- 2. The owner adds OSITE6; Taager answers "not found" for OSITE8, in a sync file. A file with very many such answers is not believed.
 insert into public.taager_sync_batches(market, country, is_full, errors) values ('sa', 'SAU', false, (select jsonb_agg(jsonb_build_object('productId', x, 'status', 404)) from generate_series(900000501, 900000511) x)) returning id into b;
 perform public.taager_import_end('sa', b); if exists (select 1 from public.taager_not_found where store_code = 'sa' and sku like 'OSITE%') then raise exception '2: trouble at Taager was believed'; end if;
 insert into public.taager_sync_batches(market, country, is_full, errors) values ('sa', 'SAU', false, '[{"productId":900000508,"status":404},{"productId":900000501,"status":500},{"text":"other"}]') returning id into b;
 perform public.taager_import_end('sa', b);
 if public.taager_not_found_now('sa') <> array['OSITE8'] then raise exception '2: %', public.taager_not_found_now('sa'); end if;
 res := public.woo_site_apply('sa', keep || array['OSITE6'], '{"ok":true}');
 if jsonb_array_length(res->'missing') <> 0 or (res->>'back')::int <> 1 or not (select ok from public.woo_site_checks where store_code = 'sa') then raise exception '2: %', res; end if;
 if (select paused is null from public.brain_listings where store_code = 'sa' and sku = 'OSITE7') or (select paused is null from public.brain_listings where store_code = 'sa' and sku = 'OSITE8') then raise exception '2: came back without the order site'; end if;
 if not (select ok and results->0->>'detail' like 'looked at again%' and results->1->>'detail' = 'ok' from public.brain_health where id = hid) then raise exception '2: the night stays red: %', (select results from public.brain_health where id = hid); end if;
 if exists (select 1 from public.watch_due('2026-06-01 12:00+00') where kind = 'site_products' and store_code = 'sa') then raise exception '2: read again for nothing'; end if;
 -- The owner's task counts only what can be added.
 if (public.owner_missing_products('sa')->>'to_add')::int <> 0 then raise exception '2: the owner is still asked: %', public.owner_missing_products('sa'); end if;

 -- 3. On the site or not: "not found" is not sold, on its own or in the order.
 res := public.woo_site_apply('sa', keep || array['OSITE6','OSITE8'], '{"ok":true}');
 select hidden_reason into hr from public.brain_listing_state('sa') where sku = 'OSITE8'; if hr is distinct from 'missing_from_catalogue' then raise exception '3: %', hr; end if;
 if jsonb_array_length(public.order_catalog('sa', (select array_agg(listing_id) from public.brain_listings where store_code = 'sa' and sku = 'OSITE8'))) <> 0 then raise exception '3: still sold'; end if;
 -- A set with it is not sold either.
 update public.taager_catalog set item_type = 'bundle', detail = jsonb_set(detail, '{variant,bundleItems}', '[{"sku":"OSITE1","quantity":1,"productId":900000501},{"sku":"OSITE8","quantity":1,"productId":900000508}]') where market = 'sa' and sku = 'OSITE5';
 update public.taager_catalog set pieces_unknown = false where market = 'sa' and sku = 'OSITE5';
 select hidden_reason into hr from public.brain_listing_state('sa') where sku = 'OSITE5'; if hr is distinct from 'set_part_unknown' then raise exception '3: the set is %', hr; end if;
 -- Its page is read well again: sold again, by itself.
 update public.taager_catalog set detail_synced_at = clock_timestamp() + interval '1 second' where market = 'sa' and sku = 'OSITE8';
 select hidden_reason into hr from public.brain_listing_state('sa') where sku = 'OSITE8'; if hr is not null then raise exception '3: not back: %', hr; end if;

 -- 4. Back in stock and still not on the site: missing again, and the site is read again an hour later, not at once.
 update public.taager_catalog set orderable = true where market = 'sa' and sku = 'OSITE7';
 res := public.woo_site_apply('sa', keep || array['OSITE6','OSITE8'], '{"ok":true}'); if res->'missing' <> '["OSITE7"]' then raise exception '4: %', res; end if;
 update public.woo_site_checks set checked_at = date_trunc('day', now()) + interval '11 hours' where store_code = 'sa';
 if exists (select 1 from public.watch_due(date_trunc('day', now()) + interval '11 hours 30 minutes') where kind = 'site_products') then raise exception '4: too early'; end if;
 if not exists (select 1 from public.watch_due(date_trunc('day', now()) + interval '12 hours') where kind = 'site_products' and store_code = 'sa') then raise exception '4: not read again'; end if;

 -- 5. Store speed.
 delete from public.public_read_incidents where store_code = 'sa';
 perform public.public_read_report('sa', false); if (public.public_read_health('sa')->>'reads_bad')::boolean then raise exception '5: one failed read is an alarm'; end if;
 perform public.public_read_note('sa', 50, 0) from generate_series(1, 10); perform public.public_read_report('sa', false) from generate_series(1, 8);
 h := public.public_read_health('sa'); if (h->>'reads_bad')::boolean or (h->>'reads_3h')::int <> 509 or (h->>'failed_3h')::int <> 9 then raise exception '5: 9 of 509: %', h; end if;
 perform public.public_read_report('sa', false) from generate_series(1, 4);
 h := public.public_read_health('sa'); if not (h->>'reads_bad')::boolean or ((h->>'visible')::boolean and (h->>'ok')::boolean) then raise exception '5: 13 of 513 is no alarm: %', h; end if;
 update public.public_read_incidents set hour = hour - interval '4 hours' where store_code = 'sa';
 if (public.public_read_health('sa')->>'reads_bad')::boolean then raise exception '5: it does not end by itself'; end if;
 perform public.public_read_note('zz', 50, 0); perform public.public_read_note('sa', -5, null);
 if has_table_privilege('anon', 'public.taager_not_found', 'select') or has_function_privilege('anon', 'public.taager_gone(text, text)', 'execute') or not has_function_privilege('anon', 'public.public_read_note(text, integer, integer)', 'execute') then raise exception '5: rights'; end if;
end $$;
rollback;
