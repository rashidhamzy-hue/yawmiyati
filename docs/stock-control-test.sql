-- Rollback-only test for 20270109090000_stock_control.sql (docs/handoff/STOCK-CONTROL.md): off = nothing changes; on = check and reserve in one step,
-- the same order once, pieces given back, a sync that already holds an order, the steps, the stock run that is never a sync, and who may call what.
-- The rushes and other sellers are in scripts/stock-control-sim.ts. Made-up products only.
begin;
-- This test is about something else than the launch gate (docs/launch-gate-test.sql). Undone at the end, like everything here.
alter table public.stores disable trigger zz_launch_gate_guard;
-- Stock control may be on in the database this runs on; the test sets its own start.
update public.stock_rules set enabled = false, customer_note = false where true;
do $$
declare u uuid; r uuid; b uuid; f uuid; n integer; j jsonb; a jsonb; m text; v text; e uuid; o text; l uuid;
 img text := 'https://media.taager.com/99000001-2222-3333-4444-555555555555.jpg'; fin jsonb := '{"price":130,"originalPrice":100,"profit":30}';
begin
 foreach m in array array['public.stock_left(text,text[],timestamptz)', 'public.stock_reserve(text,text,jsonb)', 'public.stock_tick(timestamptz)', 'public.order_attempt_open(text,uuid,text)'] loop
  if has_function_privilege('anon', m, 'execute') or has_function_privilege('authenticated', m, 'execute') then raise exception '% is open', m; end if;
 end loop;
 foreach m in array array['stock_rules', 'stock_counts', 'stock_parts', 'stock_holds', 'stock_steps', 'stock_unfilled'] loop
  if has_table_privilege('anon', 'public.' || m, 'select') or has_table_privilege('authenticated', 'public.' || m, 'select') then raise exception 'table % is open', m; end if;
 end loop;
 if (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'stock_rules' and column_name in ('enabled', 'customer_note') and column_default = 'false') <> 2 then raise exception 'a switch is on by itself'; end if;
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


 create function pg_temp.ask(p_n integer, p_event uuid, p_k integer) returns jsonb language sql as $f$
  select public.order_begin('sa', p_event, encode(sha256(('phone' || p_k)::bytea), 'hex'), null, encode(sha256(('basket' || p_n)::bytea), 'hex'), null,
   jsonb_build_object('subtotal_minor', 24900 * p_n, 'delivery_minor', 0, 'total_minor', 24900 * p_n, 'saving_minor', 0, 'items', jsonb_build_array(jsonb_build_object('sku', 'STK1', 'slug', 'stk-1', 'quantity', p_n, 'total_minor', 24900 * p_n)))) $f$;

 -- While it is off no store can open, whichever way it is written.
 foreach v in array array['sa', 'ae', 'om', 'eg', 'iq'] loop
  begin update public.stores set checkout_enabled = true, catalog_release_enabled = true where code = v; raise exception '% opened without stock control', v; exception when sqlstate '22023' then if sqlerrm <> 'stock_control_off' then raise; end if; end;
 end loop;
 if exists (select 1 from public.stores where checkout_enabled) then raise exception 'a store is open'; end if;

 perform public.owner_stock_set('sa', 'enabled', 'true');
 -- The switch of one store opens that store only.
 begin update public.stores set checkout_enabled = true where code = 'ae'; raise exception 'another store opened'; exception when sqlstate '22023' then if sqlerrm <> 'stock_control_off' then raise; end if; end;
 update public.stores set checkout_enabled = true, catalog_release_enabled = true where code = 'sa';
 -- Open: stock control cannot go off, by the owner's button, by a direct write, or by removing its line. Its other settings still change.
 foreach v in array array[$q$select public.owner_stock_set('sa', 'enabled', 'false')$q$, $q$update public.stock_rules set enabled = false where store_code = 'sa'$q$, $q$delete from public.stock_rules where store_code = 'sa'$q$] loop
  begin execute v; raise exception 'stock control went off in an open store: %', v using errcode = 'YT001'; exception when sqlstate '22023' then if sqlerrm <> 'ordering_open' then raise; end if; end;
 end loop;
 perform public.owner_stock_set('sa', 'customer_note', 'true'); perform public.owner_stock_set('sa', 'customer_note', 'false');
 if not (select enabled from public.stock_rules where store_code = 'sa') or not (select checkout_enabled from public.stores where code = 'sa') then raise exception 'a refused switch changed something'; end if;
 select pieces_left into n from public.stock_left('sa', array['STK1']); if n not between 50 and 60 then raise exception 'sixty pieces give % for us', n; end if;
 -- The last pieces: two of three are asked, then two more are refused with the one that is left.
 update public.stock_counts set pieces = 3, likely = 3, others_per_day = 0.0001 where store_code = 'sa' and sku = 'STK1';
 select pieces_left into n from public.stock_left('sa', array['STK1']); if n <> 2 and n <> 3 then raise exception 'three give %', n; end if;
 update public.stock_counts set pieces = 5, likely = 5 where store_code = 'sa' and sku = 'STK1'; select pieces_left into n from public.stock_left('sa', array['STK1']);
 e := gen_random_uuid(); a := pg_temp.ask(n - 1, e, 2); o := a->>'order_number'; if o is null then raise exception 'an order under the limit was refused: %', a; end if;
 a := pg_temp.ask(n - 1, e, 2); if a->>'order_number' <> o or (select sum(pieces) from public.stock_holds where sku = 'STK1' and released_at is null) <> n - 1 then raise exception 'the same order reserved twice: %', a; end if;
 j := pg_temp.ask(2, gen_random_uuid(), 3); if j->'short'->>'slug' <> 'stk-1' or (j->'short'->>'can')::integer <> 1 or j ? 'order_number' then raise exception 'too many were accepted: %', j; end if;
 if (select count(*) from public.store_orders where store_code = 'sa' and created_at > now() - interval '1 day') <> 1 then raise exception 'a refused order left a row'; end if;
 if public.order_attempt_open('sa', e, encode(sha256('phone2'::bytea), 'hex')) is null or public.order_attempt_open('sa', e, encode(sha256('phone9'::bytea), 'hex')) is not null then raise exception 'an open attempt is answered to the wrong phone'; end if;
 -- Few left: the listing stays, with a smaller limit; none left: it is closed in the one place every page reads.
 perform public.stock_steps_refresh('sa');
 if (select step from public.stock_steps where store_code = 'sa' and sku = 'STK1') is null then raise exception 'no step for a product with one piece left'; end if;
 update public.stock_counts set pieces = 0, likely = 0 where store_code = 'sa' and sku = 'STK1'; perform public.stock_steps_refresh('sa');
 if (select hidden_reason from public.brain_listing_state('sa') where sku = 'STK1') is distinct from 'stock_closed' then raise exception 'closed is not closed: %', (select hidden_reason from public.brain_listing_state('sa') where sku = 'STK1'); end if;
 if not (pg_temp.ask(1, gen_random_uuid(), 4) ? 'short') then raise exception 'a closed product was ordered'; end if;
 -- The order is cancelled at the order site: its pieces come back.
 update public.store_orders set status = 'sent', connector_order_id = 77001, sent_at = now() where order_number = o;
 insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, items) values ('sa', 77001, o, 'cancelled', now(), now(), '[]');
 perform public.stock_follow('sa');
 if exists (select 1 from public.stock_holds where order_number = o and released_at is null) then raise exception 'a cancelled order keeps its pieces'; end if;

 -- The stock run: prices and stock of products we know; never a sync, nothing new, nothing missing, a full read stays the last full read.
 insert into public.taager_sync_batches(market, country, source, is_full, started_at, finished_at, completed_at, imported_at, handled_at, reported_at) values ('sa', 'SAU', 'taager-merchant-sync', true, now() - interval '2 hours', now() - interval '1 hour', now() - interval '1 hour', now() - interval '1 hour', now(), now()) returning id into f;
 update public.taager_catalog set seen_in_full_batch = f where market = 'sa' and sku like 'STK%';
 b := public.taager_import_begin('sa', jsonb_build_object('country', 'SAU', 'source', 'taager-stock', 'is_full', true, 'started_at', now() - interval '3 minutes', 'finished_at', now() - interval '1 minute', 'listing_count', 2));
 if (select is_full from public.taager_sync_batches where id = b) then raise exception 'a stock run called itself full'; end if;
 n := public.taager_stock_rows('sa', b, jsonb_build_array(jsonb_build_object('sku', 'STK1', 'stock', '{"stockBucket":"from_40_to_49"}'::jsonb, 'financials', fin), jsonb_build_object('sku', 'NEVERSEEN1', 'stock', null, 'financials', fin)));
 j := public.taager_stock_finish('sa', b);
 if exists (select 1 from public.taager_catalog where sku = 'NEVERSEEN1') or exists (select 1 from public.taager_changes where batch_id = b and kind in ('gone', 'new_product')) then raise exception 'a stock run added or lost a product'; end if;
 if (select missing_from_last_full_sync from jsonb_to_record(public.taager_catalog_summary('sa')) x(missing_from_last_full_sync integer)) is distinct from
    (select count(*)::integer from public.taager_catalog where market = 'sa' and seen_in_full_batch is distinct from f) then raise exception 'the missing products changed'; end if;
 if (select handled_at is null or reported_at is null from public.taager_sync_batches where id = b) then raise exception 'a quiet stock run started the work after a sync'; end if;
 if (select step from public.stock_steps where store_code = 'sa' and sku = 'STK1') = 'closed' or (select hidden_reason from public.brain_listing_state('sa') where sku = 'STK1') is not null then raise exception 'it did not come back by itself: % %', j, (select hidden_reason from public.brain_listing_state('sa') where sku = 'STK1'); end if;
 -- A full sync read before the stock run but delivered after it is still taken.
 perform public.taager_import_begin('sa', jsonb_build_object('country', 'SAU', 'source', 'taager-merchant-sync', 'is_full', true, 'started_at', now() - interval '30 minutes', 'finished_at', now() - interval '2 minutes'));

 -- Pieces Taager promised, and the switch off: everything is as before.
 j := public.owner_stock_lock('sa', m, 40); select pieces_left into n from public.stock_left('sa', array['STK1']); if n <> 40 then raise exception 'forty promised pieces give %', n; end if;
 update public.stores set checkout_enabled = false where code = 'sa';
 perform public.owner_stock_set('sa', 'enabled', 'false');
 if exists (select 1 from public.stock_steps where store_code = 'sa') then raise exception 'off is not off'; end if;
 begin update public.stores set checkout_enabled = true where code = 'sa'; raise exception 'opened again without stock control'; exception when sqlstate '22023' then if sqlerrm <> 'stock_control_off' then raise; end if; end;
 -- Another account may not touch any of it.
 perform set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000ff","role":"authenticated"}', true); perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000ff', true);
 foreach v in array array[$q$select public.owner_stock_block('sa')$q$, $q$select public.owner_stock_set('sa', 'enabled', 'true')$q$, $q$select public.owner_stock_lock('sa', 'stk-1', 1)$q$, $q$select public.owner_stock_unfilled_done('sa', 'SA-1000001')$q$, $q$select public.taager_stock_finish('sa', gen_random_uuid())$q$] loop
  begin execute v; raise exception 'open to a stranger: %', v using errcode = 'YT001'; exception when insufficient_privilege then null; end;
 end loop;
 null;
end $$;
rollback;
