-- Rollback-only test for 20261211210000_snapshot_page_text_soft.sql.
-- A new page text does not make the prepared snapshot stand aside; a price or a pause does.
begin;
do $$
declare u uuid; r uuid; res jsonb; single uuid; pack uuid;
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

 perform public.public_snapshot_refresh_due();
 if not public.public_snapshot_ok('ae') then raise exception 'snapshot not ok after rebuild'; end if;

 -- A rewritten page (text, notes): the snapshot keeps serving; the change is recorded so the next run rebuilds.
 update public.brain_listings set page = jsonb_set(page, '{description}', '"وصف جديد."'), page_changed_at = now(), updated_at = now(), extras = coalesce(extras, '{}') || '{"note":1}'
  where store_code = 'ae' and listing_id = single;
 if not public.public_snapshot_ok('ae') then raise exception 'page text made the snapshot stand aside'; end if;
 if not exists (select 1 from public.public_snapshot_changes where soft) then raise exception 'page change not recorded'; end if;
 -- An update touching no row records nothing.
 delete from public.public_snapshot_changes where true;
 update public.brain_listings set page = page where store_code = 'ae' and listing_id = '00000000-0000-4000-8000-000000000000';
 if exists (select 1 from public.public_snapshot_changes) then raise exception 'empty update recorded'; end if;

 -- A price: at once.
 update public.brain_listings set price_minor = price_minor + 100 where store_code = 'ae' and listing_id = single;
 if public.public_snapshot_ok('ae') then raise exception 'price change served late'; end if;
 perform public.public_snapshot_refresh_due();
 -- A pause: at once.
 update public.brain_listings set paused = jsonb_build_object('by', 'brain', 'reason', 'test', 'at', now()) where store_code = 'ae' and listing_id = single;
 if public.public_snapshot_ok('ae') then raise exception 'pause served late'; end if;
end $$;
rollback;
