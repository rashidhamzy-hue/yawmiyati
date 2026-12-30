-- Rollback-only test for 20261211250000_same_product_twice.sql.
-- Two products on the store with the same Taager name are reported as "same_product_twice".
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; single uuid; pack uuid; p text; chk jsonb; flagged text[];
  fin_single jsonb := '{"price":30,"originalPrice":20,"profit":10}';
  fin_pack jsonb := '{"price":80,"originalPrice":50,"profit":30}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"beauty","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'FAM1', 900000601, 0, 'product', 'cream', jsonb_build_object('financials', fin_single),
     jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin_single),
  ('ae', 'FAM3', 900000602, 0, 'bundle', 'cream x3', jsonb_build_object('financials', fin_pack),
     jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img),
       'bundleItems', jsonb_build_array(jsonb_build_object('sku', 'FAM1', 'quantity', 3, 'productId', 'x')))), fin_pack);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000601, 0, 'cream', 'single', 'selected', 8, '{"state":"priced","price_minor":4900}', format(tpl, 'كريم الشعر', 'fam-cream')::jsonb, 'approved'),
  (r, 'ae', 900000602, 0, 'cream x3', 'single', 'selected', 7, '{"state":"priced","price_minor":9900}', format(tpl, 'كريم الشعر 3 علب', 'fam-cream-3')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('ae', true);
 select listing_id into single from public.brain_listings where store_code = 'ae' and sku = 'FAM1';
 select listing_id into pack from public.brain_listings where store_code = 'ae' and sku = 'FAM3';

 -- Before: different names, nothing reported.
 chk := public.store_check_core('ae');
 if exists (select 1 from jsonb_array_elements(chk->'products') x where x->'problems' ? 'same_product_twice') then raise exception 'flagged before'; end if;
 -- The second SKU becomes a separate product (not a pack of the first) with the very same Taager name.
 update public.taager_catalog set name = 'cream', item_type = 'product', detail = jsonb_set(detail, '{variant}', (detail->'variant') - 'bundleItems')
  where market = 'ae' and sku = 'FAM3';
 update public.brain_bundle_pages set contents = public.taager_contents((select detail from public.taager_catalog where market = 'ae' and sku = 'FAM3')) where store_code = 'ae' and listing_id = pack; -- its page was confirmed
 update public.brain_listings set extras = extras || '{"bundle": []}' where store_code = 'ae' and listing_id = pack; -- and says one product
 select hidden_reason into p from public.brain_listing_state('ae') where listing_id = pack;
 if p is not null then raise exception 'test premise: second product shown, got %', p; end if;
 chk := public.store_check_core('ae');
 select array_agg(x->>'sku' order by x->>'sku') into flagged from jsonb_array_elements(chk->'products') x where x->'problems' ? 'same_product_twice';
 if flagged is distinct from array['FAM1', 'FAM3'] then raise exception 'flagged %', flagged; end if;
 -- Hidden products are not counted.
 perform public.brain_retire_listing('ae', array[pack], 'duplicate of FAM1 in this test');
 chk := public.store_check_core('ae');
 if exists (select 1 from jsonb_array_elements(chk->'products') x where x->'problems' ? 'same_product_twice') then raise exception 'flagged after retiring'; end if;
end $$;
rollback;
