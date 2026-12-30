-- Rollback-only test for 20261209090000_quantity_deals_from_taager_tiers.sql.
-- Where Taager publishes a price for N pieces, that price is the floor for N pieces, and the offer must earn more than one single sale.
-- A product with no Taager price for N pieces has no price for N pieces with us either (20270102092000_taager_only_offers.sql).
begin;
-- This test is about the sums, with invented names: here every product counts as one people buy several of (the rule itself: quantity-and-lists-test.sql). Rolled back.
create or replace function public.bought_in_several(p_store text, p_title text, p_price_minor bigint) returns boolean language sql immutable set search_path to '' as 'select true';
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; lst jsonb; lb uuid; lc uuid; o_good uuid; o_thin uuid; o_mat uuid;
  fin jsonb := '{"price":100,"originalPrice":60,"profit":40}';
  fin_tier jsonb := '{"price":100,"originalPrice":60,"profit":40,"tieredPricing":[{"quantity":1,"price":100,"profit":40},{"quantity":2,"price":170,"profit":60}]}';
  fin_thin jsonb := '{"price":100,"originalPrice":95,"profit":5,"tieredPricing":[{"quantity":1,"price":100,"profit":5},{"quantity":2,"price":190,"profit":0}]}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
  problem_of text := 'select x->>''problem'' from jsonb_array_elements($1) x where x->>''id'' = $2::text';
  p text;
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'QTB', 900000502, 0, 'product', 'b', jsonb_build_object('financials', fin_tier), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin_tier),
  ('ae', 'QTC', 900000503, 0, 'product', 'c', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin),
  ('ae', 'QTD', 900000504, 0, 'product', 'd', jsonb_build_object('financials', fin_thin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin_thin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000502, 0, 'b', 'single', 'selected', 8, '{"state":"priced","price_minor":14900}', format(tpl, 'جهاز تدليك', 'wellness', 'qt-massager')::jsonb, 'approved'),
  (r, 'ae', 900000503, 0, 'c', 'single', 'selected', 7, '{"state":"priced","price_minor":39900}', format(tpl, 'مرتبة تدليك', 'wellness', 'qt-mattress')::jsonb, 'approved'),
  (r, 'ae', 900000504, 0, 'd', 'single', 'selected', 6, '{"state":"priced","price_minor":10900}', format(tpl, 'منظم', 'organize', 'qt-thin')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 3 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('ae', true);
 select listing_id into lb from public.brain_listings where store_code = 'ae' and sku = 'QTB';
 select listing_id into lc from public.brain_listings where store_code = 'ae' and sku = 'QTC';
 -- Store check: a deal is missing where one could pay (QTB); not where 2 pieces at 7% off earn less than one single (QTD).
 if not exists (select 1 from jsonb_array_elements(public.store_check_core('ae')->'products') x where x->>'sku' = 'QTB' and x->'problems' ? 'no_quantity_deal') then raise exception 'QTB should miss a deal'; end if;
 if exists (select 1 from jsonb_array_elements(public.store_check_core('ae')->'products') x where x->>'sku' = 'QTD' and x->'problems' ? 'no_quantity_deal') then raise exception 'QTD cannot pay for a deal'; end if;
 perform public.brain_offers_save('ae', jsonb_build_array(
   jsonb_build_object('kind', 'quantity', 'listing_id', lb, 'quantity', 2, 'price_minor', 25900),   -- wellness, Taager prices 2 pieces
   jsonb_build_object('kind', 'quantity', 'listing_id', lb, 'quantity', 3, 'price_minor', 39900),   -- Taager prices no 3 pieces
   jsonb_build_object('kind', 'quantity', 'listing_id', lc, 'quantity', 2, 'price_minor', 69900))); -- no Taager tier, over $60
 select id into o_good from public.store_offers where store_code = 'ae' and listing_id = lb and quantity = 2;
 select id into o_thin from public.store_offers where store_code = 'ae' and listing_id = lb and quantity = 3;
 select id into o_mat from public.store_offers where store_code = 'ae' and listing_id = lc;
 lst := public.brain_offers_list('ae');
 execute problem_of into p using lst, o_good; if p is not null then raise exception '2 massagers (Taager tier): %', p; end if;
 execute problem_of into p using lst, o_thin; if p is distinct from 'no_taager_quantity_price' then raise exception '3 without a tier: %', p; end if;
 execute problem_of into p using lst, o_mat;  if p is distinct from 'no_taager_quantity_price' then raise exception 'mattress: %', p; end if;
 perform public.brain_offer_decide('ae', o_good, 'approved');

 -- Floor = Taager's price for 2 (170), not 2 x 100: a price between them is not refused for the minimum...
 update public.store_offers set price_minor = 18900, status = 'proposed' where id = o_good;
 execute problem_of into p using public.brain_offers_list('ae'), o_good;
 if p = 'under_supplier_minimum' then raise exception 'tier floor not used'; end if;
 -- ...but it earns less than one single sale, so it is still refused.
 if p is distinct from 'earns_less_than_one_single' then raise exception '2 for 189: %', p; end if;
 -- Under Taager's own price for 2: refused.
 update public.store_offers set price_minor = 16900 where id = o_good;
 execute problem_of into p using public.brain_offers_list('ae'), o_good;
 if p not in ('under_supplier_minimum', 'earns_less_than_one_single', 'loss') then raise exception '2 for 169: %', p; end if;
end $$;
rollback;
