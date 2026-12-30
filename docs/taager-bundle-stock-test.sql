-- Rollback-only test for 20261231157000: a bundle's stock comes from Taager's flag and from its pieces, is worked out again when a piece changes, "pieces unknown"
-- is sold but never advertised, unknown is never a number, preorderable is never stock, and an empty list that had products last week is "not sure".
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; e text; run uuid; r record; f jsonb; j jsonb; full1 uuid; full2 uuid; b uuid; t timestamptz := now(); fin jsonb := '{"price":130,"originalPrice":100,"profit":30}'; k text; l uuid; n integer;
 none jsonb := '{"stockAvailability":{"stockRange":"not_available","stockBucket":"not_available"},"financials":{"price":130,"originalPrice":100,"profit":30}}';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 insert into public.dashboard_members(user_id, store_code) select u, s.code from public.stores s on conflict do nothing;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
 create function pg_temp.lst(p text) returns jsonb language sql as $f$ select jsonb_build_object('financials', '{"price":130,"originalPrice":100,"profit":30}'::jsonb) || case when p is null then '{}'::jsonb else jsonb_build_object('stockAvailability', jsonb_build_object('stockBucket', p, 'stockRange', case when p = 'not_available' then p else 'available' end)) end $f$;
 create function pg_temp.dtl(p_avail text, p_flag boolean, p_left integer, p_items jsonb) returns jsonb language sql as $f$ select jsonb_strip_nulls(jsonb_build_object('active', true, 'variant', jsonb_build_object('images', '["https://media.taager.com/99000001-2222-3333-4444-555555555555.jpg"]'::jsonb, 'availability', p_avail, 'merchantInfo', jsonb_build_object('orderable', p_flag, 'preorderable', true, 'remainingQuantity', p_left), 'bundleItems', p_items))) $f$;
 insert into public.taager_sync_batches(market, country, is_full, completed_at, imported_at, handled_at, reported_at) values ('ae', 'ARE', true, t - interval '1 day', t - interval '1 day', t, t) returning id into full1;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at, batch_id, seen_in_full_batch) values
  ('ae', 'PIECEA', 980001, 0, 'product', 'a', pg_temp.lst('from_60_to_70'), pg_temp.dtl('available', true, 64, null), fin, t, full1, full1),
  ('ae', 'PIECEB', 980002, 0, 'product', 'b', pg_temp.lst('from_20_to_30'), pg_temp.dtl('available', true, 25, null), fin, t, full1, full1),
  ('ae', 'BUNDLE', 980003, 0, 'bundle', 'set', none, pg_temp.dtl('available', true, 0, '[{"sku":"PIECEA","quantity":2},{"sku":"PIECEB","quantity":1}]'), fin, t, full1, full1),
  ('ae', 'BNOREAD', 980004, 0, 'bundle', 'not read', none, null, fin, t, full1, full1),
  ('ae', 'BSTRANGE', 980005, 0, 'bundle', 'a piece we never saw', none, pg_temp.dtl('available', true, 0, '[{"sku":"PIECEA","quantity":1},{"sku":"NEVERSEEN","quantity":1}]'), fin, t, full1, full1),
  ('ae', 'BSTOPPED', 980006, 0, 'bundle', 'stopped by Taager', none, pg_temp.dtl('available', false, 0, '[{"sku":"PIECEA","quantity":1}]'), fin, t, full1, full1),
  ('ae', 'BBYID', 980007, 0, 'bundle', 'piece by number', none, pg_temp.dtl('available_with_low_qty', true, 0, '[{"productId":980002,"quantity":5}]'), fin, t, full1, full1),
  ('ae', 'PREORDER', 980008, 0, 'product', 'preorder only', pg_temp.lst('not_available'), pg_temp.dtl('preorder', true, 0, null), fin, t, full1, full1);
 create function pg_temp.st(p text) returns text language sql as $f$ select concat_ws(',', orderable, coalesce(stock_pieces::text, 'unknown'), pieces_unknown) from public.taager_catalog where market = 'ae' and sku = p $f$;

 -- 1. The mistake of 28 Dec: band "not_available", 0 left, and still sold. The smallest number: min(64 / 2, 25 / 1).
 if pg_temp.st('BUNDLE') <> 't,25,f' then raise exception 'bundle: %', pg_temp.st('BUNDLE'); end if;
 if pg_temp.st('BSTOPPED') <> 'f,0,f' then raise exception 'Taager stopped it: %', pg_temp.st('BSTOPPED'); end if;
 -- A piece code far longer than any number: an unknown piece, never an error.
 if (select concat_ws(',', b.orderable, coalesce(b.pieces::text, 'unknown'), b.unknown) from public.taager_bundle_stock('ae', 'X', pg_temp.dtl('available', true, 0, '[{"sku":"123456789012345678901234","quantity":1},{"sku":"PART1","quantity":2}]')) b) <> 't,unknown,t' then raise exception 'strange piece codes'; end if;
 if pg_temp.st('BSTRANGE') <> 't,unknown,t' then raise exception 'unknown piece: %', pg_temp.st('BSTRANGE'); end if;
 if pg_temp.st('BNOREAD') not like 'f,%' then raise exception 'never read: %', pg_temp.st('BNOREAD'); end if;
 if pg_temp.st('BBYID') <> 't,5,f' then raise exception 'by number: %', pg_temp.st('BBYID'); end if;
 -- Ordinary products keep their rule; "preorderable" is not stock.
 if pg_temp.st('PIECEA') <> 't,64,f' or pg_temp.st('PREORDER') not like 'f,%' then raise exception 'ordinary: % %', pg_temp.st('PIECEA'), pg_temp.st('PREORDER'); end if;
 if exists (select 1 from public.taager_stock_history where market = 'ae' and sku like 'B%') then raise exception 'a bundle band kept as a stock reading'; end if;

 -- 2. On sale, and what each reader says.
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into run;
 foreach k in array array['BUNDLE', 'BSTRANGE'] loop
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision)
   select run, 'ae', product_id, 0, name, 'bundle', 'selected', 9, '{"state":"priced","price_minor":24900}', jsonb_build_object('title', 'طقم', 'description', 'وصف.', 'image_alt', '["صورة"]'::jsonb, 'category', 'home', 'seo', jsonb_build_object('slug', 'bs-' || lower(k)), 'issues', '[]'::jsonb), 'approved' from public.taager_catalog where market = 'ae' and sku = k;
 end loop;
 perform public.brain_publish_approved('ae', run);
 create function pg_temp.hid(p text) returns text language sql as $f$ select coalesce(s.hidden_reason, 'shown') from public.brain_listing_state('ae') s join public.brain_listings b on b.listing_id = s.listing_id where b.sku = p $f$;
 create function pg_temp.fact(p text) returns jsonb language sql as $f$ select x from jsonb_array_elements(public.product_facts('ae')->'rows') x where x->>'sku' = p $f$;
 if pg_temp.hid('BUNDLE') <> 'shown' or pg_temp.hid('BSTRANGE') <> 'set_part_unknown' then raise exception 'hidden: % %', pg_temp.hid('BUNDLE'), pg_temp.hid('BSTRANGE'); end if;
 f := pg_temp.fact('BUNDLE'); if f->>'pieces' <> '25' or f ? 'stock' and f->>'stock' is not null or (f->>'orderable')::boolean is not true then raise exception 'facts: %', f; end if;
 f := pg_temp.fact('BSTRANGE'); if f->>'pieces' is not null or f->>'stock' is not null or (f->>'pieces_unknown')::boolean is not true then raise exception 'facts of an unknown piece: %', f; end if;
 if exists (select 1 from public.brain_deal_allowed('ae') a join public.brain_listings b on b.listing_id = a.listing_id where b.sku = 'BSTRANGE') then raise exception 'pieces unknown in the deal list'; end if;

 -- 3. A piece changes: the bundle follows at once, also in the news of the sync that brought the piece.
 update public.taager_sync_batches set completed_at = t - interval '2 hours' where id = full1;
 insert into public.taager_sync_batches(market, country) values ('ae', 'ARE') returning id into b;
 delete from public.taager_changes where market = 'ae';
 perform public.taager_import_put('ae', b, jsonb_build_array(jsonb_build_object('sku', 'PIECEB', 'product_id', 980002, 'item_type', 'product', 'name', 'b', 'listing', pg_temp.lst('from_0_to_10'), 'detail', pg_temp.dtl('available', true, 4, null))));
 if pg_temp.st('BUNDLE') <> 't,4,f' or pg_temp.st('BBYID') <> 'f,0,f' then raise exception 'a piece runs low: % %', pg_temp.st('BUNDLE'), pg_temp.st('BBYID'); end if;
 if not exists (select 1 from public.taager_changes where batch_id = b and sku = 'BUNDLE' and kind = 'nearly_out') then raise exception 'nearly out not told'; end if;
 perform public.taager_import_put('ae', b, jsonb_build_array(jsonb_build_object('sku', 'PIECEB', 'product_id', 980002, 'item_type', 'product', 'name', 'b', 'listing', pg_temp.lst('not_available'), 'detail', pg_temp.dtl('not_available', true, 0, null))));
 if pg_temp.st('BUNDLE') <> 'f,0,f' or pg_temp.hid('BUNDLE') <> 'out_of_stock' then raise exception 'a piece is out: % %', pg_temp.st('BUNDLE'), pg_temp.hid('BUNDLE'); end if;
 if not exists (select 1 from public.taager_changes where batch_id = b and sku = 'BUNDLE' and kind = 'out_of_stock') then raise exception 'out of stock not told'; end if;
 update public.taager_catalog set listing = pg_temp.lst('from_20_to_30'), detail = pg_temp.dtl('available', true, 25, null) where market = 'ae' and sku = 'PIECEB';
 if pg_temp.st('BUNDLE') <> 't,25,f' or pg_temp.hid('BUNDLE') <> 'shown' then raise exception 'the piece is back: % %', pg_temp.st('BUNDLE'), pg_temp.hid('BUNDLE'); end if;
 -- Enough for less than one bundle: 1 left, 2 needed. "Less than 10" for 2 needed: sold on Taager's flag, no number.
 update public.taager_catalog set listing = pg_temp.lst('less_than_10'), detail = pg_temp.dtl('available', true, 1, null) where market = 'ae' and sku = 'PIECEA';
 if pg_temp.st('BUNDLE') <> 'f,0,f' then raise exception 'too few: %', pg_temp.st('BUNDLE'); end if;
 update public.taager_catalog set detail = pg_temp.dtl('available', true, null, null) where market = 'ae' and sku = 'PIECEA';
 if pg_temp.st('BUNDLE') <> 't,unknown,f' then raise exception 'perhaps enough: %', pg_temp.st('BUNDLE'); end if;
 update public.taager_catalog set listing = pg_temp.lst('from_60_to_70'), detail = pg_temp.dtl('available', true, 64, null) where market = 'ae' and sku = 'PIECEA';

 -- 4. The missing piece arrives: known from then on. A piece that leaves Taager's full list: unknown again.
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at, batch_id) values ('ae', 'NEVERSEEN', 980009, 0, 'product', 'late', pg_temp.lst('from_30_to_40'), pg_temp.dtl('available', true, 33, null), fin, t, b);
 if pg_temp.st('BSTRANGE') <> 't,33,f' then raise exception 'the piece arrived: %', pg_temp.st('BSTRANGE'); end if;
 delete from public.taager_catalog where market = 'ae' and sku = 'NEVERSEEN';
 if pg_temp.st('BSTRANGE') <> 't,unknown,t' then raise exception 'the piece was taken away: %', pg_temp.st('BSTRANGE'); end if;
 update public.taager_catalog set synced_at = t - interval '1 day' where market = 'ae';
 insert into public.taager_sync_batches(market, country, is_full, completed_at) values ('ae', 'ARE', true, t) returning id into full2;
 update public.taager_catalog set seen_in_full_batch = full2, synced_at = t where market = 'ae' and sku in ('PIECEB', 'BUNDLE', 'BBYID');
 perform public.taager_bundles_recount('ae', null, full2);
 if pg_temp.st('BUNDLE') <> 't,unknown,t' or pg_temp.st('BBYID') <> 't,5,f' then raise exception 'gone from the full list: % %', pg_temp.st('BUNDLE'), pg_temp.st('BBYID'); end if;
 -- 5. Iraq gives no numbers: sold, no number, and not "pieces unknown" when each piece is on file.
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at) values
  ('iq', 'IQPIECE', 980001, 0, 'product', 'a', pg_temp.lst(null), pg_temp.dtl('available', true, null, null), fin, t), ('iq', 'IQBUNDLE', 980003, 0, 'bundle', 'set', none, pg_temp.dtl('available', true, 0, '[{"sku":"IQPIECE","quantity":2}]'), fin, t);
 if (select concat_ws(',', orderable, coalesce(stock_pieces::text, 'unknown'), pieces_unknown) from public.taager_catalog where market = 'iq' and sku = 'IQBUNDLE') <> 't,unknown,f' then raise exception 'Iraq'; end if;
 -- Two bundles that hold each other come to an end.
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at) values
  ('om', 'LOOP1', 980011, 0, 'bundle', 'a', none, pg_temp.dtl('available', true, 0, '[{"sku":"LOOP2","quantity":1}]'), fin, t), ('om', 'LOOP2', 980012, 0, 'bundle', 'b', none, pg_temp.dtl('available', true, 0, '[{"sku":"LOOP1","quantity":1}]'), fin, t);
 update public.taager_catalog set detail = pg_temp.dtl('available', false, 0, '[{"sku":"LOOP1","quantity":1}]') where market = 'om' and sku = 'LOOP2';
 if (select orderable from public.taager_catalog where market = 'om' and sku = 'LOOP1') then raise exception 'a bundle in a bundle'; end if;

 -- 6. An empty list: one product last time is enough for "not sure"; after eight days an empty list is an empty list.
 -- The real database holds a real list: this part begins with none (rolled back).
 delete from public.taager_sections where market = 'ae'; delete from public.taager_list_reads where market = 'ae';
 perform public.taager_sections_import('ae', jsonb_build_object('featured', jsonb_build_object('state', 'read', 'complete', true, 'read_at', t - interval '1 hour', 'skus', '["PIECEA"]'::jsonb)));
 j := public.taager_sections_import('ae', jsonb_build_object('featured', jsonb_build_object('state', 'empty', 'complete', true, 'read_at', t, 'skus', '[]'::jsonb)));
 if j->>'featured' <> 'kept' or (select state from public.taager_list_reads where market = 'ae' and section = 'featured') <> 'unsure' or not exists (select 1 from public.taager_sections where market = 'ae' and section = 'featured' and sku = 'PIECEA') then raise exception 'an empty list replaced one of an hour ago: %', j; end if;
 update public.taager_sections set read_at = t - interval '8 days', imported_at = t - interval '8 days' where market = 'ae' and section = 'featured';
 perform public.taager_sections_import('ae', jsonb_build_object('featured', jsonb_build_object('state', 'empty', 'complete', true, 'read_at', t + interval '1 second', 'skus', '[]'::jsonb)));
 if (select state from public.taager_list_reads where market = 'ae' and section = 'featured') <> 'empty' then raise exception 'empty for eight days'; end if;
end $$;
select 'taager-bundle-stock ok';
rollback;
