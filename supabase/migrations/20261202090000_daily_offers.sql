-- Daily offers (owner request, 29 Nov 2026): a section on every store's home page that changes every day and is
-- named after the day in that market ("عروض الثلاثاء"), plus the page /<market>/offers/today.
-- Nothing here shows anything by itself: an offer is public only after the owner approved it (or autopilot, once the
-- owner switched autopilot on), only on its own day in the market's own time zone, and only while it is still safe.
--
-- Three kinds, all checked on EVERY read with the supplier's current cost:
--   taager_sale : one piece at a lower price while the supplier's own sale is running (part of its saving passed on);
--                 the supplier's sale must still run 3 days after the offer's day.
--   quantity    : N pieces for one price ("قطعتان بـ…").
--   markdown    : one piece at a one-day lower price, paid out of our own margin.
-- Never a loss, and never thin: the offer must still earn the market's margin floor (about US$2 per delivered order,
-- after Saudi VAT and the cost of undelivered orders) AND at least the band's minimum margin (15% of its price), at
-- the FULL supplier cost unless the market's "Taager discounts proven" switch is on.
-- Honest by construction:
--   * a one-day price never crosses under the supplier's minimum price (unproven until G1);
--   * the offer price is lower than what the product costs on our store otherwise (its price, or a running approved
--     sale or quantity offer), by at least 3%;
--   * a crossed-out "was" price is returned only if the product was on the visible store at that price for a full
--     day before the offer's day; otherwise the storefront says "سعر اليوم";
--   * the offer really ends at midnight in the market's time zone (ends_at is that instant), so a countdown is honest;
--   * a product does not come back within 7 days;
--   * fewer than 4 good offers: the public function returns what is real, or nothing. It never pads.
-- Every price a shopper pays goes through the same server-side rows as the cart (order_catalog), so a page left open
-- overnight cannot sell at yesterday's offer price.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Each market's own clock
alter table public.store_commerce_facts add column time_zone text not null default 'UTC';
update public.store_commerce_facts set time_zone = case store_code when 'sa' then 'Asia/Riyadh' when 'ae' then 'Asia/Dubai' when 'om' then 'Asia/Muscat'
                                                                   when 'eg' then 'Africa/Cairo' when 'iq' then 'Asia/Baghdad' else 'UTC' end;
alter table public.store_commerce_facts add constraint store_commerce_facts_time_zone_check check (time_zone in ('UTC', 'Asia/Riyadh', 'Asia/Dubai', 'Asia/Muscat', 'Africa/Cairo', 'Asia/Baghdad'));

-- The market's calendar day at an instant, and the instant a market day starts (Egypt's clock changes are handled by the zone).
create function public.store_day(p_store text, p_at timestamptz default now()) returns date
language sql stable security definer set search_path = '' as $$
  select (p_at at time zone f.time_zone)::date from public.store_commerce_facts f where f.store_code = p_store
$$;
create function public.store_day_start(p_store text, p_day date) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select p_day::timestamp at time zone f.time_zone from public.store_commerce_facts f where f.store_code = p_store
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. The offers of each day
create table public.store_daily_offers (
  id uuid primary key default gen_random_uuid(),
  store_code text not null references public.stores(code),
  offer_day date not null,
  kind text not null check (kind in ('taager_sale', 'quantity', 'markdown')),
  listing_id uuid not null,
  quantity integer not null default 1 check (quantity between 1 and 5),
  -- taager_sale / markdown: the price of one piece that day. quantity: the price of all N pieces together.
  price_minor bigint not null check (price_minor > 0),
  position integer not null default 0,
  status text not null default 'proposed' check (status in ('proposed', 'approved', 'rejected')),
  -- Why the brain chose it (freshness, section, saving), for the owner's eyes only.
  meta jsonb not null default '{}'::jsonb check (jsonb_typeof(meta) = 'object'),
  proposed_at timestamptz not null default now(),
  decided_by uuid,
  decided_at timestamptz,
  decided_via text check (decided_via in ('owner', 'autopilot')),
  check ((kind = 'quantity' and quantity >= 2) or (kind <> 'quantity' and quantity = 1)),
  unique (store_code, offer_day, listing_id),
  foreign key (store_code, listing_id) references public.country_listings(store_code, id)
);
create index store_daily_offers_listing_idx on public.store_daily_offers (store_code, listing_id, offer_day);
alter table public.store_daily_offers enable row level security;
revoke all on public.store_daily_offers from public, anon, authenticated;

-- Views, clicks, add to cart (from the storefront's analytics) and orders (from our own order table), per day and market.
create table public.daily_offer_stats (
  store_code text not null references public.stores(code),
  offer_day date not null,
  offers integer not null default 0 check (offers >= 0),
  views integer not null default 0 check (views >= 0),
  clicks integer not null default 0 check (clicks >= 0),
  add_to_cart integer not null default 0 check (add_to_cart >= 0),
  orders integer not null default 0 check (orders >= 0),
  revenue_minor bigint not null default 0 check (revenue_minor >= 0),
  updated_at timestamptz not null default now(),
  primary key (store_code, offer_day)
);
alter table public.daily_offer_stats enable row level security;
revoke all on public.daily_offer_stats from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Current state of every daily offer in a range of days (private). problem = null means safe to show on its day.
create function public.store_daily_offer_state(p_store text, p_from date, p_to date)
returns table(id uuid, offer_day date, kind text, status text, listing_id uuid, quantity integer, price_minor bigint, "position" integer,
              slug text, title text, category text, image text, regular_minor bigint, profit_minor bigint, profit_full_minor bigint,
              profit_taager_minor bigint, required_minor bigint, was_price_minor bigint, starts_at timestamptz, ends_at timestamptz,
              problem text, meta jsonb, decided_via text)
language sql stable security definer set search_path = '' as $$
  with f as (select * from public.store_commerce_facts where store_code = p_store),
  c as (select * from public.store_listing_costs(p_store)),
  st as (select * from public.store_offer_state(p_store) o where o.status = 'approved' and o.problem is null),
  d0 as (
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
              -- A one-day price never crosses under the supplier's minimum price (its sale minimum only while its sale covers the whole
              -- day): whether the supplier accepts an order under its minimum is unproven until the first test order (G1). A product
              -- whose usual price already sits under that minimum is not held back by this.
              when d.quantity = 1 and d.unit_price >= d.unit_floor and d.price_minor < case when d.kind = 'taager_sale' and public.taager_utc(d.supplier_sale->>'expires_at') >= d.day_end
                                                              then coalesce((d.supplier_sale->>'price_minor')::bigint, d.unit_floor) else d.unit_floor end then 'under_supplier_minimum'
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
revoke all on function public.store_day(text, timestamptz), public.store_day_start(text, date), public.store_daily_offer_state(text, date, date) from public, anon, authenticated;

-- Today's live offers of a market (private helper used by every public read below).
create function public.store_daily_live(p_store text)
returns table(id uuid, kind text, listing_id uuid, quantity integer, price_minor bigint, "position" integer, slug text, title text, category text, image text,
              regular_minor bigint, profit_minor bigint, was_price_minor bigint, starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.id, o.kind, o.listing_id, o.quantity, o.price_minor, o.position, o.slug, o.title, o.category, o.image, o.regular_minor, o.profit_minor, o.was_price_minor, o.starts_at, o.ends_at
  from public.store_daily_offer_state(p_store, public.store_day(p_store), public.store_day(p_store)) o
  where o.status = 'approved' and o.problem is null and o.starts_at <= now() and o.ends_at > now()
  order by o.position, o.slug limit 12
$$;
revoke all on function public.store_daily_live(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. One price everywhere: tiles, product page, cart and the server's order pricing all read these two functions.
-- A one-piece daily offer becomes the listing's price of the day (with its real end and its honest "was" price).
alter function public.store_listing_perks(text) rename to store_listing_perks_standing;
create function public.store_listing_perks(p_store text)
returns table(listing_id uuid, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint,
              free_delivery boolean, delivery_included boolean, is_new boolean, trending boolean)
language sql stable security definer set search_path = '' as $$
  with k as (select * from public.store_listing_perks_standing(p_store)),
  d as (select * from public.store_daily_live(p_store) x where x.quantity = 1),
  rule as (select coalesce(nullif(o.meta->>'min_margin_bps', '')::integer, 10000) as min_bps
             from public.store_offer_state(p_store) o where o.kind = 'free_delivery' and o.status = 'approved' and o.problem is null limit 1)
  select k.listing_id,
         case when d.id is not null and d.price_minor < coalesce(k.sale_price_minor, d.price_minor + 1) then d.price_minor else k.sale_price_minor end,
         case when d.id is not null and d.price_minor < coalesce(k.sale_price_minor, d.price_minor + 1) then d.ends_at else k.sale_ends_at end,
         case when d.id is not null and d.price_minor < coalesce(k.sale_price_minor, d.price_minor + 1) then d.was_price_minor else k.was_price_minor end,
         -- At the day's price the product counts toward free delivery only if it still clears the rule's margin at that price.
         case when d.id is not null and d.price_minor < coalesce(k.sale_price_minor, d.price_minor + 1)
              then coalesce((select d.profit_minor * 10000 >= r.min_bps::bigint * d.price_minor from rule r), false) else k.free_delivery end,
         k.delivery_included, k.is_new, k.trending
  from k left join d on d.listing_id = k.listing_id
$$;
revoke all on function public.store_listing_perks(text), public.store_listing_perks_standing(text) from public, anon, authenticated;

-- Approved "N for X" prices a shopper can use right now: the standing ones and today's, the lower price when both exist.
create function public.store_quantity_offers(p_store text)
returns table(listing_id uuid, quantity integer, price_minor bigint, free_delivery boolean)
language sql stable security definer set search_path = '' as $$
  select distinct on (x.listing_id, x.quantity) x.listing_id, x.quantity, x.price_minor, x.free_delivery
  from (
    select o.listing_id, o.quantity, o.price_minor, o.free_delivery_eligible as free_delivery
      from public.store_offer_state(p_store) o where o.kind = 'quantity' and o.status = 'approved' and o.problem is null
    union all
    select d.listing_id, d.quantity, d.price_minor, false from public.store_daily_live(p_store) d where d.quantity > 1
  ) x order by x.listing_id, x.quantity, x.price_minor
$$;
revoke all on function public.store_quantity_offers(text) from public, anon, authenticated;

create or replace function public.public_product_page(p_store text,p_slug text) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('listing_id',c.listing_id,'market',p_store,'release','public_approved',
   'category',b.category,'page',b.page,'images',b.media,
   'videos',coalesce(b.extras->'videos','[]'::jsonb),
   'bundle',coalesce(b.extras->'bundle','[]'::jsonb),
   'quantity_offers',coalesce((select jsonb_agg(jsonb_build_object('quantity',o.quantity,'price_minor',o.price_minor,'free_delivery',o.free_delivery) order by o.quantity)
      from public.store_quantity_offers(p_store) o where o.listing_id=c.listing_id),'[]'::jsonb),
   'sale',case when k.sale_price_minor is not null then jsonb_build_object('price_minor',k.sale_price_minor,'ends_at',k.sale_ends_at,'was_price_minor',k.was_price_minor) end,
   'free_delivery',coalesce(k.free_delivery,false),'delivery_included',coalesce(k.delivery_included,false),
   'stock_signal',case when t.detail->'variant'->>'availability'='available_with_low_qty' then 'low' end,
   -- Today's offer on this product, if any (the price itself is already in 'sale' or 'quantity_offers').
   'daily',(select jsonb_build_object('kind',case when d.kind='quantity' then 'quantity' else 'price' end,'quantity',d.quantity,'ends_at',d.ends_at) from public.store_daily_live(p_store) d where d.listing_id=c.listing_id))
 from public.current_catalog_release(p_store) c
 join public.brain_listings b on (b.store_code,b.listing_id)=(p_store,c.listing_id)
 left join public.taager_catalog t on (t.market,t.sku)=(b.store_code,b.sku)
 left join public.store_listing_perks(p_store) k on k.listing_id=c.listing_id
 where c.slug=p_slug limit 1
$$;

create or replace function public.order_catalog(p_store text, p_listing_ids uuid[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'listing_id', c.listing_id, 'slug', c.slug, 'sku', b.sku, 'list_price_minor', c.price_minor::bigint,
    'sale_price_minor', case when k.sale_price_minor is not null and k.sale_price_minor < c.price_minor::bigint and k.sale_ends_at > now() then k.sale_price_minor end,
    'free_delivery', coalesce(k.free_delivery, false), 'delivery_included', coalesce(k.delivery_included, false),
    'quantity_offers', coalesce((select jsonb_agg(jsonb_build_object('quantity', o.quantity, 'price_minor', o.price_minor, 'free_delivery', o.free_delivery) order by o.quantity)
        from public.store_quantity_offers(p_store) o where o.listing_id = c.listing_id), '[]'::jsonb))), '[]'::jsonb)
  from public.current_catalog_release(p_store) c
  join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, c.listing_id)
  left join public.store_listing_perks(p_store) k on k.listing_id = c.listing_id
  where c.listing_id = any(p_listing_ids)
$$;
revoke all on function public.order_catalog(text, uuid[]) from public, anon, authenticated;
grant execute on function public.order_catalog(text, uuid[]) to service_role;
revoke all on function public.public_product_page(text, text) from public;
grant execute on function public.public_product_page(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. PUBLIC: today's offers of a store. No cost, no profit, no supplier identity (the kind is only 'price' or 'quantity'). Null when the store is not shown
-- or when nothing real is on offer today (the section then hides itself).
create function public.public_daily_offers(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with live as (select * from public.store_daily_live(p_store))
  select jsonb_build_object('market', p_store, 'release', 'owner_approved', 'day', public.store_day(p_store),
           'weekday', extract(dow from public.store_day(p_store))::integer,
           'starts_at', (select min(l.starts_at) from live l), 'ends_at', (select min(l.ends_at) from live l),
           'offers', (select jsonb_agg(jsonb_build_object('id', l.id, 'kind', case when l.kind = 'quantity' then 'quantity' else 'price' end, 'listing_id', l.listing_id, 'slug', l.slug, 'title', l.title, 'image', l.image,
                               'category', l.category, 'quantity', l.quantity, 'price_minor', l.price_minor, 'regular_minor', l.regular_minor,
                               'was_price_minor', l.was_price_minor) order by l.position, l.slug) from live l))
   where exists (select 1 from public.stores s where s.code = p_store and s.catalog_release_enabled) and exists (select 1 from live)
$$;
revoke all on function public.public_daily_offers(text) from public;
grant execute on function public.public_daily_offers(text) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. The brain's side (service role): what it chooses from, and saving tomorrow's proposals.
create function public.brain_daily_offer_inputs(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with f as (select * from public.store_commerce_facts where store_code = p_store),
  st as (select * from public.store_offer_state(p_store) o where o.status = 'approved' and o.problem is null),
  v as (select * from public.taager_stock_velocity(p_store))
  select jsonb_build_object(
    'today', public.store_day(p_store),
    -- The day the brain proposes for (tomorrow in the market) and the day it measures (yesterday), as exact instants.
    'target', jsonb_build_object('day', public.store_day(p_store) + 1, 'starts_at', public.store_day_start(p_store, public.store_day(p_store) + 1),
                                 'ends_at', public.store_day_start(p_store, public.store_day(p_store) + 2)),
    'yesterday', jsonb_build_object('day', public.store_day(p_store) - 1, 'starts_at', public.store_day_start(p_store, public.store_day(p_store) - 1),
                                    'ends_at', public.store_day_start(p_store, public.store_day(p_store)),
                                    'slugs', coalesce((select jsonb_agg(l.slug) from public.store_daily_offers o join public.country_listings l on l.id = o.listing_id
                                                        where o.store_code = p_store and o.offer_day = public.store_day(p_store) - 1 and o.status = 'approved'), '[]'::jsonb)),
    'facts', (select jsonb_build_object('vat_added_profit_bps', f.vat_added_profit_bps, 'taager_discounts_proven', f.taager_discounts_proven,
                'margin_floor_minor', f.margin_floor_minor, 'margin_min_bps', f.margin_min_bps, 'undelivered_cost_minor', f.undelivered_cost_minor, 'time_zone', f.time_zone) from f),
    'listings', coalesce((select jsonb_agg(jsonb_build_object('listing_id', c.listing_id, 'slug', c.slug, 'title', c.title, 'category', c.category,
        'price_minor', c.price_minor, 'cost_minor', c.cost_minor, 'floor_minor', c.floor_minor, 'is_bundle', c.is_bundle, 'score', c.score, 'tiers', c.tiers,
        'supplier_sale', c.sale, 'created_at', c.created_at, 'stock_per_day', coalesce(v.per_day, 0),
        'family_key', (select a.family_key from public.brain_listings b join public.brain_product_analysis a
                         on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id)
                        where (b.store_code, b.listing_id) = (p_store, c.listing_id)),
        'standing_sale_minor', (select s.price_minor from st s where s.kind = 'sale' and s.listing_id = c.listing_id),
        'standing_quantity', coalesce((select jsonb_agg(jsonb_build_object('quantity', s.quantity, 'price_minor', s.price_minor)) from st s where s.kind = 'quantity' and s.listing_id = c.listing_id), '[]'::jsonb),
        'delivery_included', exists (select 1 from st s where s.kind = 'delivery_included' and s.listing_id = c.listing_id),
        'in_sets', coalesce((select jsonb_agg(jsonb_build_object('price_minor', s.price_minor, 'separate_minor', s.separate_minor,
                                'quantity', (select greatest((i.value->>'quantity')::integer, 1) from jsonb_array_elements(s.items) i where (i.value->>'listing_id')::uuid = c.listing_id limit 1)))
                               from st s where s.kind = 'bundle' and exists (select 1 from jsonb_array_elements(s.items) i where (i.value->>'listing_id')::uuid = c.listing_id)), '[]'::jsonb),
        'last_offered', (select max(p.offer_day) from public.store_daily_offers p where p.store_code = p_store and p.listing_id = c.listing_id and p.status = 'approved')) order by c.slug)
      from public.store_listing_costs(p_store) c left join v on v.sku = c.sku where c.visible and c.cost_minor is not null), '[]'::jsonb))
$$;

-- Replaces the day's undecided proposals with the brain's new ones. Approved or rejected rows are never touched,
-- and a day that already started is never changed.
create function public.brain_daily_offers_save(p_store text, p_day date, p_proposals jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare p jsonb; v_saved integer := 0; v_n integer := 0;
begin
  if jsonb_typeof(p_proposals) <> 'array' or jsonb_array_length(p_proposals) > 24 then raise exception 'invalid_proposals' using errcode = '22023'; end if;
  if p_day is null or p_day <= public.store_day(p_store) or p_day > public.store_day(p_store) + 7 then raise exception 'day_must_be_in_the_next_7_days' using errcode = '22023'; end if;
  delete from public.store_daily_offers where store_code = p_store and offer_day = p_day and status = 'proposed';
  for p in select * from jsonb_array_elements(p_proposals) loop
    v_n := v_n + 1;
    insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, quantity, price_minor, position, meta)
    values (p_store, p_day, p->>'kind', (p->>'listing_id')::uuid, coalesce((p->>'quantity')::integer, 1), (p->>'price_minor')::numeric::bigint, v_n,
            case when jsonb_typeof(p->'meta') = 'object' then p->'meta' else '{}'::jsonb end)
    on conflict (store_code, offer_day, listing_id) do nothing;
    if found then v_saved := v_saved + 1; end if;
  end loop;
  return jsonb_build_object('day', p_day, 'saved', v_saved);
end $$;

-- Autopilot (only when the owner switched it on): approves the day's proposals that are safe, with the same checks.
create function public.brain_daily_offers_autopilot(p_store text, p_day date) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare o record; v_ok integer := 0; v_left integer := 0;
begin
  if not coalesce((select autopilot_enabled from public.brain_settings where store_code = p_store), false) then return jsonb_build_object('enabled', false); end if;
  for o in select s.* from public.store_daily_offer_state(p_store, p_day, p_day) s where s.status = 'proposed' order by s.position loop
    if o.problem is null and o.profit_full_minor >= o.required_minor and v_ok < 12 then
      update public.store_daily_offers set status = 'approved', decided_at = now(), decided_via = 'autopilot' where id = o.id and status = 'proposed';
      insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, 'offer', o.id::text, coalesce(o.title, ''),
        jsonb_build_object('offer_kind', 'daily_' || o.kind, 'day', p_day, 'price_minor', o.price_minor, 'profit_full_minor', o.profit_full_minor));
      v_ok := v_ok + 1;
    else
      v_left := v_left + 1;
      insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, 'left_for_owner', o.id::text, coalesce(o.title, ''),
        jsonb_build_object('what', 'daily_offer', 'day', p_day, 'why', coalesce(o.problem, 'earns under the floor at full cost')));
    end if;
  end loop;
  return jsonb_build_object('enabled', true, 'approved', v_ok, 'left_for_owner', v_left);
end $$;

-- Orders that held one of the day's offers, and yesterday's analytics counts, written by the daily loop.
create function public.daily_offer_stats_write(p_store text, p_day date, p_views integer, p_clicks integer, p_add_to_cart integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_orders integer; v_revenue bigint; v_offers integer;
begin
  select count(*) into v_offers from public.store_daily_offers where store_code = p_store and offer_day = p_day and status = 'approved';
  select count(*), coalesce(sum(o.total_minor), 0) into v_orders, v_revenue
    from public.store_orders o
   where o.store_code = p_store and o.status <> 'refused'
     and o.created_at >= public.store_day_start(p_store, p_day) and o.created_at < public.store_day_start(p_store, p_day + 1)
     and exists (select 1 from jsonb_array_elements(o.items) i
                   join public.country_listings l on l.store_code = p_store and l.slug = i.value->>'slug'
                   join public.store_daily_offers d on (d.store_code, d.listing_id, d.offer_day, d.status) = (p_store, l.id, p_day, 'approved'));
  insert into public.daily_offer_stats(store_code, offer_day, offers, views, clicks, add_to_cart, orders, revenue_minor)
  values (p_store, p_day, v_offers, greatest(coalesce(p_views, 0), 0), greatest(coalesce(p_clicks, 0), 0), greatest(coalesce(p_add_to_cart, 0), 0), v_orders, v_revenue)
  on conflict (store_code, offer_day) do update set offers = excluded.offers, views = excluded.views, clicks = excluded.clicks, add_to_cart = excluded.add_to_cart,
    orders = excluded.orders, revenue_minor = excluded.revenue_minor, updated_at = now();
  return jsonb_build_object('day', p_day, 'offers', v_offers, 'orders', v_orders, 'revenue_minor', v_revenue);
end $$;

-- What the morning brief shows: the last days' results and the offers waiting for tomorrow.
create function public.brain_daily_offers_brief(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('today', public.store_day(p_store),
    'stats', coalesce((select jsonb_agg(jsonb_build_object('day', s.offer_day, 'offers', s.offers, 'views', s.views, 'clicks', s.clicks, 'add_to_cart', s.add_to_cart, 'orders', s.orders,
                         'revenue_usd', round(s.revenue_minor / power(10::numeric, st.minor_digits) / f.per_usd, 2)) order by s.offer_day desc)
                 from public.daily_offer_stats s join public.stores st on st.code = s.store_code join public.store_commerce_facts f on f.store_code = s.store_code
                where s.store_code = p_store and s.offer_day >= public.store_day(p_store) - 7), '[]'::jsonb),
    'waiting', (select count(*) from public.store_daily_offers o where o.store_code = p_store and o.status = 'proposed' and o.offer_day > public.store_day(p_store)),
    'approved_tomorrow', (select count(*) from public.store_daily_offers o where o.store_code = p_store and o.status = 'approved' and o.offer_day = public.store_day(p_store) + 1),
    'live_today', (select count(*) from public.store_daily_live(p_store)))
$$;
revoke all on function public.brain_daily_offer_inputs(text), public.brain_daily_offers_save(text, date, jsonb), public.brain_daily_offers_autopilot(text, date),
  public.daily_offer_stats_write(text, date, integer, integer, integer), public.brain_daily_offers_brief(text) from public, anon, authenticated;
grant execute on function public.brain_daily_offer_inputs(text), public.brain_daily_offers_save(text, date, jsonb), public.brain_daily_offers_autopilot(text, date),
  public.daily_offer_stats_write(text, date, integer, integer, integer), public.brain_daily_offers_brief(text) to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 7. OWNER: see each day's offers with profit in US dollars, approve all the safe ones, or decide one by one.
create function public.brain_daily_offers_list(p_store text, p_from date default null, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_today date := public.store_day(p_store);
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object('today', v_today, 'time_zone', (select time_zone from public.store_commerce_facts where store_code = p_store),
    'release', (select s.catalog_release_enabled from public.stores s where s.code = p_store),
    'offers', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'day', o.offer_day, 'kind', o.kind, 'status', o.status, 'listing_id', o.listing_id, 'slug', o.slug, 'title', o.title,
        'category', o.category, 'quantity', o.quantity, 'price_minor', o.price_minor, 'regular_minor', o.regular_minor, 'was_price_minor', o.was_price_minor,
        'price_usd', round(o.price_minor / power(10::numeric, s.minor_digits) / f.per_usd, 2), 'regular_usd', round(o.regular_minor / power(10::numeric, s.minor_digits) / f.per_usd, 2),
        'profit_usd', round(o.profit_minor / power(10::numeric, s.minor_digits) / f.per_usd, 2), 'profit_full_usd', round(o.profit_full_minor / power(10::numeric, s.minor_digits) / f.per_usd, 2),
        'profit_taager_usd', round(o.profit_taager_minor / power(10::numeric, s.minor_digits) / f.per_usd, 2), 'required_usd', round(o.required_minor / power(10::numeric, s.minor_digits) / f.per_usd, 2),
        'margin_pct', case when o.price_minor > 0 then round(o.profit_minor * 100.0 / o.price_minor, 1) end,
        'starts_at', o.starts_at, 'ends_at', o.ends_at, 'problem', o.problem, 'meta', o.meta, 'decided_via', o.decided_via,
        'live', o.status = 'approved' and o.problem is null and o.starts_at <= now() and o.ends_at > now() and s.catalog_release_enabled) order by o.offer_day desc, o.position)
      from public.store_daily_offer_state(p_store, coalesce(p_from, v_today - 1), coalesce(p_to, v_today + 7)) o
      join public.stores s on s.code = p_store join public.store_commerce_facts f on f.store_code = p_store), '[]'::jsonb),
    'stats', coalesce((select jsonb_agg(jsonb_build_object('day', x.offer_day, 'offers', x.offers, 'views', x.views, 'clicks', x.clicks, 'add_to_cart', x.add_to_cart, 'orders', x.orders,
                         'revenue_usd', round(x.revenue_minor / power(10::numeric, s.minor_digits) / f.per_usd, 2)) order by x.offer_day desc)
                 from public.daily_offer_stats x join public.stores s on s.code = x.store_code join public.store_commerce_facts f on f.store_code = x.store_code
                where x.store_code = p_store and x.offer_day >= v_today - 14), '[]'::jsonb));
end $$;

-- p_ids null = every proposal of that day ("Approve all"). An unsafe offer is never approved: it is left as it is
-- and counted. At most 12 approved offers a day.
create function public.brain_daily_offers_decide(p_store text, p_day date, p_decision text, p_ids uuid[] default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare o record; v_done integer := 0; v_unsafe integer := 0; v_have integer;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_decision not in ('approved', 'rejected', 'proposed') then raise exception 'invalid_decision' using errcode = '22023'; end if;
  if p_day is null or p_day < public.store_day(p_store) then raise exception 'day_is_over' using errcode = '22023'; end if;
  select count(*) into v_have from public.store_daily_offers where store_code = p_store and offer_day = p_day and status = 'approved';
  for o in select s.* from public.store_daily_offer_state(p_store, p_day, p_day) s
            where (p_ids is null and s.status = 'proposed') or s.id = any(p_ids) order by s.position loop
    if p_decision = 'approved' and (o.problem is not null or (o.status <> 'approved' and v_have >= 12)) then v_unsafe := v_unsafe + 1; continue; end if;
    if p_decision = 'approved' and o.status <> 'approved' then v_have := v_have + 1; end if;
    update public.store_daily_offers set status = p_decision, decided_by = case when p_decision = 'proposed' then null else auth.uid() end,
           decided_at = case when p_decision = 'proposed' then null else now() end, decided_via = case when p_decision = 'proposed' then null else 'owner' end
     where store_code = p_store and id = o.id;
    v_done := v_done + 1;
  end loop;
  return jsonb_build_object('day', p_day, 'decision', p_decision, 'changed', v_done, 'not_safe', v_unsafe);
end $$;
revoke all on function public.brain_daily_offers_list(text, date, date), public.brain_daily_offers_decide(text, date, text, uuid[]) from public, anon;
grant execute on function public.brain_daily_offers_list(text, date, date), public.brain_daily_offers_decide(text, date, text, uuid[]) to authenticated;
