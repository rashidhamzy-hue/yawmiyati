-- Session 18 (21 Dec 2026): /admin said "Could not load daily offers" for Saudi. store_daily_offer_state('sa') took 8.3 s
-- (signed-in reads stop at 8 s) since Saudi grew to ~800 products: its d0 step was inlined, so each later use of
-- unit_now re-ran the subqueries over the standing offers. Computing d0 once (materialized) gives the same rows in
-- about 2.4 s. Nothing else changes.
create or replace function public.store_daily_offer_state(p_store text, p_from date, p_to date)
returns table(id uuid, offer_day date, kind text, status text, listing_id uuid, quantity integer, price_minor bigint, "position" integer,
              slug text, title text, category text, image text, regular_minor bigint, profit_minor bigint, profit_full_minor bigint,
              profit_taager_minor bigint, required_minor bigint, was_price_minor bigint, starts_at timestamptz, ends_at timestamptz,
              problem text, meta jsonb, decided_via text)
language sql stable security definer set search_path = '' as $$
  with f as (select * from public.store_commerce_facts where store_code = p_store),
  c as (select * from public.store_listing_costs(p_store)),
  st as (select * from public.store_offer_state(p_store) o where o.status = 'approved' and o.problem is null),
  d0 as materialized (
    select o.*, c.listing_id as found, c.visible, c.slug, c.title, c.category, c.image, c.cost_minor as unit_cost, c.floor_minor as unit_floor,
           c.price_minor as unit_price, c.sale as supplier_sale, c.tiers, c.price_since,
           public.store_day_start(p_store, o.offer_day) as day_start, public.store_day_start(p_store, o.offer_day + 1) as day_end,
           -- What one piece costs on our store without this offer: its price, or an approved sale that is running.
           least(c.price_minor, coalesce((select s.price_minor from st s where s.kind = 'sale' and s.listing_id = o.listing_id), c.price_minor)) as unit_now,
           (select s.price_minor from st s where s.kind = 'quantity' and s.listing_id = o.listing_id and s.quantity = o.quantity) as standing_quantity,
           (select s.starts_at from st s where s.kind = 'sale' and s.listing_id = o.listing_id) as standing_sale_since,
           f.vat_added_profit_bps as vat, f.taager_discounts_proven as proven, f.undelivered_cost_minor as undelivered,
           f.margin_floor_minor as floor_profit, f.margin_min_bps as min_bps
    from public.store_daily_offers o cross join f left join c on c.listing_id = o.listing_id
    where o.store_code = p_store and o.offer_day between p_from and p_to
  ),
  d1 as (
    select d0.*,
           least(d0.quantity * d0.unit_now, coalesce(d0.standing_quantity, d0.quantity * d0.unit_now)) as regular,
           -- Several pieces for one price: VAT is taken on all of the profit (how the supplier computes it for several pieces is unproven).
           public.store_profit(d0.price_minor, d0.quantity * d0.unit_cost, case when d0.quantity = 1 then d0.unit_floor end, d0.vat) - d0.undelivered as p_full,
           coalesce(case
             when d0.quantity > 1 then (select public.store_profit(d0.price_minor, (x->>'cost_minor')::bigint, (x->>'price_minor')::bigint, d0.vat)
                                          from jsonb_array_elements(d0.tiers) x
                                         where (x->>'quantity')::integer = d0.quantity and (x->>'cost_minor')::bigint < d0.quantity * d0.unit_cost limit 1)
             when d0.supplier_sale is not null and public.taager_utc(d0.supplier_sale->>'expires_at') >= d0.day_end
               then public.store_profit(d0.price_minor, coalesce((d0.supplier_sale->>'cost_minor')::bigint, d0.unit_cost),
                                        coalesce((d0.supplier_sale->>'price_minor')::bigint, d0.unit_floor), d0.vat)
           end - d0.undelivered,
           public.store_profit(d0.price_minor, d0.quantity * d0.unit_cost, case when d0.quantity = 1 then d0.unit_floor end, d0.vat) - d0.undelivered) as p_taager
    from d0
  ),
  d as (select d1.*, case when d1.proven then d1.p_taager else d1.p_full end as profit,
               greatest(d1.floor_profit, ceil(d1.price_minor::numeric * d1.min_bps / 10000)::bigint) as required
        from d1)
  select d.id, d.offer_day, d.kind, d.status, d.listing_id, d.quantity, d.price_minor, d.position, d.slug, d.title, d.category, d.image,
         d.regular, d.profit, d.p_full, d.p_taager, d.required,
         -- A crossed-out price is honest only if the product was on the visible store at that price for a day before the offer's day.
         case when d.price_since <= d.day_start - interval '1 day'
               and (d.unit_now = d.unit_price or d.standing_sale_since <= d.day_start - interval '1 day')
               and (d.standing_quantity is null or d.standing_quantity >= d.quantity * d.unit_now)
               and exists (select 1 from public.catalog_release_log l where l.store_code = p_store and l.enabled and l.changed_at <= d.day_start - interval '1 day')
              then d.regular end,
         d.day_start, d.day_end,
         case when d.found is null or not d.visible then 'product_not_shown'
              when d.unit_cost is null then 'no_supplier_cost'
              when exists (select 1 from st s where s.kind = 'delivery_included' and s.listing_id = d.listing_id) then 'delivery_is_included_in_its_price'
              when d.price_minor >= d.regular then 'not_cheaper_than_usual'
              when d.price_minor * 100 > d.regular * 97 then 'saving_too_small'
              when d.kind = 'taager_sale' and d.supplier_sale is null then 'supplier_sale_over'
              when d.kind = 'taager_sale' and (public.taager_utc(d.supplier_sale->>'expires_at') is null
                                               or public.taager_utc(d.supplier_sale->>'expires_at') < d.day_end + interval '3 days') then 'supplier_sale_ends_sooner'
              -- Never under the supplier's minimum price until the first test order (G1) proves it accepts such an order (owner rule,
              -- 29 Nov 2026). One piece: its minimum, or its sale minimum while its sale covers the whole day. Several pieces:
              -- the supplier's own minimum for that quantity when it states one, otherwise the minimum of one piece times the quantity.
              when d.quantity = 1 and d.price_minor < case when d.kind = 'taager_sale' and public.taager_utc(d.supplier_sale->>'expires_at') >= d.day_end
                                                              then coalesce((d.supplier_sale->>'price_minor')::bigint, d.unit_floor) else d.unit_floor end then 'under_supplier_minimum'
              when d.quantity > 1 and d.price_minor < coalesce((select (x->>'price_minor')::bigint from jsonb_array_elements(d.tiers) x where (x->>'quantity')::integer = d.quantity limit 1),
                                                               d.quantity * d.unit_floor) then 'under_supplier_minimum'
              when d.profit <= 0 then 'loss'
              when d.profit < d.floor_profit then 'earns_under_the_floor'
              when d.profit < d.required then 'margin_under_the_band'
              when exists (select 1 from public.store_daily_offers p where p.store_code = p_store and p.listing_id = d.listing_id and p.status = 'approved'
                                  and p.offer_day < d.offer_day and p.offer_day >= d.offer_day - 7) then 'offered_in_the_last_7_days'
              -- One of our sets holds this product: the set must stay cheaper than its pieces on the offer's day.
              when d.quantity = 1 and exists (
                     select 1 from st s, jsonb_array_elements(s.items) i
                      where s.kind = 'bundle' and (i.value->>'listing_id')::uuid = d.listing_id
                        and s.price_minor >= s.separate_minor - greatest((i.value->>'quantity')::integer, 1) * (d.unit_price - d.price_minor)) then 'would_make_a_set_dearer_than_its_pieces'
         end,
         d.meta, d.decided_via
  from d
$$;
revoke all on function public.store_daily_offer_state(text, date, date) from public, anon, authenticated;
