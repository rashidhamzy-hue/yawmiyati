-- Rollback-only test for 20261231120000_taager_changes.sql and 20261231121000_taager_after_sync.sql. The whole way through, with the real
-- rules, is scripts/taager-deals-sim.ts; here: who may call what, the limits of what is stored, a bundle confirmed only after its page
-- changed, a sale read long ago, an import that broke off, and the hours in which nothing starts.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; b uuid; b2 uuid; j jsonb; l uuid; r uuid; n integer; ok boolean; f text; t0 timestamptz := now();
  fin jsonb := '{"price":100,"originalPrice":77,"profit":23}'; img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  one jsonb := '{"variant":{"bundleItems":[{"sku":"P","productId":1,"quantity":1}]}}';
begin
 -- 1. Nothing of this is open to a visitor or to a signed-in stranger.
 foreach f in array array['taager_after_sync_take(timestamptz)', 'taager_after_sync_tick(timestamptz)', 'taager_sync_report(timestamptz)', 'taager_after_sync_done(text, uuid, timestamptz)', 'brain_deal_list(text, integer)', 'brain_deal_inputs(text)', 'brain_deals_save(text, jsonb)', 'brain_daily_offers_after_sync(text)', 'brain_bundle_page_confirm(text, uuid)'] loop
  if has_function_privilege('anon', 'public.' || f, 'execute') or has_function_privilege('authenticated', 'public.' || f, 'execute') then raise exception '% is open', f; end if;
 end loop;
 if has_function_privilege('anon', 'public.taager_places_import(text, jsonb)', 'execute') then raise exception 'places open to visitors'; end if;
 foreach f in array array['taager_changes', 'taager_places', 'brain_deals', 'brain_bundle_pages'] loop
  if has_table_privilege('anon', 'public.' || f, 'select') or has_table_privilege('authenticated', 'public.' || f, 'select') then raise exception '% can be read', f; end if;
 end loop;
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 begin perform public.taager_places_import('sa', '[]'); ok := false; exception when insufficient_privilege then ok := true; end;
 if not ok then raise exception 'a stranger wrote places'; end if;
 perform set_config('request.jwt.claim.sub', u::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);

 -- 2. Addresses only: a login page, a query, another kind of thing are refused one by one, the rest is kept.
 if public.taager_places_import('sa', '[{"path":"/sa/explore/products/weekend-offers","kind":"offers","name":"A  B","products":12},{"path":"/sa/عروض","kind":"banner"},{"path":"/sa/x?token=abc","kind":"page"},{"path":"/sa/login","kind":"page"},{"path":"/sa/my-wallet","kind":"page"},{"path":"/sa/y","kind":"odd"},{"path":"https://x.example","kind":"page"}]') <> 2 then raise exception 'places'; end if;
 if (select name from public.taager_places where path like '%weekend%') <> 'A B' then raise exception 'name'; end if;

 -- 3. A sale: on only between its dates, and long enough. One whose detail was read four days ago is not counted on.
 if not public.taager_sale_on('{"price_minor":1,"cost_minor":1}', now(), now() + interval '9 days') then raise exception 'a sale without dates is on'; end if;
 if public.taager_sale_on(jsonb_build_object('expires_at', to_char(now() + interval '1 day', 'YYYY-MM-DD"T"HH24:MI:SS')), now(), now() + interval '2 days') then raise exception 'too short'; end if;
 if public.taager_sale_on(jsonb_build_object('starts_at', to_char(now() + interval '2 days', 'YYYY-MM-DD"T"HH24:MI:SS')), now()) or public.taager_sale_on(null, now()) then raise exception 'not started'; end if;

 -- 4. A bundle: hidden when its contents change, back only after its page was changed and confirmed.
 insert into public.brain_runs(store_code, stage, status) values ('sa', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('sa', 'P', 1, 0, 'product', 'p', jsonb_build_object('financials', fin), '{"variant":{}}', fin),
  ('sa', 'TCBOX', 900000901, 0, 'bundle', 'b', jsonb_build_object('financials', fin), jsonb_set(one, '{variant,images}', jsonb_build_array(img)), fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'sa', 900000901, 0, 'b', 'bundle', 'selected', 9, '{"state":"priced","price_minor":14900}', '{"title":"طقم","description":"وصف.","image_alt":["صورة"],"category":"home","seo":{"slug":"tc-box"},"issues":[]}', 'approved');
 perform public.brain_publish_approved('sa', r);
 select listing_id into l from public.brain_listings where store_code = 'sa' and sku = 'TCBOX';
 if (select hidden_reason from public.brain_listing_state('sa') where listing_id = l) is not null then raise exception 'box not shown'; end if;
 update public.taager_catalog set detail = jsonb_set(detail, '{variant,bundleItems,0,quantity}', '3') where sku = 'TCBOX';
 if (select hidden_reason from public.brain_listing_state('sa') where listing_id = l) is distinct from 'bundle_contents_changed' then raise exception 'changed box still shown'; end if;
 -- A quick sync brings no detail; it does not make the box look right again.
 update public.taager_catalog set synced_at = now() where sku = 'TCBOX';
 if (select hidden_reason from public.brain_listing_state('sa') where listing_id = l) is distinct from 'bundle_contents_changed' then raise exception 'forgotten'; end if;
 update public.taager_changes set at = now() + interval '1 minute' where sku = 'TCBOX';
 begin perform public.brain_bundle_page_confirm('sa', l); ok := false; exception when invalid_parameter_value then ok := true; end;
 if not ok then raise exception 'confirmed without a new page'; end if;
 update public.taager_changes set at = now() - interval '1 day' where sku = 'TCBOX';
 update public.brain_listings set page_changed_at = now() where listing_id = l;
 -- A page that still says one piece is not confirmed.
 begin perform public.brain_bundle_page_confirm('sa', l); ok := false; exception when invalid_parameter_value then ok := true; end;
 if not ok then raise exception 'confirmed with the old number of pieces'; end if;
 update public.brain_listings set extras = jsonb_set(extras, '{bundle,0,quantity}', '3') where listing_id = l;
 if not public.brain_bundle_page_confirm('sa', l) then raise exception 'not confirmed'; end if;
 if (select hidden_reason from public.brain_listing_state('sa') where listing_id = l) is not null then raise exception 'confirmed box not back: %', (select hidden_reason from public.brain_listing_state('sa') where listing_id = l); end if;

 -- 5. The deal list: a set whose piece is not on file is never pushed (28 Dec 2026), nor sold (30 Dec 2026); it is once the piece is known.
 delete from public.taager_catalog where market = 'sa' and sku = 'P';
 if public.brain_deals_save('sa', jsonb_build_array(jsonb_build_object('listing_id', l, 'score', 50))) <> 0 then raise exception 'pieces unknown listed'; end if;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values ('sa', 'P', 900000902, 0, 'product', 'p', jsonb_build_object('financials', fin, 'stockAvailability', '{"stockBucket":"100-500"}'::jsonb), '{"variant":{"merchantInfo":{"orderable":true},"availability":"available"}}', fin);
 if public.brain_deals_save('sa', jsonb_build_array(jsonb_build_object('listing_id', l, 'score', 50))) <> 1 then raise exception 'not saved'; end if;
 if jsonb_array_length(public.brain_deal_list('sa')) <> 1 then raise exception 'not listed'; end if;
 update public.brain_listings set not_featured = true where listing_id = l;
 if public.brain_deal_list('sa') <> '[]' then raise exception 'judged again on every read'; end if;

 -- 6. An import that breaks off is looked after half an hour later, never as a full one; an empty one is closed; nothing starts at night.
 update public.taager_sync_batches set handled_at = now(), reported_at = now() where true;
 b := public.taager_import_begin('ae', jsonb_build_object('country', 'ARE', 'is_full', true, 'started_at', now() - interval '1 hour', 'finished_at', now(), 'errors', '[{"productId":7,"status":500}]'::jsonb));
 if not (select is_full from public.taager_sync_batches where id = b) then raise exception 'one product page is not the list'; end if;
 b2 := public.taager_import_begin('om', jsonb_build_object('country', 'OMN', 'is_full', true, 'started_at', now() - interval '1 hour', 'finished_at', now(), 'errors', '[{"page":3,"status":500}]'::jsonb));
 if (select is_full from public.taager_sync_batches where id = b2) then raise exception 'a missing list page is half a file'; end if;
 perform public.taager_import_rows('ae', b, jsonb_build_array(jsonb_build_object('sku', 'AETC0001', 'product_id', 900000911, 'item_type', 'product', 'name', 'x', 'listing', jsonb_build_object('financials', fin))));
 if public.taager_import_go('ae', b)->>'verdict' <> 'passed' then raise exception 'a good file'; end if;
 if public.taager_after_sync_take(t0 + interval '10 minutes') is not null then raise exception 'taken while it arrives'; end if;
 j := public.taager_after_sync_take(t0 + interval '31 minutes');
 if j->>'store' is distinct from 'ae' then raise exception 'broken off %', j; end if;
 if (select handled_at from public.taager_sync_batches where id = b2) is null then raise exception 'the empty one is still open'; end if;
 for n in 1..4 loop perform public.taager_after_sync_take(t0 + interval '31 minutes' + n * interval '6 minutes'); end loop;
 if public.taager_after_sync_take(t0 + interval '70 minutes') is not null then raise exception 'a sixth try'; end if;
 if not (select after ? 'failed' from public.taager_sync_batches where id = b) then raise exception 'five tries, then it says so'; end if;
 if public.taager_sync_report(t0 + interval '80 minutes') is null then raise exception 'no message'; end if;
 if (select payload->'stores'->0->>'failed' from public.owner_channel_outbox where kind = 'taager_sync') is distinct from 'true' then raise exception 'the failure is told'; end if;
 if public.taager_after_sync_tick(((now() at time zone 'utc')::date + time '03:30') at time zone 'utc') <> 0 then raise exception 'night'; end if;
end $$;
select 'PASSED: taager-changes' as result;
rollback;
