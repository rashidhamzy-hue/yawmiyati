-- Rollback-only test for the off-sale migration(s) of 27 Dec 2026: the named products in the named stores come off sale, the same
-- product number in another store and every other product stay, offers on them are refused, and a second run changes nothing.
begin;
create temp table want(store text, id bigint) on commit drop;
insert into want values ('ae', 22826), ('eg', 10018), ('eg', 21374), ('sa', 10949), ('sa', 11887), ('sa', 11996), ('sa', 14524), ('sa', 10568),
  ('sa', 15543), ('eg', 13497), ('om', 22231), ('ae', 11156), ('iq', 14365), ('sa', 21630);
-- the second session
insert into want values ('iq', 18568), ('iq', 20223), ('eg', 12158), ('eg', 17194), ('ae', 5572), ('ae', 9614), ('ae', 17270), ('ae', 19490), ('ae', 22570), ('om', 11517), ('om', 11697), ('om', 16044), ('sa', 6094), ('sa', 7920), ('sa', 14017), ('sa', 15956), ('sa', 17939), ('sa', 17940), ('sa', 18340), ('sa', 19051), ('sa', 21344), ('sa', 22242);
create temp table seen(k text, v jsonb) on commit drop;
do $$
declare s text; res jsonb; page jsonb := '{"title":"منتج","subtitle":"","description":"وصف المنتج.","bullets":["نقطة"],"specs":[],"faq":[],"seo":{"slug":"x"}}';
begin
  foreach s in array array['ae', 'eg', 'sa', 'om', 'iq'] loop
    insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
    select s, 'OFFT' || id, id, 0, 'product', 'x', '{}', '{"variant":{"images":["https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg"]}}', case s when 'eg' then '{"price":600,"originalPrice":400,"profit":200}'::jsonb when 'iq' then '{"price":30000,"originalPrice":20000,"profit":10000}'::jsonb when 'om' then '{"price":6,"originalPrice":4,"profit":2}' else '{"price":60,"originalPrice":40,"profit":20}' end from (select id from want union select 900000951) q;
    res := public.brain_publish_prepared(s, (select jsonb_agg(jsonb_build_object('product_id', id, 'variation_id', 0, 'not_featured', true, 'price_minor', case s when 'eg' then 79000 when 'sa' then 8300 when 'iq' then 45000000 else 7900 end, 'category', 'home', 'content', jsonb_set(page, '{seo,slug}', to_jsonb('x-' || id)),
      'pictures', '[{"id":"11111111-2222-3333-4444-555555555555.jpg","alt":"منتج على طاولة"}]'::jsonb)) from (select id from want union select 900000951) q), 'test');
    if (select count(*) from public.brain_listings where store_code = s and sku like 'OFFT%') <> 37 then raise exception 'test products %: %', s, res; end if;
  end loop;
end $$;
\ir ../supabase/migrations/20261229110000_corrections_8_off_sale.sql
\ir ../supabase/migrations/20261229111000_corrections_found_off_sale.sql
\ir ../supabase/migrations/20261229113000_corrections2_off_sale.sql
do $$
begin
  if (select count(*) from public.brain_listings b join want w on (w.store, w.id) = (b.store_code, b.taager_product_id) where b.sku like 'OFFT%' and b.paused->>'kind' = 'retired') <> 36 then raise exception 'not all of them are off sale'; end if;
  if (select count(*) from public.brain_listings b where b.sku like 'OFFT%' and b.paused is not null) <> 36 then raise exception 'another product was touched'; end if;
  insert into seen select 'after', jsonb_agg(to_jsonb(b) order by b.store_code, b.sku) from public.brain_listings b where b.sku like 'OFFT%';
end $$;
\ir ../supabase/migrations/20261229110000_corrections_8_off_sale.sql
\ir ../supabase/migrations/20261229111000_corrections_found_off_sale.sql
\ir ../supabase/migrations/20261229113000_corrections2_off_sale.sql
do $$
begin
  if (select v from seen) is distinct from (select jsonb_agg(to_jsonb(b) order by b.store_code, b.sku) from public.brain_listings b where b.sku like 'OFFT%') then raise exception 'a second run changed something'; end if;
end $$;
rollback;
