-- Rollback-only test for 20261211090000_product_families.sql.
-- A Taager pack of N pieces of a product on the store is folded into that product's card: hidden as its own product,
-- offered as "N for X" on the card while cheaper than N singles, ordered as the pack's own SKU. A standing deal the
-- pack beats per piece is refused. A pack priced with delivery inside is not folded and the pair is reported.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; single uuid; pack uuid; deal uuid; p text; chk jsonb; oc jsonb;
  fin_single jsonb := '{"price":30,"originalPrice":20,"profit":10,"tieredPricing":[{"quantity":2,"price":58,"profit":20},{"quantity":3,"price":85,"profit":30}]}';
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

 -- The card offers 3 for the pack's price, shipped as the pack's SKU, and is tagged as an offer.
 if not exists (select 1 from public.store_quantity_offers('ae') o where o.listing_id = single and o.quantity = 3 and o.price_minor = 9900 and o.sku = 'FAM3') then
   raise exception 'pack not offered on the card: %', (select jsonb_agg(o) from public.store_quantity_offers('ae') o where o.listing_id = single); end if;
 if not (select offer from public.public_catalog_live('ae') where listing_id = single) then raise exception 'card not tagged as an offer'; end if;
 oc := public.order_catalog('ae', array[single]);
 if not (oc->0->'quantity_offers' @> '[{"quantity":3,"price_minor":9900,"sku":"FAM3"}]'::jsonb) then raise exception 'order catalogue: %', oc; end if;
 if not ((public.brain_offer_inputs_core('ae')->'listings') @> jsonb_build_array(jsonb_build_object('listing_id', single, 'packs', '[{"quantity":3,"price_minor":9900}]'::jsonb))) then
   raise exception 'proposer does not see the pack'; end if;

 -- A standing "3 for 139" is dearer per piece than the pack (99 for 3): refused.
 perform public.brain_offers_save('ae', jsonb_build_array(jsonb_build_object('kind', 'quantity', 'listing_id', single, 'quantity', 3, 'price_minor', 13900)));
 select id into deal from public.store_offers where store_code = 'ae' and listing_id = single and kind = 'quantity' and quantity = 3;
 select o.problem into p from public.store_offer_state('ae') o where o.id = deal;
 if p is distinct from 'dearer_per_piece_than_pack' then raise exception '3 for 139 beside a 99 pack: %', p; end if;

 -- "2 for 93" beside the 3-piece pack at 99 is a real choice (fewer pieces, less money): not refused by the pack rule.
 -- (Fewer pieces for the same money or more is refused and never shown; here 2 singles cost 98, so it cannot arise.)
 perform public.brain_offers_save('ae', jsonb_build_array(jsonb_build_object('kind', 'quantity', 'listing_id', single, 'quantity', 2, 'price_minor', 9300)));
 select o.problem into p from public.store_offer_state('ae') o where o.listing_id = single and o.kind = 'quantity' and o.quantity = 2;
 if p = 'dearer_per_piece_than_pack' then raise exception '2 for 93 beside a 3-piece pack at 99 was refused'; end if;

 -- The store check counts the folded pack as the card's deal (no 'no_quantity_deal' while the pack is offered).
 if exists (select 1 from jsonb_array_elements(public.store_check_core('ae')->'products') x where x->>'sku' = 'FAM1' and x->'problems' ? 'no_quantity_deal') then
   raise exception 'the pack on the card should count as a deal'; end if;

 -- Store check: a folded pack is not a problem, and there is no duplicate.
 chk := public.store_check_core('ae');
 if exists (select 1 from jsonb_array_elements(chk->'products') x where x->>'sku' in ('FAM1', 'FAM3') and (x->'problems' ? 'hidden_in_family' or x->'problems' ? 'duplicate_on_store')) then
   raise exception 'store check: %', chk->'products'; end if;

 -- A pack of 4 pieces or more is its own product (owner, 25 Dec 2026): two cards, and that is not a duplicate.
 update public.taager_catalog set detail = jsonb_set(detail, '{variant,bundleItems,0,quantity}', '4') where market = 'ae' and sku = 'FAM3';
 if (select hidden_reason from public.brain_listing_state('ae') where listing_id = pack) is distinct from 'bundle_contents_changed' then raise exception 'changed contents still shown'; end if;
 update public.brain_bundle_pages set contents = public.taager_contents((select detail from public.taager_catalog where market = 'ae' and sku = 'FAM3')) where store_code = 'ae' and listing_id = pack; -- its page was confirmed
 update public.brain_listings set extras = jsonb_set(extras, '{bundle,0,quantity}', '4') where store_code = 'ae' and listing_id = pack; -- and says four
 select hidden_reason into p from public.brain_listing_state('ae') where listing_id = pack;
 if p is not null then raise exception 'a 4-piece pack should be its own product, got %', p; end if;
 if exists (select 1 from public.store_quantity_offers('ae') o where o.listing_id = single and o.sku is not null) then raise exception 'unfolded pack still offered on the card'; end if;
 chk := public.store_check_core('ae');
 if exists (select 1 from jsonb_array_elements(chk->'products') x where x->>'sku' in ('FAM1', 'FAM3') and x->'problems' ? 'duplicate_on_store') then
   raise exception 'a 4-piece pack is no duplicate: %', chk->'products'; end if;
end $$;
rollback;
