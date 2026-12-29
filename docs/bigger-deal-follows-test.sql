-- Rollback-only test for 20261211140000_bigger_deal_follows_smaller.sql.
-- A live "3 for" is kept when nothing smaller changes, and is replaced by the batch's own 3-piece proposal when the
-- batch brings a new "2 for" (otherwise the old 3-piece deal becomes dearer per piece and leaves the store).
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; l uuid; three uuid;
  fin jsonb := '{"price":100,"originalPrice":77,"profit":23,"tieredPricing":[{"quantity":2,"price":195,"profit":45},{"quantity":3,"price":290,"profit":65}]}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'BDF1', 900000701, 0, 'product', 'lamp', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000701, 0, 'lamp', 'single', 'selected', 8, '{"state":"priced","price_minor":14900}',
   '{"title":"مصباح","description":"وصف.","image_alt":["صورة"],"category":"home","seo":{"slug":"bdf-lamp"},"issues":[]}'::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 1 then raise exception 'publish %', res; end if;
 select listing_id into l from public.brain_listings where store_code = 'ae' and sku = 'BDF1';
 insert into public.store_offers(store_code, kind, listing_id, quantity, price_minor, status) values ('ae', 'quantity', l, 3, 39900, 'approved') returning id into three;

 -- Nothing smaller changes: the live 3-piece deal stays (live deals are never replaced while safe).
 res := public.brain_offers_save_core('ae', jsonb_build_array(jsonb_build_object('kind', 'quantity', 'listing_id', l, 'quantity', 3, 'price_minor', 38900)));
 if (select status from public.store_offers where id = three) <> 'approved' or (select price_minor from public.store_offers where id = three) <> 39900 then
   raise exception 'live deal replaced with nothing smaller changing'; end if;

 -- A live deal that saves more than 25% at today's price (3 for 299 on a 149 product: 33% off) may be replaced.
 update public.store_offers set price_minor = 29900 where id = three;
 res := public.brain_offers_save_core('ae', jsonb_build_array(jsonb_build_object('kind', 'quantity', 'listing_id', l, 'quantity', 3, 'price_minor', 38900)));
 if (select status from public.store_offers where id = three) <> 'proposed' or (select price_minor from public.store_offers where id = three) <> 38900 then
   raise exception 'a live deal saving over 25%% was not replaced'; end if;
 update public.store_offers set price_minor = 39900, status = 'approved' where id = three;

 -- A new "2 for" arrives with its own "3 for": the 3-piece deal follows it.
 res := public.brain_offers_save_core('ae', jsonb_build_array(
   jsonb_build_object('kind', 'quantity', 'listing_id', l, 'quantity', 2, 'price_minor', 25900),
   jsonb_build_object('kind', 'quantity', 'listing_id', l, 'quantity', 3, 'price_minor', 37900)));
 if (select status from public.store_offers where id = three) <> 'proposed' or (select price_minor from public.store_offers where id = three) <> 37900 then
   raise exception '3-piece deal did not follow the new 2-piece deal: % %', (select status from public.store_offers where id = three), (select price_minor from public.store_offers where id = three); end if;
end $$;
rollback;
