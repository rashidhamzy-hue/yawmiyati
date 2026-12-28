-- The owner's market check of 28 December 2026: 58 products, 37 Saudi and 21 Iraqi (the owner's file, 58 rows).
-- A product found too dear goes last in every list and never on the home page, in offers or in ads (`not_featured`), until
-- its price comes close to the market. An exact match counts most: its price is also kept as shop evidence, which the
-- nightly prices read. A look-alike only sets the reference below. A delivery fee the shop did not state is left empty: then
-- the two item prices are compared, and no fee of ours is added to theirs. Resellers of the same supplier are not a market.
-- Prices here are shop prices anyone can see. Not to be applied before the go-live list of 29 December 2026 is done.

create table public.store_market_verdicts (
  store_code text not null references public.stores(code), product_id bigint not null,
  verdict text not null check (verdict in ('good', 'fair', 'too_dear', 'not_tested')),
  match text not null check (match in ('exact', 'similar', 'none')),
  shop_price_minor bigint check (shop_price_minor > 0), shop_delivery_minor bigint check (shop_delivery_minor >= 0),
  checked_on date not null, dear boolean not null default false, flagged_by_us boolean not null default false,
  primary key (store_code, product_id)
);
comment on column public.store_market_verdicts.shop_delivery_minor is 'Null when the shop does not state it. Never an estimate.';
comment on column public.store_market_verdicts.dear is 'Worked out by store_market_apply: too dear today.';
alter table public.store_market_verdicts enable row level security;
revoke all on public.store_market_verdicts from public, anon, authenticated;

insert into public.store_market_verdicts(store_code, product_id, verdict, match, shop_price_minor, shop_delivery_minor, checked_on)
select v.s, v.p, v.v, v.m, v.price, v.delivery, date '2026-12-28' from (values
  ('sa', 21860, 'fair', 'similar', 8995, null),
  ('sa', 15944, 'fair', 'exact', 32900, null),
  ('sa', 15015, 'fair', 'exact', 34900, 0),
  ('sa', 21699, 'too_dear', 'similar', 1750, null),
  ('sa', 13665, 'too_dear', 'similar', 8280, null),
  ('sa', 21984, 'fair', 'similar', 19900, null),
  ('sa', 22759, 'too_dear', 'similar', 25900, null),
  ('sa', 19911, 'fair', 'similar', 27492, null),
  ('sa', 20079, 'too_dear', 'similar', 13900, null),
  ('sa', 17795, 'too_dear', 'similar', 3371, null),
  ('sa', 21081, 'too_dear', 'similar', 13900, null),
  ('sa', 12945, 'too_dear', 'exact', 9800, null),
  ('sa', 21881, 'too_dear', 'similar', 20400, null),
  ('sa', 19595, 'too_dear', 'similar', 2900, null),
  ('sa', 21423, 'too_dear', 'similar', 3595, null),
  ('sa', 22940, 'too_dear', 'similar', 9900, null),
  ('sa', 19774, 'too_dear', 'similar', 4900, null),
  ('sa', 15866, 'fair', 'similar', 12610, null),
  ('sa', 15971, 'fair', 'similar', 15640, null),
  ('sa', 21799, 'too_dear', 'similar', 3746, null),
  ('sa', 15568, 'too_dear', 'exact', 9500, null),
  ('sa', 13659, 'too_dear', 'similar', 1700, null),
  ('sa', 16279, 'too_dear', 'exact', 6600, null),
  ('sa', 21083, 'fair', 'similar', 35010, null),
  ('sa', 22351, 'too_dear', 'similar', 4208, null),
  ('sa', 21701, 'too_dear', 'similar', 3827, 1200),
  ('sa', 21878, 'too_dear', 'similar', 4199, null),
  ('sa', 5761, 'too_dear', 'exact', 2920, null),
  ('sa', 14074, 'too_dear', 'similar', 4600, null),
  ('sa', 20586, 'too_dear', 'similar', 4195, null),
  ('sa', 19705, 'too_dear', 'similar', 9312, null),
  ('sa', 22252, 'too_dear', 'similar', 5035, null),
  ('sa', 22150, 'too_dear', 'similar', 12200, 0),
  ('sa', 22361, 'fair', 'similar', 9900, null),
  ('sa', 16826, 'fair', 'exact', 22000, null),
  ('sa', 15307, 'too_dear', 'similar', 19999, null),
  ('sa', 19891, 'too_dear', 'similar', 6016, null),
  ('iq', 19069, 'too_dear', 'similar', 120000000, null),
  ('iq', 19540, 'fair', 'similar', 153750000, null),
  ('iq', 15204, 'too_dear', 'similar', null, null),
  ('iq', 11945, 'too_dear', 'similar', 20090000, null),
  ('iq', 20947, 'fair', 'similar', 17580000, null),
  ('iq', 18089, 'fair', 'similar', 238500000, null),
  ('iq', 11029, 'too_dear', 'similar', 20000000, null),
  ('iq', 20312, 'too_dear', 'similar', 87400000, null),
  ('iq', 13194, 'too_dear', 'similar', 34550000, null),
  ('iq', 22442, 'fair', 'similar', 58590000, 0),
  ('iq', 20170, 'fair', 'similar', 87000000, null),
  ('iq', 12069, 'fair', 'similar', 103000000, null),
  ('iq', 20269, 'too_dear', 'similar', 80000000, null),
  ('iq', 21583, 'not_tested', 'none', null, null),
  ('iq', 22683, 'good', 'similar', 43700000, null),
  ('iq', 15419, 'good', 'similar', 159000000, 5000000),
  ('iq', 12424, 'fair', 'exact', 29000000, null),
  ('iq', 16026, 'good', 'similar', 149000000, 5000000),
  ('iq', 18568, 'fair', 'similar', 45000000, 0),
  ('iq', 10210, 'good', 'similar', 167475000, null),
  ('iq', 12493, 'too_dear', 'similar', 21600000, null)
) v(s, p, v, m, price, delivery);

-- The same item in an independent shop.
insert into public.market_price_evidence(store_code, sku, url, retailer, price_minor, delivery_minor, match, confidence, credible, cited, source, seen_at)
select distinct on (e.s, t.sku, e.url) e.s, t.sku, e.url, e.shop, e.price, e.delivery, 'exact', 0.95, e.in_stock, true, 'owner', timestamptz '2026-12-28 12:00+00' from (values
  ('sa', 15944, 'https://www.noon.com/saudi-en/Z36DA86F36FEE4AF3C137Z/p/', 'Noon (seller Nekteck Official)', 32900, null, true),
  ('sa', 15015, 'https://baity.store/printer/', 'Baity (baity.store)', 34900, 0, true),
  ('sa', 15015, 'https://www.noon.com/saudi-en/ZF7C038BCF7DD77697BF8Z/p/', 'Noon (seller Qijiada)', 39900, 600, true),
  ('sa', 12945, 'https://alqussadi.com.sa/product/%D8%A7%D9%84%D8%AC%D8%B1%D9%83%D9%84-%D8%A7%D9%84%D8%B0%D9%83%D9%8A-%D9%A2%D9%A0-%D9%84%D8%AA%D8%B1-%D8%A7%D8%B5%D9%81%D8%B1/', 'Alqussadi', 9800, null, true),
  ('sa', 15568, 'https://www.noon.com/saudi-en/hair-brush-with-massage-scalp-massage-scalp-with-oil-applicator-massage-brush-with-red-light-and-vibration-hair-growth-daily-scalp-and-hair-care-red/ZD02B971DFF0FA8BD568FZ/p/', 'Noon (seller yulee)', 9500, null, true),
  ('sa', 15568, 'https://librastore.sa/products/scalp-massage-comb', 'Libra Store', 10500, null, false),
  ('sa', 16279, 'https://www.watsons.sa/products/im-sorry-for-my-skin-relaxing-cica-cleansing-foam-150ml-150-ml', 'Watsons Saudi Arabia', 5500, null, false),
  ('sa', 16279, 'https://the-aura11.com/%D8%A7%D9%85-%D8%B3%D9%88%D8%B1%D9%8A-%D9%81%D9%88%D8%B1-%D9%85%D8%A7%D9%8A-%D8%B3%D9%83%D9%86-%D8%B1%D8%BA%D9%88%D8%A9-%D8%AA%D9%86%D8%B8%D9%8A%D9%81-%D8%A7%D9%84%D8%B3%D9%8A%D9%83%D8%A7-%D8%A7%D9%84%D9%85%D8%B1%D9%8A%D8%AD%D8%A9-150-%D9%85%D9%84/p1155403004', 'The Aura', 6600, null, true),
  ('sa', 5761, 'https://www.noon.com/saudi-en/car-cup-holder-expander-car-dual-cup-holder-adjustable-2-in-1-multifunctional-car-cup-stand-expander-for-cars-360-rotating-car-coffee-drink-cup-holder-expander-adjustable-diameter/ZD1A9C4F535800CDA90BCZ/p/', 'Noon (seller Ratsaw Shop)', 2920, null, true),
  ('sa', 16826, 'https://alharbililtijara.com/products/%D9%85%D8%B5%D8%A8%D8%A7%D8%AD-%D8%B7%D8%A7%D9%82%D8%A9-%D8%B4%D9%85%D8%B3%D9%8A%D8%A9-%D8%AF%D9%8A%D9%86%D9%83%D8%B3-%D9%85%D8%B9-%D8%A8%D8%B7%D8%A7%D8%B1%D9%8A%D8%A9-%D8%A8%D8%B3%D8%B9%D8%A9-25000-%D9%85%D9%84%D9%84%D9%8A-%D8%A3%D9%85%D8%A8%D9%8A%D8%B1', 'Alharbi Lil Tijara', 22000, null, true),
  ('sa', 16826, 'https://www.sfaqatstore.com/en/product/details/1332', 'Sfaqat Store', 25000, null, true),
  ('sa', 16826, 'https://www.noon.com/saudi-en/denx-solar-street-light-dx2059/Z50017AEEB8DB171082B1Z/p/', 'Noon (seller Quick Trading)', 33000, 600, true),
  ('iq', 12424, 'https://miswag.com/products/1756575123', 'Miswag (seller Fed Store)', 29000000, null, true),
  ('iq', 12424, 'https://miswag.com/products/1756587621', 'Miswag (seller Refai Home)', 30380000, null, true),
  ('iq', 12424, 'https://www.talabtak.com/products/mknsh13', 'Talabtak', 36000000, 0, true)
) e(s, p, url, shop, price, delivery, in_stock)
  join public.brain_listings t on t.store_code = e.s and t.taager_product_id = e.p
on conflict (store_code, sku, url) do update set price_minor = excluded.price_minor, delivery_minor = excluded.delivery_minor, credible = excluded.credible, source = 'owner', confidence = 0.95, match = 'exact', seen_at = excluded.seen_at;

-- Close to the market = at most 1.30 times the shop (owner, 20 Dec 2026): totals at the door when the shop states its
-- delivery, else item price against item price. No reference: it stays too dear until it is checked again.
create function public.store_market_apply(p_store text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_dear integer; v_flag integer; v_back integer;
begin
  update public.store_market_verdicts v set dear = x.dear
    from (select v2.product_id, bool_or(v2.verdict = 'too_dear' and not coalesce(case when v2.shop_delivery_minor is not null
                   then (b.price_minor + f.delivery_fee_minor) * 10 <= (v2.shop_price_minor + v2.shop_delivery_minor) * 13 else b.price_minor * 10 <= v2.shop_price_minor * 13 end, false)) as dear
            from public.store_market_verdicts v2 join public.brain_listings b on (b.store_code, b.taager_product_id) = (v2.store_code, v2.product_id)
            join public.store_commerce_facts f on f.store_code = p_store where v2.store_code = p_store group by v2.product_id) x
   where v.store_code = p_store and v.product_id = x.product_id and v.dear is distinct from x.dear;
  -- Only a flag this step set is ever taken away by it.
  with y as (update public.brain_listings b set not_featured = true, updated_at = now() from public.store_market_verdicts v
              where v.store_code = p_store and v.dear and (b.store_code, b.taager_product_id) = (p_store, v.product_id) and not b.not_featured returning b.taager_product_id)
  update public.store_market_verdicts v set flagged_by_us = true from (select distinct taager_product_id from y) z where v.store_code = p_store and v.product_id = z.taager_product_id;
  get diagnostics v_flag = row_count;
  with y as (update public.brain_listings b set not_featured = false, updated_at = now() from public.store_market_verdicts v
              where v.store_code = p_store and not v.dear and v.flagged_by_us and (b.store_code, b.taager_product_id) = (p_store, v.product_id) and b.not_featured returning b.taager_product_id)
  update public.store_market_verdicts v set flagged_by_us = false from (select distinct taager_product_id from y) z where v.store_code = p_store and v.product_id = z.taager_product_id;
  get diagnostics v_back = row_count;
  select count(*) into v_dear from public.store_market_verdicts v where v.store_code = p_store and v.dear;
  return jsonb_build_object('too_dear', v_dear, 'newly_marked', v_flag, 'back_to_normal', v_back);
end $$;
revoke all on function public.store_market_apply(text) from public, anon, authenticated;
grant execute on function public.store_market_apply(text) to service_role;

create trigger public_snapshot_mark_upd after update on public.store_market_verdicts referencing old table as old_rows new table as new_rows for each statement execute function public.public_snapshot_mark('store_code');

-- ------------------------------------------------------------------ last in every list
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;
select pg_temp.swap('public.public_catalog_live(text)', $o$(row_number() over (order by (coalesce($o$, $n$(row_number() over (order by exists(select 1 from public.store_market_verdicts d where d.store_code=p_store and d.product_id=b.taager_product_id and d.dear),(coalesce($n$);

-- An unstated delivery fee is unknown: it is not counted, and no fee of ours stands in for it.
select pg_temp.swap('public.brain_deal_inputs(text)', $o$min(e.price_minor + coalesce(e.delivery_minor, f.delivery_fee_minor)) as door$o$, $n$min(e.price_minor + coalesce(e.delivery_minor, 0)) as door$n$);

select public.store_market_apply(s.code) from public.stores s;

-- ------------------------------------------------------------------ sa 17795 off sale (owner, 28 Dec 2026)
select public.brain_retire_listing('sa', array(select b.listing_id from public.brain_listings b where b.store_code = 'sa' and b.taager_product_id = 17795 and coalesce(b.paused->>'kind', '') <> 'retired'),
  'dearer than market: similar belts cost far less in other shops (owner, 28 Dec 2026)');
