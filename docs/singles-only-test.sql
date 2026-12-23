-- Rollback-only test for 20261223240000_s20_singles_only.sql: a product the owner sells as single pieces only gets no quantity offer.
begin;
do $$
declare u uuid; r uuid; res jsonb; l uuid;
  fin jsonb := '{"price":100,"originalPrice":77,"profit":23}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'SGL1', 900000702, 0, 'product', 'lamp', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000702, 0, 'lamp', 'single', 'selected', 8, '{"state":"priced","price_minor":14900,"quantity_offers":[{"quantity":2,"price_minor":25900}]}',
   '{"title":"مصباح","description":"وصف.","image_alt":["صورة"],"category":"home","seo":{"slug":"sgl-lamp"},"issues":[]}'::jsonb, 'approved');
 insert into public.store_singles_only(store_code, taager_product_id, reason) values ('ae', 900000702, 'test');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 1 then raise exception 'publish %', res; end if;
 select listing_id into l from public.brain_listings where store_code = 'ae' and sku = 'SGL1';
 if (select jsonb_array_length(extras->'quantity_offers') from public.brain_listings where listing_id = l) <> 0 then raise exception 'the page kept a quantity offer'; end if;
 res := public.brain_offers_save_core('ae', jsonb_build_array(jsonb_build_object('kind', 'quantity', 'listing_id', l, 'quantity', 2, 'price_minor', 25900)));
 if exists (select 1 from public.store_offers where listing_id = l) then raise exception 'a standing quantity deal was saved'; end if;
 insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, quantity, price_minor, position)
   values ('ae', public.store_day('ae') + 1, 'quantity', l, 2, 25900, 1);
 if exists (select 1 from public.store_daily_offers where listing_id = l) then raise exception 'a daily quantity deal was saved'; end if;
 -- One piece at a lower price is still an ordinary daily offer, and a product off the list sells in quantity again.
 insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, quantity, price_minor, position)
   values ('ae', public.store_day('ae') + 1, 'markdown', l, 1, 13900, 1);
 if not exists (select 1 from public.store_daily_offers where listing_id = l) then raise exception 'a single-piece offer was refused'; end if;
 delete from public.store_singles_only where taager_product_id = 900000702;
 res := public.brain_offers_save_core('ae', jsonb_build_array(jsonb_build_object('kind', 'quantity', 'listing_id', l, 'quantity', 2, 'price_minor', 25900)));
 if not exists (select 1 from public.store_offers where listing_id = l) then raise exception 'the deal of an ordinary product was refused'; end if;
end $$;
rollback;
