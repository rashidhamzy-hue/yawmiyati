-- PRACTICE COPY ONLY. Fills an empty practice copy to the size of the real stores (counted on 30 Dec 2026): as many products, listings,
-- quantity prices, pairs and daily offers per store, and product details as heavy as Taager's. Every price and product is made up.
--   psql ... -f scripts/local-db/load-real-size.sql      (used by scripts/order-speed-sim.ts)
--   PGOPTIONS="-c yaw.times=3" psql ...                 three times as many of everything (scripts/local-db/offers-same.sh)
-- What a store holds on purpose: prices of every kind that count and that do not (too small a saving, too thin, under the minimum), packs of
-- Taager folded into their product, products paused, sold out, not featured, without an approved picture, and pairs that share products.
do $$ begin if (select count(*) from public.brain_listings) > 20 then raise exception 'practice copy only, and an empty one'; end if; end $$;
do $$
declare z record; u uuid; r uuid; b uuid; usd numeric; dig smallint; day date; v_cats text[] := array['kids','home','kitchen','beauty','wellness','organize','cleaning','appliances','grooming','tools','car'];
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
begin
  select user_id into u from public.dashboard_members limit 1;
  insert into public.dashboard_members(user_id, store_code) select u, s.code from public.stores s on conflict do nothing;
  perform set_config('request.jwt.claim.sub', u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
  for z in select v.m, v.country, v.catalog * k as catalog, v.listed * k as listed, v.published * k as published, v.on_sale * k as on_sale, v.deals * k as deals, v.deals_off * k as deals_off, v.pairs * k as pairs, v.pairs_off * k as pairs_off, v.daily
             from (select coalesce(nullif(current_setting('yaw.times', true), ''), '1')::integer as k) n, (values ('sa','SAU',4482,1578,1326,1292,990,1933,60,18,12), ('eg','EGY',1288,339,308,293,61,419,23,5,4), ('iq','IRQ',844,315,297,291,53,211,19,2,3),
                                 ('ae','ARE',357,141,104,101,30,104,5,5,2), ('om','OMN',344,128,117,108,26,80,2,3,1)) v(m, country, catalog, listed, published, on_sale, deals, deals_off, pairs, pairs_off, daily) loop
    select f.per_usd, s.minor_digits, public.store_day(z.m) into usd, dig, day from public.store_commerce_facts f join public.stores s on s.code = f.store_code where f.store_code = z.m;
    insert into public.taager_sync_batches(market, country, source, is_full, started_at, completed_at, imported_at, handled_at, reported_at)
      values (z.m, z.country, 'practice', true, now() - interval '6 hours', now() - interval '5 hours', now() - interval '5 hours', now(), now()) returning id into b;
    create temp table made on commit drop as
      select g, z.m || 'R' || g as sku, round((6 + g * 37 % 40) * usd, dig) as cost, round((11.4 + (g * 37 % 40) * 1.02) * usd, dig) as least, round((11.4 + (g * 37 % 40) * 1.02) * usd * (1.02 + (g % 9) * 0.03), dig) as price,
             -- One listing in 25 is Taager's own pack of 2 or 3 pieces of the product before it.
             case when g % 25 = 0 and g <= z.listed then 2 + (g / 25) % 2 end as pack
        from generate_series(1, z.catalog) g;
    update made p set cost = round(h.cost * p.pack * 0.9, dig), least = round(h.least * p.pack * 0.9, dig), price = round(h.price * p.pack * 0.92, dig) from made h where p.pack is not null and h.g = p.g - 1;
    insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at, detail_synced_at, batch_id, seen_in_full_batch)
      select z.m, x.sku, 600000000 + x.g, 0, case when x.pack is null then 'product' else 'bundle' end, 'منتج ' || x.g,
             jsonb_build_object('financials', x.fin, 'createdAt', '2026-10-01T00:00:00Z', 'pad', left(x.pad, 500), 'stockAvailability', jsonb_build_object('stockRange', 'available', 'stockBucket',
               case when x.g % 31 = 0 then 'less_than_10' when x.g % 29 = 0 then 'from_10_to_19' else 'from_' || (20 + x.g % 9 * 10) || '_to_' || (29 + x.g % 9 * 10) end)),
             jsonb_build_object('active', true, 'pad', x.pad, 'text', repeat('وصف تفصيلي للمنتج. ', 80), 'variant', jsonb_build_object('images', jsonb_build_array(img, img), 'availability', case when x.g % 41 = 0 then 'not_available' else 'available' end,
               'merchantInfo', jsonb_build_object('orderable', x.g % 41 <> 0), 'financials', jsonb_build_object('discounts', x.cuts),
               'bundleItems', case when x.pack is not null then jsonb_build_array(jsonb_build_object('sku', z.m || 'R' || (x.g - 1), 'quantity', x.pack)) end)),
             x.fin, now() - interval '5 hours', now() - interval '5 hours', b, b
        from (select m.*, (select string_agg(md5(m.sku || i), '') from generate_series(1, 60) i) as pad,
                     jsonb_build_object('price', m.least, 'originalPrice', m.cost, 'profit', m.least - m.cost, 'tieredPricing', case when m.pack is null and m.g % 6 <> 0 then
                       (select jsonb_agg(jsonb_build_object('quantity', q, 'price', round(q * m.least * (1.08 - q * 0.08), dig), 'profit', round(q * m.least * (1.08 - q * 0.08) - q * m.cost * (1.06 - q * 0.07), dig))) from generate_series(2, 3) q) else '[]'::jsonb end) as fin,
                     case when m.g % 3 = 0 then jsonb_build_array(jsonb_build_object('type', 'second_placement', 'price', round(m.least * 0.8, dig), 'profit', round(m.least * 0.8 - m.cost * 0.7, dig))) else '[]'::jsonb end
                       || case when m.g % 20 = 7 then jsonb_build_array(jsonb_build_object('type', 'sale', 'price', round(m.least * 0.75, dig), 'profit', round(m.least * 0.75 - m.cost * 0.6, dig))) else '[]'::jsonb end as cuts
                from made m) x;
    insert into public.brain_runs(store_code, stage, status) values (z.m, 'review', 'awaiting_review') returning id into r;
    insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, score, decision, content, owner_decision)
      select r, z.m, 600000000 + m.g, 0, 'منتج ' || m.g, 'single', v_cats[1 + m.g % 7], 'selected', (m.g * 7919 % 1000) / 100.0,
             jsonb_build_object('state', 'priced', 'price_minor', round(m.price * power(10::numeric, dig))::bigint) || case when m.g % 26 = 0 then '{"not_featured_why":["profit_0_at_minimum"]}'::jsonb else '{}'::jsonb end,
             jsonb_build_object('title', case when m.g % 7 = 0 then 'منتج ' else 'أكياس تخزين ' end || m.g, 'description', repeat('وصف المنتج. ', 60), 'image_alt', '["صورة"]'::jsonb, 'category', v_cats[1 + m.g % 7], 'issues', '[]'::jsonb,
               'seo', jsonb_build_object('slug', 'real-' || z.m || '-' || m.g), 'bullets', jsonb_build_array(left(md5(m.sku), 20)), 'faq', jsonb_build_array(jsonb_build_object('q', 'سؤال؟', 'a', repeat('جواب. ', 40)))), 'approved'
        from made m where m.g <= z.listed;
    perform public.brain_publish_approved(z.m, r);
    drop table made;
    update public.brain_listings x set price_since = now() - interval '40 days', not_featured = v.g % 13 = 0,
           extras = coalesce(x.extras, '{}'::jsonb) || case when v.g % 53 = 0 then '{}'::jsonb else jsonb_build_object('main_picture_ok', x.media->0->>'id') end,
           paused = case when v.g > z.on_sale and v.g <= z.published then '{"kind":"owner"}'::jsonb end
      from (select l.listing_id, substring(l.sku from 'R(\d+)$')::integer as g from public.brain_listings l where l.store_code = z.m and l.sku like z.m || 'R%') v where x.store_code = z.m and x.listing_id = v.listing_id;
    if (select count(*) from public.brain_listings l where l.store_code = z.m) <> z.listed then raise exception 'not all listings of % were published', z.m; end if;
    create temp table shop on commit drop as select l.listing_id, l.price_minor, substring(l.sku from 'R(\d+)$')::integer as g from public.brain_listings l where l.store_code = z.m;
    -- Quantity prices: approved ones on the products on sale, refused ones that only take room. Some are 1% too dear, on purpose.
    insert into public.store_offers(store_code, kind, listing_id, quantity, price_minor, status, decided_at)
      select z.m, 'quantity', x.listing_id, x.q, x.p, case when x.n <= z.deals then 'approved' else 'rejected' end, now() from (
        select s.listing_id, q, round(s.price_minor * q * case when s.g % 11 = 0 then 0.96 when q = 2 then 0.93 else 0.89 end)::bigint as p, row_number() over (order by (s.g % 6 = 0 or s.g % 25 = 0), s.g > z.on_sale, s.g, q) as n
          from shop s, generate_series(2, 3) q) x where x.n <= z.deals + z.deals_off;
    -- Pairs: "add this for X". Every fifth shares its second product with the one before.
    insert into public.store_offers(store_code, kind, price_minor, slug, title, items, status, decided_at, meta)
      select z.m, 'bundle', round(a.price_minor + x.price_minor * 0.85)::bigint, 'pair-' || i, 'مع هذا المنتج ' || i,
             jsonb_build_array(jsonb_build_object('listing_id', a.listing_id, 'quantity', 1), jsonb_build_object('listing_id', x.listing_id, 'quantity', 1)), case when i <= z.pairs then 'approved' else 'rejected' end, now(), '{"theme":"pair","tagline":"أضف"}'
        from generate_series(1, z.pairs + z.pairs_off) i join shop a on a.g = 1 + (i * 7) % (z.on_sale - 1) join shop x on x.g = 3 * (1 + (i - (case when i % 5 = 0 then 1 else 0 end)) * 2 % (z.on_sale / 3)) where a.g <> x.g;
    insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, price_minor, position, status, decided_at, decided_via, meta)
      select z.m, day, 'markdown', s.listing_id, round(s.price_minor * 0.89)::bigint, row_number() over (order by s.g), 'approved', now(), 'rules', '{"taager_sale":true}' from (select * from shop where g % 20 = 7 and g <= z.on_sale order by g limit z.daily) s;
    drop table shop;
    update public.country_listings l set status = 'archived' from public.brain_listings x where x.store_code = z.m and (l.store_code, l.id) = (z.m, x.listing_id) and substring(x.sku from 'R(\d+)$')::integer > z.published;
    insert into public.taager_stock_velocity_cache(market, sku, per_day) select z.m, t.sku, t.product_id % 7 from public.taager_catalog t where t.market = z.m on conflict do nothing;
  end loop;
end $$;
update public.stores set catalog_release_enabled = true where true;
delete from public.catalog_release_log where true;
insert into public.catalog_release_log(store_code, enabled, changed_by, changed_at) select s.code, true, (select m.user_id from public.dashboard_members m limit 1), now() - interval '60 days' from public.stores s;
analyze;
