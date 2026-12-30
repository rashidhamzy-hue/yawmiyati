-- Rollback-only test for 20261211190000_folded_pack_moves.sql.
-- The old link of a pack folded into a product card answers with the card, from the snapshot and from the live read.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; single uuid; pack uuid; p text; s_single text; s_pack text; got text; n int;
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

 -- One card: the pack is hidden as its own product, the single stays.
 select hidden_reason into p from public.brain_listing_state('ae') where listing_id = pack;
 if p is distinct from 'in_family' then raise exception 'pack should be in_family, got %', p; end if;
 select hidden_reason into p from public.brain_listing_state('ae') where listing_id = single;
 if p is not null then raise exception 'single should stay, got %', p; end if;
 if exists (select 1 from public.current_catalog_release('ae') where listing_id = pack) then raise exception 'pack still released'; end if;
 if exists (select 1 from public.public_catalog_live('ae') where listing_id = pack) then raise exception 'pack still in the catalogue'; end if;

 select slug into s_single from public.brain_listing_state('ae') where listing_id = single;
 select slug into s_pack from public.brain_listing_state('ae') where listing_id = pack;
 if s_single is null or s_pack is null or s_single = s_pack then raise exception 'slugs % %', s_single, s_pack; end if;

 -- The live read: the pack's link answers with the card.
 if not exists (select 1 from public.public_listing_moves_live('ae') m where m.slug = s_pack and m.to_slug = s_single) then
   raise exception 'move not found: %', (select jsonb_agg(m) from public.public_listing_moves_live('ae') m); end if;
 delete from public.public_snapshot where store_code = 'ae';
 select d.slug into got from public.public_catalog_detail('ae', s_pack) d;
 if got is distinct from s_single then raise exception 'live detail answered %', got; end if;

 -- The snapshot keeps the move; the card's own link still answers with itself; an unknown link answers nothing.
 perform public.public_snapshot_refresh_due();
 if not public.public_snapshot_ok('ae') then raise exception 'snapshot not ok'; end if;
 if not exists (select 1 from public.public_snapshot_moves where store_code = 'ae' and slug = s_pack and to_slug = s_single) then raise exception 'snapshot move missing'; end if;
 select d.slug into got from public.public_catalog_detail('ae', s_pack) d;
 if got is distinct from s_single then raise exception 'snapshot detail answered %', got; end if;
 select d.slug into got from public.public_catalog_detail('ae', s_single) d;
 if got is distinct from s_single then raise exception 'card detail answered %', got; end if;
 select count(*) into n from public.public_catalog_detail('ae', 'no-such-product-1');
 if n <> 0 then raise exception 'unknown link answered % rows', n; end if;

 -- Visitors never read the table itself.
 if has_table_privilege('anon', 'public.public_snapshot_moves', 'select') then raise exception 'anon can read moves'; end if;

 -- A pack of 4 pieces or more is its own product (owner, 25 Dec 2026): no move.
 update public.taager_catalog set detail = jsonb_set(detail, '{variant,bundleItems,0,quantity}', '4') where market = 'ae' and sku = 'FAM3';
 update public.brain_bundle_pages set contents = public.taager_contents((select detail from public.taager_catalog where market = 'ae' and sku = 'FAM3')) where store_code = 'ae' and listing_id = pack; -- its page was confirmed
 update public.brain_listings set extras = jsonb_set(extras, '{bundle,0,quantity}', '4') where store_code = 'ae' and listing_id = pack; -- and says four
 perform public.public_snapshot_refresh_due();
 if exists (select 1 from public.public_snapshot_moves where store_code = 'ae') then raise exception 'move kept for an unfolded pack'; end if;
 select d.slug into got from public.public_catalog_detail('ae', s_pack) d;
 if got is distinct from s_pack then raise exception 'unfolded pack answered %', got; end if;
end $$;
rollback;
