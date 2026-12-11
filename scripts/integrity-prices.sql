-- Independent price proof (session 13, 11 Dec 2026). Read-only. It recomputes every shown price from the raw Taager
-- rows (taager_catalog.financials) with its own arithmetic: nothing here calls the pricing code, the price audit or
-- any database function of theirs. Run it with read-only SQL; every row it returns is a disagreement to explain.
-- 11 Dec 2026: 2 rows (Egypt, margin 50.1% and 50.7%), the same two the nightly audit flags; nothing else in five stores.
--   cost      = financials.originalPrice        Taager's minimum = financials.price       maximum = pricingRange.max | maxPrice
--   profit per delivered order = price - cost - VAT on the part above Taager's minimum (Saudi 15%) - what refused
--               orders cost each delivered one (Egypt: 5 EGP x (1 - rate) / rate, rate 65%)
--   floors: US$5 in Saudi, US$3 elsewhere; margin = profit / price, allowed 15% to 50%
--   a quantity deal: cheaper per piece than one piece and than every smaller deal; profit at the full cost of every piece
--   a set: cheaper than its pieces bought apart; profit at the full cost of every piece
--   free delivery (an offer or a day's offer): the dearest delivery fee comes out of the profit and it still clears the floor
--   a crossed-out price (a one-day lower price): equal to the price the product is really sold at
with m(store, digits, per_usd, floor_usd, vat_bps, refusal, rate_bps, worst_delivery) as (values
    ('sa', 2, 3.75::numeric,   5, 1500, 0,   7500, 28::numeric),
    ('ae', 2, 3.6725,          3, 0,    0,   7500, 19),
    ('om', 3, 0.3845,          3, 0,    0,   7000, 3),
    ('eg', 2, 48,              3, 0,    5,   6500, 105),
    ('iq', 3, 1310,            3, 0,    0,   7000, 7000)),
l as (
  select b.store_code as store, b.listing_id, b.sku, left(b.page->>'title', 60) as title,
         b.price_minor / power(10, m.digits)::numeric as price,
         nullif(t.financials->>'originalPrice', '')::numeric as cost,
         nullif(t.financials->>'price', '')::numeric as tmin,
         nullif(coalesce(t.financials->'pricingRange'->>'max', t.financials->>'maxPrice'), '')::numeric as tmax,
         t.financials->'tieredPricing' as tiers, b.extras->'quantity_offers' as deals, b.pricing->>'band_exception' as band_exception,
         m.digits, m.per_usd, m.floor_usd * m.per_usd as floor_local, m.vat_bps, m.worst_delivery,
         case when m.refusal > 0 then m.refusal * (10000 - m.rate_bps)::numeric / m.rate_bps else 0 end as undelivered,
         -- a product priced as a door price (an approved "delivery included" offer): the delivery fee comes out of the profit
         exists (select 1 from public.store_offers o where o.store_code = b.store_code and o.listing_id = b.listing_id
                  and o.kind = 'delivery_included' and o.status = 'approved' and (o.ends_at is null or o.ends_at > now())) as door_price
    from public.brain_listings b
    join m on m.store = b.store_code
    join public.public_snapshot_pages p on (p.store_code, p.listing_id) = (b.store_code, b.listing_id)
    left join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
   where b.paused is null),
x as (select l.*, price - cost - greatest(0, price - coalesce(tmin, cost)) * vat_bps / 10000.0 - undelivered
                 - case when door_price then worst_delivery else 0 end as profit from l),
single as (
  select store, listing_id, title, u.problem, round(price, 3) as price, round(profit / per_usd, 2) as profit_usd,
         round(100 * profit / nullif(price, 0), 1) as margin_pct, tmin, tmax
    from x cross join lateral (values
      (case when cost is null or tmin is null then 'no supplier cost or minimum' end),
      (case when price < tmin then 'under Taager minimum' end),
      (case when tmax > 0 and price > tmax then 'above Taager maximum' end),  -- Taager writes 0 for "no maximum"
      (case when profit < floor_local then 'profit under the floor' end),
      (case when profit / nullif(price, 0) < 0.15 then 'margin under 15%' end),
      (case when profit / nullif(price, 0) > 0.50 and band_exception is null and price > coalesce(tmin, 0) then 'margin above 50% at a price above Taager minimum' end)   -- at the minimum itself the price cannot go lower
    ) u(problem) where u.problem is not null),
deal as (
  select x.store, x.listing_id, x.title, d.q, d.p, x.price, x.cost, x.profit, x.floor_local, x.per_usd, x.vat_bps, x.tmin, x.undelivered,
         (select min((tp->>'price')::numeric) from jsonb_array_elements(case when jsonb_typeof(x.tiers) = 'array' then x.tiers else '[]'::jsonb end) tp where (tp->>'quantity')::int = d.q) as tier_price,
         lag(d.p / d.q) over (partition by x.store, x.listing_id order by d.q) as smaller_per_piece
    from x join lateral (select o.quantity as q, o.price_minor / power(10, x.digits)::numeric as p
                           from public.store_offers o  -- the deals the store shows (not the page's stored copy)
                          where o.store_code = x.store and o.listing_id = x.listing_id and o.kind = 'quantity' and o.status = 'approved'
                            and (o.ends_at is null or o.ends_at > now())) d on true),
deals as (
  select store, listing_id, title, u.problem || ' (' || q || ' pieces)' as problem, round(p, 3) as price,
         round((p - q * cost - greatest(0, p - q * coalesce(tmin, cost)) * vat_bps / 10000.0 - undelivered) / per_usd, 2) as profit_usd,
         null::numeric as margin_pct, tier_price as tmin, null::numeric as tmax
    from deal cross join lateral (values
      (case when p / q >= price then 'deal not cheaper per piece than one piece' end),
      (case when smaller_per_piece is not null and p / q >= smaller_per_piece then 'deal not cheaper per piece than the smaller deal' end),
      (case when p - q * cost - greatest(0, p - q * coalesce(tmin, cost)) * vat_bps / 10000.0 - undelivered < floor_local then 'deal profit at full cost under the floor' end),
      (case when p - q * cost - greatest(0, p - q * coalesce(tmin, cost)) * vat_bps / 10000.0 - undelivered < profit then 'deal earns less than one piece' end)
    ) u(problem) where u.problem is not null),
sets as (
  select o.store_code as store, o.id as listing_id, left(o.title, 60) as title, u.problem, round(s.set_price, 3) as price,
         round((s.set_price - s.cost_sum - s.undelivered) / s.per_usd, 2) as profit_usd, null::numeric as margin_pct, s.apart as tmin, null::numeric as tmax
    from public.store_offers o
    join m on m.store = o.store_code
    cross join lateral (
      select o.price_minor / power(10, m.digits)::numeric as set_price, sum(x.price * (i->>'quantity')::int) as apart,
             sum(x.cost * (i->>'quantity')::int) as cost_sum, count(*) filter (where x.listing_id is null) as missing,
             max(x.floor_local) as floor_local, max(x.per_usd) as per_usd, max(x.undelivered) as undelivered
        from jsonb_array_elements(o.items) i left join x on x.store = o.store_code and x.listing_id = (i->>'listing_id')::uuid) s
    cross join lateral (values
      (case when s.missing > 0 then 'set holds a piece that is not shown' end),
      (case when s.missing = 0 and s.set_price >= s.apart then 'set not cheaper than its pieces' end),
      (case when s.missing = 0 and s.set_price - s.cost_sum - s.undelivered < s.floor_local then 'set profit at full cost under the floor' end)
    ) u(problem)
   where o.kind = 'bundle' and o.status = 'approved' and (o.ends_at is null or o.ends_at > now()) and u.problem is not null),
free as (
  select x.store, x.listing_id, x.title, 'free delivery leaves profit under the floor (' || f.src || ')' as problem, round(f.p, 3) as price,
         round((f.p - x.cost - greatest(0, f.p - coalesce(x.tmin, x.cost)) * x.vat_bps / 10000.0 - x.undelivered - x.worst_delivery) / x.per_usd, 2) as profit_usd,
         null::numeric as margin_pct, x.tmin, null::numeric as tmax
    from x join lateral (
      select 'standing offer ' || o.kind as src, coalesce(nullif(o.price_minor, 0) / power(10, x.digits)::numeric, x.price) as p
        from public.store_offers o where o.store_code = x.store and o.listing_id = x.listing_id and o.kind in ('free_delivery', 'delivery_included')
         and o.status = 'approved' and (o.ends_at is null or o.ends_at > now())
      union all
      select 'offer of ' || d.offer_day, d.price_minor / power(10, x.digits)::numeric
        from public.store_daily_offers d where d.store_code = x.store and d.listing_id = x.listing_id and d.kind = 'free_delivery'
         and d.status = 'approved' and d.offer_day >= current_date) f on true
   where f.p - x.cost - greatest(0, f.p - coalesce(x.tmin, x.cost)) * x.vat_bps / 10000.0 - x.undelivered - x.worst_delivery < x.floor_local),
was as (
  select x.store, x.listing_id, x.title, 'crossed-out price is not the price really charged (' || d.kind || ' of ' || d.offer_day || ')' as problem,
         round(x.price, 3) as price, null::numeric as profit_usd, null::numeric as margin_pct,
         (d.meta->>'regular_minor')::numeric / power(10, x.digits)::numeric as tmin, null::numeric as tmax
    from x join public.store_daily_offers d on d.store_code = x.store and d.listing_id = x.listing_id
   where d.status = 'approved' and d.offer_day >= current_date and d.quantity = 1 and d.meta ? 'regular_minor'
     and d.kind in ('markdown', 'taager_sale')  -- a free-delivery day compares door totals (price + delivery), checked above
     and (d.meta->>'regular_minor')::numeric / power(10, x.digits)::numeric <> x.price)
select * from single union all select * from deals union all select * from sets union all select * from free union all select * from was
order by 1, 4, 3;
