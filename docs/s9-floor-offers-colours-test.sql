-- Rollback-only test for 20261211440000_s9_floor_offers_colours.sql.
-- The US$3 floor; a delivery-included price takes the product's day offers off; colour twins set by hand are one card.
begin;
do $$
declare u uuid; r uuid; res jsonb; a uuid; b uuid; d1 uuid; d2 uuid; today date;
  fin jsonb := '{"price":30,"originalPrice":20,"profit":10}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"beauty","seo":{"slug":"%s"},"issues":[]}';
begin
 -- The floor is US$3 in the four newer stores and US$5 in Saudi.
 if exists (select 1 from public.store_commerce_facts f join public.stores s on s.code = f.store_code
             where f.store_code in ('ae','om','eg','iq') and f.margin_floor_minor <> round(3 * f.per_usd * power(10, s.minor_digits))::bigint) then
   raise exception 'floor not US$3: %', (select jsonb_agg(jsonb_build_object(store_code, margin_floor_minor)) from public.store_commerce_facts); end if;
 if (select margin_floor_minor from public.store_commerce_facts where store_code = 'sa') <> 1875 then raise exception 'Saudi floor changed'; end if;

 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', '09NA0002', 900000901, 0, 'product', 'sprayer white', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin),
  ('ae', '09NA0006', 900000902, 0, 'product', 'sprayer black', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000901, 0, 'sprayer white', 'single', 'selected', 8, '{"state":"priced","price_minor":13900}', format(tpl, 'بخاخ نانو أبيض', 's9-sprayer-white')::jsonb, 'approved'),
  (r, 'ae', 900000902, 0, 'sprayer black', 'single', 'selected', 8, '{"state":"priced","price_minor":13900}', format(tpl, 'بخاخ نانو أسود', 's9-sprayer-black')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('ae', true);
 select listing_id into a from public.brain_listings where store_code = 'ae' and sku = '09NA0002';
 select listing_id into b from public.brain_listings where store_code = 'ae' and sku = '09NA0006';

 -- Unrelated SKUs: two cards until they are grouped by hand; then one card and a colour choice.
 if exists (select 1 from public.store_colour_rows('ae') c where c.listing_id in (a, b)) then raise exception 'grouped without being told'; end if;
 insert into public.store_colour_groups(store_code, listing_id, stem, colour) values ('ae', a, 'nano sprayer', 'white'), ('ae', b, 'nano sprayer', 'black');
 if (select count(*) from public.store_colour_rows('ae') c where c.listing_id in (a, b)) <> 2
    or (select count(distinct c.head_listing_id) from public.store_colour_rows('ae') c where c.listing_id in (a, b)) <> 1 then
   raise exception 'hand group: %', (select jsonb_agg(c) from public.store_colour_rows('ae') c); end if;
 if (select count(*) from public.public_catalog_live('ae') where listing_id in (a, b)) <> 1 then raise exception 'not one card'; end if;
 -- A title that does not name the colour leaves the group, as for the automatic groups.
 update public.brain_listings set page = jsonb_set(page, '{title}', '"بخاخ نانو"') where listing_id = b;
 update public.country_listings set title = 'بخاخ نانو' where id = b;
 if exists (select 1 from public.store_colour_rows('ae') c where c.listing_id in (a, b)) then raise exception 'group without the colour in a title'; end if;

 -- A day offer on a product; then its price becomes delivery-included: the day offer comes off by itself.
 today := public.store_day('ae');
 insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, quantity, price_minor, position, status, meta)
   values ('ae', today, 'free_delivery', a, 1, 13900, 1, 'approved', '{}'), ('ae', today + 1, 'free_delivery', a, 1, 13900, 1, 'proposed', '{}'),
          ('ae', today, 'free_delivery', b, 1, 13900, 2, 'approved', '{}');
 insert into public.store_offers(store_code, kind, listing_id, price_minor, status) values ('ae', 'delivery_included', a, 13900, 'proposed') returning id into d1;
 if (select count(*) from public.store_daily_offers where listing_id = a and status in ('approved','proposed')) <> 2 then raise exception 'a proposal alone took day offers off'; end if;
 update public.store_offers set status = 'approved' where id = d1;
 if exists (select 1 from public.store_daily_offers where listing_id = a and status in ('approved','proposed')) then raise exception 'day offers stayed on a delivery-included product'; end if;
 if (select meta->>'rejected_reason' from public.store_daily_offers where listing_id = a and offer_day = today) is null then raise exception 'no reason recorded'; end if;
 if (select status from public.store_daily_offers where listing_id = b) <> 'approved' then raise exception 'another product''s day offer was touched'; end if;
end $$;
rollback;
