-- Rollback-only test for the quantity ladder's rule (20261230100000_one_offer_system.sql, which replaced 20261206160000's).
-- 2 and 3 pieces of any featured product, in every section and at every price, when she saves at least 5%. A product that is
-- not featured has none, approval of a refused step is refused, and an approved step switches itself off when the flag comes.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; lst jsonb; la uuid; lb uuid; lc uuid; o_ok uuid; o_small uuid; o_kitchen uuid; o_dear uuid; ok boolean;
  fin jsonb := '{"price":100,"originalPrice":60,"profit":40,"tieredPricing":[{"quantity":2,"price":190,"profit":75},{"quantity":3,"price":285,"profit":110}]}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
  problem_of text := 'select x->>''problem'' from jsonb_array_elements($1) x where x->>''id'' = $2::text';
  p text;
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'QRA', 900000401, 0, 'product', 'a', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin),
  ('ae', 'QRB', 900000402, 0, 'product', 'b', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin),
  ('ae', 'QRC', 900000403, 0, 'product', 'c', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000401, 0, 'a', 'single', 'selected', 9, '{"state":"priced","price_minor":14900}', format(tpl, 'زيت شعر', 'beauty', 'qr-oil')::jsonb, 'approved'),
  (r, 'ae', 900000402, 0, 'b', 'single', 'selected', 8, '{"state":"priced","price_minor":14900}', format(tpl, 'قطاعة خضار', 'kitchen', 'qr-chopper')::jsonb, 'approved'),
  (r, 'ae', 900000403, 0, 'c', 'single', 'selected', 7, '{"state":"priced","price_minor":39900}', format(tpl, 'مرتبة تدليك', 'home', 'qr-mattress')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 3 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('ae', true);
 select listing_id into la from public.brain_listings where store_code = 'ae' and sku = 'QRA';
 select listing_id into lb from public.brain_listings where store_code = 'ae' and sku = 'QRB';
 select listing_id into lc from public.brain_listings where store_code = 'ae' and sku = 'QRC';
 perform public.brain_offers_save('ae', jsonb_build_array(
   jsonb_build_object('kind', 'quantity', 'listing_id', la, 'quantity', 2, 'price_minor', 27900),   -- saves 6.4%
   jsonb_build_object('kind', 'quantity', 'listing_id', la, 'quantity', 3, 'price_minor', 43900),   -- saves 1.8%
   jsonb_build_object('kind', 'quantity', 'listing_id', lb, 'quantity', 2, 'price_minor', 25900),   -- a kitchen machine
   jsonb_build_object('kind', 'quantity', 'listing_id', lc, 'quantity', 2, 'price_minor', 74900))); -- one piece over $60
 select id into o_ok from public.store_offers where store_code = 'ae' and listing_id = la and quantity = 2;
 select id into o_small from public.store_offers where store_code = 'ae' and listing_id = la and quantity = 3;
 select id into o_kitchen from public.store_offers where store_code = 'ae' and listing_id = lb;
 select id into o_dear from public.store_offers where store_code = 'ae' and listing_id = lc;
 if o_ok is null or o_small is null or o_kitchen is null or o_dear is null then raise exception 'offers not saved'; end if;

 lst := public.brain_offers_list('ae');
 execute problem_of into p using lst, o_ok;      if p is not null then raise exception '2 hair oils for 279: %', p; end if;
 execute problem_of into p using lst, o_small;   if p is distinct from 'saving_too_small' then raise exception '3 for 439: %', p; end if;
 execute problem_of into p using lst, o_kitchen; if p is not null then raise exception 'kitchen: %', p; end if;
 execute problem_of into p using lst, o_dear;    if p is not null then raise exception 'over $60: %', p; end if;
 foreach o_small in array array[o_small] loop
   begin perform public.brain_offer_decide('ae', o_small, 'approved'); ok := false; exception when others then ok := true; end;
   if not ok then raise exception 'a deal that breaks the rule was approved'; end if;
 end loop;

 -- An approved step switches itself off when its product is no longer featured; four pieces are never saved.
 perform public.brain_offer_decide('ae', o_ok, 'approved');
 update public.brain_listings set not_featured = true where store_code = 'ae' and listing_id = la;
 execute problem_of into p using public.brain_offers_list('ae'), o_ok;
 if p is distinct from 'not_featured' then raise exception 'approved deal did not switch off: %', p; end if;
 begin perform public.brain_offers_save('ae', jsonb_build_array(jsonb_build_object('kind', 'quantity', 'listing_id', lb, 'quantity', 4, 'price_minor', 49900))); ok := false; exception when others then ok := true; end;
 if not ok then raise exception 'a step of 4 was saved'; end if;
end $$;
rollback;
