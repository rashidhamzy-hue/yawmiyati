-- Rollback-only test for 20261203120000_standing_offers_supplier_minimum.sql.
-- A standing offer under Taager's minimum cannot be approved; an approved one switches itself off, with no owner
-- action, the moment Taager raises a minimum above it; it comes back when the minimum allows it again.
begin;
-- This test is about the sums, with invented names: here every product counts as one people buy several of (the rule itself: quantity-and-lists-test.sql). Rolled back.
create or replace function public.bought_in_several(p_store text, p_title text, p_price_minor bigint) returns boolean language sql immutable set search_path to '' as 'select true';
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; pub jsonb; lst jsonb; la uuid; lb uuid; oq uuid; oq3 uuid; ob uuid; ok boolean;
  fin_a jsonb := '{"price":125,"originalPrice":77,"profit":48,"tieredPricing":[{"quantity":2,"price":245,"profit":100},{"quantity":3,"price":370,"profit":150}]}';
  fin_b jsonb := '{"price":90,"originalPrice":50,"profit":40}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"home","seo":{"slug":"%s"},"issues":[]}';
  problem_of text := 'select x->>''problem'' from jsonb_array_elements($1) x where x->>''id'' = $2::text';
  p text;
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'MINA', 900000301, 0, 'product', 'a', jsonb_build_object('financials', fin_a), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin_a),
  ('ae', 'MINB', 900000302, 0, 'product', 'b', jsonb_build_object('financials', fin_b), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img),'financials',jsonb_build_object('discounts',jsonb_build_array(jsonb_build_object('type','second_placement','price',88,'profit',43))))), fin_b);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000301, 0, 'a', 'single', 'selected', 9, '{"state":"priced","price_minor":14900}', format(tpl, 'خلاط', 'min-blender')::jsonb, 'approved'),
  (r, 'ae', 900000302, 0, 'b', 'single', 'selected', 7, '{"state":"priced","price_minor":9900}', format(tpl, 'رف مطبخ', 'min-rack')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('ae', true);
 select listing_id into la from public.brain_listings where store_code = 'ae' and sku = 'MINA';
 select listing_id into lb from public.brain_listings where store_code = 'ae' and sku = 'MINB';
 res := public.brain_offers_save('ae', jsonb_build_array(
   jsonb_build_object('kind', 'quantity', 'listing_id', la, 'quantity', 2, 'price_minor', 25900),   -- Taager's price for 2: 245 <= 259
   jsonb_build_object('kind', 'quantity', 'listing_id', la, 'quantity', 3, 'price_minor', 36000),   -- Taager's price for 3: 370 > 360
   jsonb_build_object('kind', 'bundle', 'slug', 'min-set', 'title', 'خلاط + رف', 'price_minor', 22900, 'meta', jsonb_build_object('theme', 'pair'),
     'items', jsonb_build_array(jsonb_build_object('listing_id', la, 'quantity', 1), jsonb_build_object('listing_id', lb, 'quantity', 1)))));  -- 125 + 88 as the second product = 213 <= 229
 select id into oq from public.store_offers where store_code = 'ae' and kind = 'quantity' and quantity = 2;
 select id into oq3 from public.store_offers where store_code = 'ae' and kind = 'quantity' and quantity = 3;
 select id into ob from public.store_offers where store_code = 'ae' and slug = 'min-set';
 if oq is null or oq3 is null or ob is null then raise exception 'offers not saved: %', res; end if;

 -- 1. Under Taager's minimum for that many pieces: flagged, and approval is refused.
 lst := public.brain_offers_list('ae');
 execute problem_of into p using lst, oq3;
 if p is distinct from 'under_supplier_minimum' then raise exception '3 for 360 must be under the minimum, got %', p; end if;
 begin perform public.brain_offer_decide('ae', oq3, 'approved'); ok := false; exception when others then ok := true; end;
 if not ok then raise exception 'an offer under Taager''s minimum was approved'; end if;

 -- 2. At or above the minimum: approved and public.
 perform public.brain_offer_decide('ae', oq, 'approved'); perform public.brain_offer_decide('ae', ob, 'approved');
 pub := public.public_store_offers('ae');
 if jsonb_array_length(pub->'bundles') <> 1 then raise exception 'the set should be public: %', pub; end if;
 if not exists (select 1 from public.store_quantity_offers('ae') q where q.listing_id = la and q.quantity = 2) then raise exception 'the quantity deal should be on'; end if;

 -- 3. Taager raises the blender's minimum to 150: 2 x 150 = 300 > 259 and 150 + 90 = 240 > 229. Both switch off by themselves
 -- (and since 27 Dec 2026 the blender itself, at 149 under a minimum of 150, is not shown until it is re-priced).
 update public.taager_catalog set financials = jsonb_set(financials, '{price}', '150'), listing = jsonb_set(listing, '{financials,price}', '150') where market = 'ae' and sku = 'MINA';
 lst := public.brain_offers_list('ae');
 execute problem_of into p using lst, oq;
 if p is distinct from 'product_not_shown' then raise exception 'approved quantity deal must switch off, got %', p; end if;
 execute problem_of into p using lst, ob;
 if p is distinct from 'piece_not_shown' then raise exception 'approved set must switch off, got %', p; end if;
 pub := public.public_store_offers('ae');
 if jsonb_array_length(coalesce(pub->'bundles', '[]')) <> 0 then raise exception 'a set under the pieces'' minimums is still public: %', pub; end if;
 if exists (select 1 from public.store_quantity_offers('ae') q where q.listing_id = la and q.quantity = 2) then raise exception 'a quantity deal under the minimum is still on'; end if;
 if (select status from public.store_offers where id = oq) <> 'approved' then raise exception 'the owner''s decision must be kept'; end if;

 -- 4. The minimum comes back down: the offers return without a new decision.
 update public.taager_catalog set financials = jsonb_set(financials, '{price}', '125'), listing = jsonb_set(listing, '{financials,price}', '125') where market = 'ae' and sku = 'MINA';
 if not exists (select 1 from public.store_quantity_offers('ae') q where q.listing_id = la and q.quantity = 2) then raise exception 'the quantity deal should be back'; end if;
 if jsonb_array_length(public.public_store_offers('ae')->'bundles') <> 1 then raise exception 'the set should be back'; end if;
end $$;
rollback;
