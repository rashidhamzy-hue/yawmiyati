-- Rollback-only test for 20270113090000_whole_sets.sql: a set is sold only while Taager's last full file holds every part, and its page counts every part.
begin;
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; l uuid; p text; f1 uuid; n integer;
  fin jsonb := '{"price":80,"originalPrice":50,"profit":30}'; img text := 'https://media.taager.com/11111111-2222-3333-4444-55555555555%s.jpg';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'WSA', 900000701, 0, 'product', 'gel', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(format(img, 1)))), fin),
  ('ae', 'WSET', 900000703, 0, 'bundle', 'gel and loofah', jsonb_build_object('financials', fin),
     jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(format(img, 3)), 'bundleItems', jsonb_build_array(
       jsonb_build_object('sku', 'WSA', 'quantity', 1, 'productId', 900000701, 'thumbnail', format(img, 1)), jsonb_build_object('sku', 'WSB', 'quantity', 2, 'productId', 900000702, 'thumbnail', format(img, 2))))), fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000703, 0, 'set', 'bundle', 'selected', 8, '{"state":"priced","price_minor":9900}',
   '{"title":"طقم جل وليفتين","description":"وصف.","image_alt":["صورة"],"category":"beauty","seo":{"slug":"whole-set"},"issues":[],"set_pieces":[{"sku":"WSA","name":"جل"},{"sku":"WSB","name":"ليفة"}]}', 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r); if (res->>'published')::int <> 1 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('ae', true);
 select listing_id into l from public.brain_listings where store_code = 'ae' and sku = 'WSET';

 -- The loofah is not in Taager's list: the page still counts it (three pieces), and the set is not sold.
 select sum((e->>'quantity')::integer) into n from public.brain_listings b, jsonb_array_elements(b.extras->'bundle') e where b.listing_id = l;
 if n is distinct from 3 then raise exception 'the page counts % pieces', n; end if;
 select hidden_reason into p from public.brain_listing_state('ae') where listing_id = l; if p is distinct from 'set_part_unknown' then raise exception 'a part is unknown: %', p; end if;
 if exists (select 1 from public.public_catalog_live('ae') where listing_id = l) then raise exception 'still in the catalogue'; end if;
 if jsonb_array_length(public.order_catalog('ae', array[l])) <> 0 then raise exception 'still sold: %', public.order_catalog('ae', array[l]); end if;

 -- Taager lists it: sold again, by itself. Taager's next full list without it: gone again.
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
 values ('ae', 'WSB', 900000702, 0, 'product', 'loofah', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(format(img, 2)))), fin);
 select hidden_reason into p from public.brain_listing_state('ae') where listing_id = l; if p is not null then raise exception 'whole again, still hidden: %', p; end if;
 insert into public.taager_sync_batches(market, country, is_full, completed_at) values ('ae', 'ARE', true, clock_timestamp()) returning id into f1;
 update public.taager_catalog set seen_in_full_batch = f1, synced_at = clock_timestamp() where market = 'ae' and sku in ('WSA', 'WSET');
 update public.taager_catalog set synced_at = now() - interval '1 day', seen_in_full_batch = null where market = 'ae' and sku = 'WSB';
 perform public.taager_bundles_recount('ae');
 select hidden_reason into p from public.brain_listing_state('ae') where listing_id = l; if p is distinct from 'set_part_unknown' then raise exception 'left the full list: %', p; end if;
 update public.taager_catalog set seen_in_full_batch = f1, synced_at = clock_timestamp() where market = 'ae' and sku = 'WSB'; perform public.taager_bundles_recount('ae');
 select hidden_reason into p from public.brain_listing_state('ae') where listing_id = l; if p is not null then raise exception 'back in the full list: %', p; end if;

 -- A page that says two while Taager sends three is hidden until it is true.
 update public.brain_listings b set extras = jsonb_set(b.extras, '{bundle}', jsonb_build_array(b.extras->'bundle'->1)) where b.listing_id = l;
 select hidden_reason into p from public.brain_listing_state('ae') where listing_id = l; if p is distinct from 'bundle_contents_changed' then raise exception 'a wrong count: %', p; end if;
 if not public.bundle_count_true('{}', (select detail from public.taager_catalog where sku = 'WSET' and market = 'ae')) then raise exception 'a page that lists no part states no number'; end if;
end $$;
rollback;
