-- LOCAL ONLY (scripts/local-db/run.sh scale). Never run on staging or production.
-- Loads a store the size we are heading for, so the public read paths are timed against it:
--   per market 5,000 supplier products (about 2.3 kB of detail each), one brain run with 5,000 analysed products
--   (25,000 rows in all, about 2 kB of research each), 500 published listings, 6 stock readings per product over 14 days,
--   40 quantity deals, 6 sets, 1 free-delivery rule and 10 daily offers for today.
-- Every figure is invented (no supplier cost is real). The store is switched to "visible" so the public functions answer.
do $$
declare m text; u uuid; r uuid; n integer; pad text := repeat('وصف تفصيلي للمنتج يشرح الخامة والمقاس وطريقة الاستخدام. ', 30);
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg'; today date; cats text[] := array['kids','home','kitchen','beauty','wellness','organize','cleaning','appliances','grooming','tools','car'];
begin
  select user_id into u from public.dashboard_members limit 1;
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
  foreach m in array array['sa','ae','om','eg','iq'] loop
    if exists (select 1 from public.brain_listings where store_code = m and sku like 'SCALE%') then continue; end if;
    insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
    select m, 'SCALE' || g, 800000000 + g, 0, 'product', 'منتج ' || g,
           jsonb_build_object('financials', jsonb_build_object('price', 100 + g % 200, 'originalPrice', 50 + g % 90), 'createdAt', (now() - make_interval(days => g % 120))::text,
                              'stockAvailability', jsonb_build_object('stockRange', 'available')),
           jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img, img), 'availability', case when g % 17 = 0 then 'available_with_low_qty' else 'available' end),
                              'description', pad, 'specifications', pad),
           jsonb_build_object('price', 100 + g % 200, 'originalPrice', 50 + g % 90)
    from generate_series(1, 5000) g;
    insert into public.taager_stock_history(market, sku, observed_at, stock_bucket, stock_low)
    select m, 'SCALE' || g, now() - make_interval(days => 13 - d * 2, mins => g % 600), 'b' || d, greatest(400 - d * (g % 60), 0)
    from generate_series(1, 5000) g, generate_series(0, 5) d on conflict do nothing;
    insert into public.brain_runs(store_code, stage, status) values (m, 'review', 'awaiting_review') returning id into r;
    insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, score, economics, research, decision, content, owner_decision)
    select r, m, 800000000 + g, 0, 'منتج ' || g, 'single', cats[1 + g % 7], case when g <= 500 then 'selected' else 'researched' end, (g * 7919 % 1000) / 100.0,
           jsonb_build_object('note', left(pad, 600)), jsonb_build_object('shops', jsonb_build_array(left(pad, 700), left(pad, 700))),
           jsonb_build_object('state', 'priced', 'price_minor', ((150 + g % 200) * power(10, (select minor_digits from public.stores where code = m)))::bigint, 'positioning', 'value'),
           jsonb_build_object('title', 'منتج تجريبي رقم ' || g, 'description', left(pad, 900), 'image_alt', jsonb_build_array('صورة'), 'category', cats[1 + g % 7],
                              'seo', jsonb_build_object('slug', 'scale-' || m || '-' || g), 'issues', '[]'::jsonb,
                              'bullets', jsonb_build_array('ميزة أولى', 'ميزة ثانية', 'ميزة ثالثة'), 'faq', jsonb_build_array(jsonb_build_object('q', 'سؤال؟', 'a', 'جواب.'))),
           case when g <= 500 then 'approved' end
    from generate_series(1, 5000) g;
    perform public.brain_publish_approved(m, r);
    perform public.brain_set_release(m, true);
    -- Every real product on sale has an approved first picture (29 Dec 2026); without it the store hides all of these and the speeds are those of an empty store.
    update public.brain_listings set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', media->0->>'id') where store_code = m and sku like 'SCALE%';
    select count(*) into n from public.brain_listings where store_code = m and sku like 'SCALE%';
    if n < 450 then raise exception 'only % listings published in %', n, m; end if;
    -- Offers: deals a little under two singles, sets of two, one free-delivery rule, ten daily offers for today.
    insert into public.store_offers(store_code, kind, listing_id, quantity, price_minor, status, decided_at)
    select m, 'quantity', b.listing_id, 2, (b.price_minor * 2 * 0.97)::bigint, 'approved', now()
    from (select * from public.brain_listings where store_code = m and sku like 'SCALE%' order by sku limit 40) b;
    insert into public.store_offers(store_code, kind, price_minor, slug, title, items, status, decided_at)
    select m, 'bundle', ((a.price_minor + b.price_minor) * 0.97)::bigint, 'scale-set-' || a.rn, 'طقم ' || a.rn,
           jsonb_build_array(jsonb_build_object('listing_id', a.listing_id, 'quantity', 1), jsonb_build_object('listing_id', b.listing_id, 'quantity', 1)), 'approved', now()
    from (select *, row_number() over (order by sku) rn from public.brain_listings where store_code = m and sku like 'SCALE%') a
    join (select *, row_number() over (order by sku) rn from public.brain_listings where store_code = m and sku like 'SCALE%') b on b.rn = a.rn + 100
    where a.rn between 50 and 55;
    insert into public.store_offers(store_code, kind, price_minor, status, decided_at, meta)
    select m, 'free_delivery', f.delivery_fee_minor * 12, 'approved', now(), '{}' from public.store_commerce_facts f where f.store_code = m
    on conflict do nothing;
    today := public.store_day(m);
    insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, price_minor, position, status, decided_at, decided_via)
    select m, today, 'markdown', b.listing_id, (b.price_minor * 0.95)::bigint, row_number() over (order by b.sku), 'approved', now(), 'owner'
    from (select * from public.brain_listings where store_code = m and sku like 'SCALE%' order by sku desc limit 10) b;
  end loop;
end $$;
analyze;
select store_code, count(*) as listings from public.brain_listings group by 1 order by 1;
select count(*) as analysis_rows from public.brain_product_analysis;
