-- Stock control (30 Dec 2026, docs/handoff/STOCK-CONTROL.md). OFF in every store until the owner switches it on (stock_rules.enabled).
-- One source of truth: pieces left for us = Taager's last count - our orders that are not in that count yet - a safety stock.
--   stock_counts  one line per product Taager keeps (never a bundle): the count, when it was read, how fast OTHERS buy it
--   stock_parts   what is inside a bundle that is on sale: a pack of 3 is 3 pieces of the product inside
--   stock_holds   the pieces our own orders keep, until Taager's count holds them too, or the order is cancelled
--   stock_steps   only products that are not normal: low (no ads, no offers, fewer per order) or closed (sold out for now)
-- While a store is off, stock_steps, stock_counts and stock_parts hold nothing for it, so every answer is what it was before.

create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_old, 90); end if;
  execute replace(d, p_old, p_new);
end $$;

-- Several places of one function at once, when it would not compile in between.
create function pg_temp.swaps(p_fn text, variadic p text[]) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer;
begin
  for i in 1 .. cardinality(p) / 2 loop
    n := (length(d) - length(replace(d, p[2 * i - 1], ''))) / length(p[2 * i - 1]);
    if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p[2 * i - 1], 90); end if;
    d := replace(d, p[2 * i - 1], p[2 * i]);
  end loop;
  execute d;
end $$;

create table public.stock_rules(
  store_code text primary key references public.stores(code),
  enabled boolean not null default false,
  customer_note boolean not null default false,             -- the order page tells the customer about a similar product
  taken_step text not null default 'shipped' check (taken_step in ('placed', 'confirmed', 'shipped')), -- when Taager takes our pieces off its count
  taken_proven boolean not null default false,              -- a real order showed it (go-live step G1)
  taken_margin_minutes integer not null default 30 check (taken_margin_minutes between 0 and 1440),
  safety_factor numeric not null default 2 check (safety_factor between 0 and 10),
  default_per_day numeric not null default 0.5 check (default_per_day between 0 and 100),
  low_at integer not null default 20 check (low_at between 1 and 500),
  low_per_order integer not null default 2 check (low_per_order between 1 and 6),
  unknown_limit integer not null default 3 check (unknown_limit between 0 and 50),
  reopen_at integer not null default 3 check (reopen_at between 1 and 100),
  unfilled_reopen_at integer not null default 10 check (unfilled_reopen_at between 1 and 500),
  hold_days integer not null default 10 check (hold_days between 1 and 60),
  failed_hours integer not null default 2 check (failed_hours between 1 and 72),
  rush_orders integer not null default 5 check (rush_orders between 2 and 1000),
  rush_times numeric not null default 4 check (rush_times between 1 and 100),
  changed_at timestamptz not null default now());
insert into public.stock_rules(store_code) select code from public.stores;

create table public.stock_counts(
  store_code text not null references public.stores(code), sku text not null,
  pieces integer check (pieces >= 0),                       -- null = Taager gives no count (Iraq)
  likely integer,                                           -- the middle of "less than 10": the safety stock is taken from this, not from the last sure piece
  band_low integer, read_at timestamptz not null,
  others_per_day numeric not null default 0,
  lock_pieces integer check (lock_pieces > 0), lock_at timestamptz,          -- pieces Taager promised to keep for us
  stop_at timestamptz,                                      -- Taager could not fill an order: closed until a later count
  updated_at timestamptz not null default now(), primary key (store_code, sku));
create table public.stock_parts(store_code text not null references public.stores(code), sku text not null, part text not null, n integer not null check (n > 0), primary key (store_code, sku, part));
create index stock_parts_part on public.stock_parts(store_code, part);
create table public.stock_holds(
  store_code text not null references public.stores(code), order_number text not null, sku text not null, pieces integer not null check (pieces > 0),
  placed_at timestamptz not null default clock_timestamp(), taken_at timestamptz, released_at timestamptz, primary key (store_code, order_number, sku));
create index stock_holds_open on public.stock_holds(store_code, sku) where released_at is null;
create table public.stock_steps(
  store_code text not null references public.stores(code), sku text not null, step text not null check (step in ('low', 'closed')),
  per_order integer not null, count_at timestamptz not null, since timestamptz not null default now(), primary key (store_code, sku));
create table public.stock_unfilled(
  store_code text not null references public.stores(code), order_number text not null, seen_at timestamptz not null default now(),
  slugs text[] not null, similar_slug text, similar_close boolean not null default false, done_at timestamptz, primary key (store_code, order_number));

-- When a file's figures were READ, on our clock: a browser whose clock runs ahead must not make a count newer than it is.
alter table public.taager_sync_batches add column read_from timestamptz;

-- What Taager's count is worth. The exact number is on the product's page only, so it counts only while that page was read with the list and
-- agrees with it; otherwise the low end of Taager's range. "Less than 10" of an orderable product is at least one piece. A number of 10,000
-- or more is a placeholder (99999 stands on closed products). No range at all: unknown. Never more than 1,000.
-- stock_pieces already holds the exact number where it agrees with the range, so Taager's large product page is not opened here.
create function public.stock_count(t public.taager_catalog, out pieces integer, out likely integer, out band_low integer) language sql immutable set search_path = '' as $$
  select case when not t.orderable then 0 when x.low is null then null
              when x.said between greatest(x.low, 1) and x.high and x.said < 10000 and t.detail_synced_at >= t.synced_at - interval '3 hours' then least(x.said, 1000)
              else least(greatest(x.low, 1), 1000) end::integer,
         case when not t.orderable then 0 when x.low is null then null
              when x.said between greatest(x.low, 1) and x.high and x.said < 10000 and t.detail_synced_at >= t.synced_at - interval '3 hours' then least(x.said, 1000)
              when x.low = 0 then greatest((x.high + 1) / 2, 1) else least(x.low, 1000) end::integer,
         case when t.orderable then x.low else 0 end
    from (select public.taager_stock_low(b.k) as low, coalesce(substring(b.k from '^from_[0-9]{1,8}_to_([0-9]{1,8})$')::integer, substring(b.k from '^less_than_([0-9]{1,8})$')::integer - 1, 2147483647) as high,
                 t.stock_pieces as said
            from (select t.listing->'stockAvailability'->>'stockBucket' as k) b) x $$;

-- What one piece of each of these products is made of. A bundle whose contents nobody read stands for itself, without a count.
create function public.stock_inside(p_store text, p_skus text[]) returns table(sku text, part text, n integer) language sql stable security definer set search_path = '' as $$
  select k.sku, coalesce(c.part, k.sku), coalesce(sum(c.n), 1)::integer
    from (select distinct u as sku from unnest(p_skus) u) k
    left join public.taager_catalog t on (t.market, t.sku) = (p_store, k.sku) and t.item_type = 'bundle'
    left join lateral (
      select coalesce(f.sku, k.sku) as part, greatest(ceil((e->>'n')::numeric), 1)::integer as n from jsonb_array_elements(public.taager_contents(t.detail)) e
        left join lateral (select x.sku from public.taager_catalog x where x.market = p_store and x.sku <> k.sku and x.item_type is distinct from 'bundle'
           and (x.sku = e->>'id' or x.product_id = case when e->>'id' ~ '^[0-9]{1,12}$' then (e->>'id')::bigint end) order by (x.sku = e->>'id') desc, x.orderable desc, x.sku limit 1) f on true) c on true
   group by 1, 2 $$;

-- Reads Taager's counts again: after a sync, when a store is switched on, and for a product met for the first time (p_skus).
create function public.stock_counts_refresh(p_store text, p_skus text[] default null) returns integer language plpgsql security definer set search_path = '' as $$
declare r public.stock_rules; v_sell text[]; v_of text[]; v_in text[]; v_many integer[]; v_n integer;
begin
  select * into r from public.stock_rules x where x.store_code = p_store;
  if not r.enabled then return 0; end if;
  v_sell := coalesce(p_skus, (select array_agg(b.sku) from public.brain_listings b join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id) and l.status = 'published' where b.store_code = p_store and b.paused is null));
  if v_sell is null then return 0; end if;
  select array_agg(i.sku), array_agg(i.part), array_agg(i.n) into v_of, v_in, v_many from public.stock_inside(p_store, v_sell) i;
  delete from public.stock_parts p where p.store_code = p_store and (p_skus is null or p.sku = any(v_sell))
     and (p.sku, p.part, p.n) not in (select i.sku, i.part, i.n from unnest(v_of, v_in, v_many) i(sku, part, n));
  insert into public.stock_parts select p_store, i.sku, i.part, i.n from unnest(v_of, v_in, v_many) i(sku, part, n) where i.sku <> i.part on conflict do nothing;
  insert into public.stock_counts as c (store_code, sku, pieces, likely, band_low, read_at, others_per_day)
  select p_store, k.part, x.pieces, x.likely, x.band_low, coalesce(b.read_from, t.synced_at - interval '2 hours'), 0
    from (select distinct i as part from unnest(v_in) i) k join public.taager_catalog t on (t.market, t.sku) = (p_store, k.part)
    left join public.taager_sync_batches b on b.id = t.batch_id cross join lateral public.stock_count(t) x
  on conflict (store_code, sku) do update set pieces = excluded.pieces, likely = excluded.likely, band_low = excluded.band_low, read_at = excluded.read_at, updated_at = now(),
    -- What the count lost since the last reading without us, a day; it fades by half every 12 hours.
    others_per_day = greatest(case when c.band_low > excluded.band_low and excluded.read_at > c.read_at then greatest(0, c.band_low - excluded.band_low
        - coalesce((select sum(h.pieces) from public.stock_holds h where h.store_code = c.store_code and h.sku = c.sku and h.taken_at >= c.read_at - make_interval(mins => r.taken_margin_minutes) and h.taken_at < excluded.read_at), 0))
        / greatest(extract(epoch from excluded.read_at - c.read_at) / 86400.0, 0.02) else 0 end,
      c.others_per_day * power(0.5, greatest(extract(epoch from excluded.read_at - c.read_at), 0) / 43200.0))::numeric(12,3)
   where excluded.read_at > c.read_at or (c.pieces, c.likely, c.band_low) is distinct from (excluded.pieces, excluded.likely, excluded.band_low) and excluded.read_at = c.read_at;
  get diagnostics v_n = row_count;
  if p_skus is null then
    delete from public.stock_counts c where c.store_code = p_store and c.lock_pieces is null and c.sku <> all(v_in)
       and not exists (select 1 from public.stock_holds h where h.store_code = p_store and h.sku = c.sku and h.released_at is null);
  end if;
  return v_n;
end $$;

-- THE one answer to "how many can we still sell". Everything else reads this.
create function public.stock_left(p_store text, p_skus text[], p_now timestamptz default clock_timestamp())
returns table(sku text, counted integer, unknown boolean, read_at timestamptz, held integer, safety integer, pieces_left integer) language sql stable security definer set search_path = '' as $$
  select c.sku, c.pieces, c.pieces is null and not k.locked, c.read_at, h.held, s.safety,
         greatest(0, case when c.pieces = 0 then 0
              when c.stop_at is not null and (c.read_at <= c.stop_at or c.pieces < r.unfilled_reopen_at) then 0
              when k.locked then c.lock_pieces - h.since_lock
              when c.pieces is null then r.unknown_limit - h.held
              else least(c.pieces - h.held, c.likely - h.held - s.safety) end)::integer
    from public.stock_counts c join public.stock_rules r on r.store_code = c.store_code
    cross join lateral (select c.lock_pieces is not null and c.lock_at > p_now - interval '30 days' as locked) k
    -- An order is in Taager's count when the pieces were taken before the count was read. Then it is never subtracted a second time.
    cross join lateral (select coalesce(sum(x.pieces) filter (where x.taken_at is null or x.taken_at >= c.read_at - make_interval(mins => r.taken_margin_minutes)), 0)::integer as held,
                               coalesce(sum(x.pieces) filter (where x.placed_at >= c.lock_at), 0)::integer as since_lock
                          from public.stock_holds x where x.store_code = c.store_code and x.sku = c.sku and x.released_at is null) h
    left join public.taager_stock_velocity_cache v on (v.market, v.sku) = (c.store_code, c.sku)
    -- Taager's movement of 14 days holds our own orders too: they are taken out, but never more than three quarters of it.
    cross join lateral (select greatest(c.others_per_day, coalesce(greatest(v.per_day - o.ours, v.per_day * 0.25), r.default_per_day)) as others
                          from (select coalesce(sum(x.pieces), 0) / 14.0 as ours from public.stock_holds x where x.store_code = c.store_code and x.sku = c.sku and x.taken_at > p_now - interval '14 days' and x.released_at is null) o) m
    cross join lateral (select case when k.locked or c.pieces is null then 0 else least(round(m.others * greatest(extract(epoch from p_now - c.read_at), 0) / 86400.0 * r.safety_factor), 100000) end::integer as safety) s
   where c.store_code = p_store and (p_skus is null or c.sku = any(p_skus)) $$;

create function public.stock_mark(p_store text) returns void language sql security definer set search_path = '' as $$
  insert into public.public_snapshot_changes(soft, store_code) values (false, p_store) $$;

-- Low or closed, for the products made of these pieces (null = the whole store). A change is on the pages at once: the answers in use are cut down
-- to what still holds until the next rebuild (public_snapshot_overlay). A closed product comes back only with a LATER count, or with enough given back.
create function public.stock_steps_refresh(p_store text, p_parts text[] default null, p_now timestamptz default clock_timestamp()) returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  with sell as (select p.sku from public.stock_parts p where p.store_code = p_store and (p_parts is null or p.part = any(p_parts))
                union select c.sku from public.stock_counts c where c.store_code = p_store and (p_parts is null or c.sku = any(p_parts))),
  need as materialized (select s.sku, coalesce(p.part, s.sku) as part, coalesce(p.n, 1) as n from sell s left join public.stock_parts p on (p.store_code, p.sku) = (p_store, s.sku)),
  l as materialized (select * from public.stock_left(p_store, case when p_parts is not null then (select array_agg(distinct need.part) from need) end, p_now)),
  u as (select need.sku, min(l.pieces_left / need.n) as units, min(l.pieces_left) as least, max(need.n) as n, bool_or(l.unknown) as unknown, min(l.read_at) as count_at from need join l on l.sku = need.part group by 1),
  want as materialized (
    select u.*, o.step as was, o.per_order as was_per, case when u.units < 1 or (o.step = 'closed' and u.count_at <= o.count_at and u.units < r.reopen_at) then 'closed'
             when u.least < case when u.unknown then least(3, r.unknown_limit) when o.step = 'low' then ceil(r.low_at * 1.5) else r.low_at end then 'low' end as step,
           greatest(1, least(r.low_per_order / u.n, u.units)) as per_order
      from u join public.stock_rules r on r.store_code = p_store and r.enabled left join public.stock_steps o on (o.store_code, o.sku) = (p_store, u.sku)),
  gone as (delete from public.stock_steps s using want w where s.store_code = p_store and s.sku = w.sku and w.step is null returning 1),
  kept as (insert into public.stock_steps as s (store_code, sku, step, per_order, count_at, since) select p_store, w.sku, w.step, w.per_order, w.count_at, p_now from want w
             where w.step is not null and (w.step is distinct from w.was or w.per_order is distinct from w.was_per) order by w.sku
           on conflict (store_code, sku) do update set step = excluded.step, per_order = excluded.per_order, count_at = excluded.count_at, since = case when s.step = excluded.step then s.since else excluded.since end returning 1)
  select (select count(*) from gone) + (select count(*) from kept) into v_n;
  -- Products that left the store.
  if p_parts is null then delete from public.stock_steps s where s.store_code = p_store and not exists (select 1 from public.stock_counts c where (c.store_code, c.sku) = (p_store, s.sku)) and not exists (select 1 from public.stock_parts p where (p.store_code, p.sku) = (p_store, s.sku)); end if;
  if v_n > 0 then perform public.stock_mark(p_store); end if;
  return v_n;
end $$;

-- What an order asks for, in Taager's own pieces.
create function public.stock_need(p_store text, p_items jsonb) returns table(sku text, slug text, quantity integer, part text, n integer) language sql stable security definer set search_path = '' as $$
  select o.sku, o.slug, o.quantity, i.part, i.n
    from (select x->>'sku' as sku, min(x->>'slug') as slug, sum(greatest((x->>'quantity')::integer, 1))::integer as quantity from jsonb_array_elements(p_items) x group by 1) o
    join public.stock_inside(p_store, (select array_agg(x->>'sku') from jsonb_array_elements(p_items) x)) i on i.sku = o.sku $$;

-- Null when the order can be filled; otherwise the first product that cannot, and how many of it could be ordered now (0 = none).
create function public.stock_short(p_store text, p_items jsonb, p_now timestamptz default clock_timestamp()) returns jsonb language sql stable security definer set search_path = '' as $$
  with need as materialized (select * from public.stock_need(p_store, p_items)),
  l as materialized (select * from public.stock_left(p_store, (select array_agg(distinct part) from need), p_now)),
  total as (select part, sum(quantity * n) as asked from need group by 1),
  one as (select need.sku, min(need.slug) as slug, min(need.quantity) as quantity,
                 -- After the other products of this order took theirs. A piece without a line in the counts cannot be promised.
                 min(greatest(0, (coalesce(l.pieces_left, 0) - (total.asked - need.quantity * need.n)) / need.n))::integer as fits
            from need join total on total.part = need.part left join l on l.sku = need.part group by 1),
  can as (select one.*, case when s.step = 'closed' then 0 when s.step = 'low' then least(one.fits, s.per_order) else one.fits end as can
            from one left join public.stock_steps s on (s.store_code, s.sku) = (p_store, one.sku))
  select jsonb_build_object('slug', can.slug, 'can', least(can.can, 6)) from can where can.can < can.quantity order by can.can, can.slug limit 1 $$;

-- Check and reserve in ONE step. The locks (one per product, always in the same order) make orders of the same second wait for each other,
-- so each of them sees what the others took. Returns null when the pieces are ours now.
create function public.stock_reserve(p_store text, p_order_number text, p_items jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_parts text[]; v_missing text[]; k text; v_short jsonb;
begin
  select array_agg(distinct x.part order by x.part) into v_parts from public.stock_need(p_store, p_items) x;
  select array_agg(p) into v_missing from unnest(v_parts) p where not exists (select 1 from public.stock_counts c where c.store_code = p_store and c.sku = p);
  if v_missing is not null then perform public.stock_counts_refresh(p_store, v_missing); end if;
  foreach k in array v_parts loop perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('stock:' || p_store || ':' || k, 0)); end loop;
  v_short := public.stock_short(p_store, p_items);
  if v_short is not null then return v_short; end if;
  insert into public.stock_holds as h (store_code, order_number, sku, pieces, placed_at) select p_store, p_order_number, x.part, sum(x.quantity * x.n), clock_timestamp() from public.stock_need(p_store, p_items) x group by x.part
  on conflict (store_code, order_number, sku) do update set pieces = excluded.pieces, placed_at = excluded.placed_at, taken_at = null, released_at = null;
  perform public.stock_steps_refresh(p_store, v_parts);
  return null;
end $$;

-- The same attempt again (a second press, a lost answer): nothing is reserved twice. Only an order that never reached Taager and whose pieces
-- were given back meanwhile is checked again.
create function public.stock_again(p_store text, p_order_number text, p_items jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  update public.stock_holds h set placed_at = clock_timestamp() where h.store_code = p_store and h.order_number = p_order_number and h.released_at is null;
  if found then return null; end if;
  return public.stock_reserve(p_store, p_order_number, p_items);
end $$;

-- What became of our orders: taken by Taager, cancelled (the pieces come back at once), never sent (after two hours), or shown again.
-- An order whose sending gave no clear answer keeps its pieces: it may well be at Taager.
create function public.stock_follow(p_store text, p_now timestamptz default clock_timestamp()) returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer; v_parts text[];
begin
  with x as (
    select h.order_number, h.sku,
           coalesce(case r.taken_step when 'placed' then o.sent_at when 'confirmed' then t.confirmed_at end, t.shipped_at, case when h.placed_at < p_now - make_interval(days => r.hold_days) then h.placed_at + make_interval(days => r.hold_days) end) as taken,
           t.shipped_at is null and (coalesce(t.status in ('cancelled', 'unreachable'), false) or coalesce(q.status = 'cancelled' and coalesce(t.status, 'placed') in ('placed', 'unknown', 'cancelled'), false)
             or (o.status = 'failed' and coalesce(o.failure, '') not like 'unknown%' and coalesce(o.sending_until, '-infinity') < p_now and h.placed_at < p_now - make_interval(hours => r.failed_hours))) as given_back
      from public.stock_holds h join public.stock_rules r on r.store_code = h.store_code join public.store_orders o on (o.store_code, o.order_number) = (h.store_code, h.order_number)
      left join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id)
      left join public.order_quality_queue q on (q.store_code, q.order_ref) = (o.store_code, o.order_number)
     where h.store_code = p_store),
  done as (update public.stock_holds h set taken_at = x.taken, released_at = case when x.given_back then coalesce(h.released_at, p_now) end from x
            where h.store_code = p_store and (h.order_number, h.sku) = (x.order_number, x.sku) and (h.taken_at is distinct from x.taken or (h.released_at is not null) <> x.given_back) returning h.sku)
  select count(*), array_agg(distinct done.sku) into v_n, v_parts from done;
  delete from public.stock_holds h where h.store_code = p_store and h.placed_at < p_now - interval '45 days' and (h.released_at is not null or h.taken_at < p_now - interval '30 days');
  if v_n > 0 then perform public.stock_steps_refresh(p_store, v_parts, p_now); end if;
  return v_n;
end $$;

-- A product of the same kind, or at least of the same section: on sale, not low, nearest in price.
create function public.stock_similar(p_store text, p_slug text, out slug text, out close boolean) language plpgsql stable security definer set search_path = '' as $$
declare me record;
begin
  select b.listing_id, b.category, b.price_minor into me from public.country_listings l join public.brain_listings b on (b.store_code, b.listing_id) = (l.store_code, l.id) where l.store_code = p_store and l.slug = p_slug;
  if me.listing_id is null then close := false; return; end if;
  slug := public.listing_close_product(p_store, me.listing_id); close := true;
  if slug is not null and not exists (select 1 from public.country_listings l join public.brain_listings b on (b.store_code, b.listing_id) = (l.store_code, l.id) join public.stock_steps s on (s.store_code, s.sku) = (b.store_code, b.sku) where l.store_code = p_store and l.slug = stock_similar.slug)
     and exists (select 1 from public.public_snapshot_pages p where p.store_code = p_store and p.slug = stock_similar.slug) then return; end if;
  close := false;
  select p.slug into slug from public.public_snapshot_pages p join public.brain_listings b on (b.store_code, b.listing_id) = (p.store_code, p.listing_id)
   where p.store_code = p_store and b.category = me.category and b.listing_id <> me.listing_id and b.paused is null and not b.not_featured and b.price_minor between me.price_minor / 2 and me.price_minor * 3 / 2
     and not exists (select 1 from public.stock_steps s where (s.store_code, s.sku) = (b.store_code, b.sku)) order by abs(b.price_minor - me.price_minor), p.slug limit 1;
end $$;

-- An order Taager could not fill: its products close until a later count shows enough, and the owner is told once, with the message for the customer.
create function public.stock_unfilled_watch(p_store text, p_now timestamptz) returns integer language plpgsql security definer set search_path = '' as $$
declare r record; v_slugs text[]; v_sim record; v_parts text[]; n integer := 0;
begin
  for r in select o.order_number, o.items from public.order_tracking t join public.store_orders o on (o.store_code, o.connector_order_id) = (t.store_code, t.woo_order_id)
            where t.store_code = p_store and t.reason_bucket = 'out_of_stock' and t.status in ('cancelled', 'refused', 'returned', 'unreachable') and t.modified_at > p_now - interval '14 days'
              and not exists (select 1 from public.stock_unfilled u where (u.store_code, u.order_number) = (o.store_code, o.order_number)) order by t.modified_at limit 20 loop
    select array_agg(distinct x->>'slug') into v_slugs from jsonb_array_elements(r.items) x;
    select array_agg(distinct x.part) into v_parts from public.stock_need(p_store, r.items) x;
    -- Taager does not say which product of the order it was, so all of them wait for the next count.
    update public.stock_counts c set stop_at = p_now where c.store_code = p_store and c.sku = any(v_parts);
    perform public.stock_steps_refresh(p_store, v_parts, p_now);
    select * into v_sim from public.stock_similar(p_store, v_slugs[1]);
    insert into public.stock_unfilled(store_code, order_number, seen_at, slugs, similar_slug, similar_close) values (p_store, r.order_number, p_now, v_slugs, v_sim.slug, coalesce(v_sim.close, false) and v_sim.slug is not null);
    perform public.owner_channel_put(p_now, 'stock_unfilled', p_store, 'stock_unfilled:' || p_store || ':' || r.order_number, public.stock_unfilled_card(p_store, r.order_number), true); n := n + 1;
  end loop;
  return n;
end $$;
create function public.stock_unfilled_card(p_store text, p_order_number text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('store', u.store_code, 'order', u.order_number, 'at', u.seen_at, 'close', u.similar_close,
           'products', (select jsonb_agg(b.page->>'title' order by b.page->>'title') from public.country_listings l join public.brain_listings b on (b.store_code, b.listing_id) = (l.store_code, l.id) where l.store_code = u.store_code and l.slug = any(u.slugs)),
           'similar', (select jsonb_build_object('slug', l.slug, 'title', b.page->>'title') from public.country_listings l join public.brain_listings b on (b.store_code, b.listing_id) = (l.store_code, l.id) where l.store_code = u.store_code and l.slug = u.similar_slug))
    from public.stock_unfilled u where (u.store_code, u.order_number) = (p_store, p_order_number) $$;

-- How fast our own orders come in: the last 3 hours against a usual day, with or without ads.
create function public.stock_speed(p_store text, p_now timestamptz) returns table(slug text, orders_today integer, pieces_3h integer, orders_3h integer, usual_day numeric, rush boolean) language sql stable security definer set search_path = '' as $$
  with o as materialized (select x.created_at, x.order_number, i->>'slug' as slug, (i->>'quantity')::integer as n from public.store_orders x cross join lateral jsonb_array_elements(x.items) i
     where x.store_code = p_store and x.status <> 'refused' and x.created_at > p_now - interval '3 hours'),
  s as (select o.slug, sum(o.n)::integer as pieces, count(distinct o.order_number)::integer as orders from o group by 1)
  select s.slug, d.today::integer, s.pieces, s.orders, d.usual, s.orders >= r.rush_orders and s.pieces * 8 >= r.rush_times * greatest(d.usual, 1)
    from s join public.stock_rules r on r.store_code = p_store
    cross join lateral (select count(distinct x.order_number) filter (where x.created_at >= public.store_day_start(p_store, public.store_day(p_store))) as today,
                               round(coalesce(sum((i->>'quantity')::integer) filter (where x.created_at < p_now - interval '1 day'), 0) / 14.0, 1) as usual
                          from public.store_orders x cross join lateral jsonb_array_elements(x.items) i where x.store_code = p_store and x.status <> 'refused' and x.created_at > p_now - interval '15 days' and i->>'slug' = s.slug) d
   where s.orders >= 2 $$;

-- One message for each rush: again for the same product after 24 hours at the earliest. Several at once share one message.
create function public.stock_rush_watch(p_store text, p_now timestamptz) returns integer language plpgsql security definer set search_path = '' as $$
declare r record; v jsonb := '[]'; v_hours numeric;
begin
  if (select o.tg_user is null from public.owner_channel o) then return 0; end if;
  for r in select f.*, b.sku, b.page->>'title' as title, b.taager_product_id as taager_id, (select min(l.pieces_left / i.n) from public.stock_inside(p_store, array[b.sku]) i join public.stock_left(p_store, (select array_agg(y.part) from public.stock_inside(p_store, array[b.sku]) y), p_now) l on l.sku = i.part) as pieces_left,
                  exists (select 1 from public.ad_campaigns a where a.store_code = p_store and a.listing_id = b.listing_id and a.state = 'on') as ads, c.read_at, c.pieces is null as unknown
             from public.stock_speed(p_store, p_now) f join public.country_listings l on l.store_code = p_store and l.slug = f.slug join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, l.id)
             left join public.stock_counts c on (c.store_code, c.sku) = (p_store, b.sku)
            where f.rush and not exists (select 1 from public.owner_channel_outbox x where x.kind = 'stock_rush' and x.store_code = p_store and x.created_at > p_now - interval '24 hours' and x.payload->'products' @> jsonb_build_array(jsonb_build_object('slug', f.slug)))
            order by f.pieces_3h desc limit 8 loop
    v_hours := round(coalesce(r.pieces_left, 0) / (r.pieces_3h / 3.0), 1);
    v := v || jsonb_build_object('slug', r.slug, 'title', r.title, 'taager_id', r.taager_id, 'today', r.orders_today, 'left', coalesce(r.pieces_left, 0), 'usual', r.usual_day, 'hours', v_hours, 'ads', r.ads, 'unknown', coalesce(r.unknown, true), 'read_at', r.read_at);
  end loop;
  if v = '[]'::jsonb then return 0; end if;
  perform public.owner_channel_put(p_now, 'stock_rush', p_store, 'stock_rush:' || p_store || ':' || extract(epoch from p_now)::bigint, jsonb_build_object('products', v), true);
  return jsonb_array_length(v);
end $$;

-- Every two minutes, only for stores that are on: follows our orders, lets the safety stock grow with the age of the count, and looks for news.
create function public.stock_tick(p_now timestamptz default clock_timestamp()) returns integer language plpgsql security definer set search_path = '' set jit = 'off' as $$
declare s record; v_new text[]; n integer := 0;
begin
  for s in select r.store_code from public.stock_rules r where r.enabled order by 1 loop
    perform public.stock_follow(s.store_code, p_now);
    select array_agg(b.sku) into v_new from public.brain_listings b join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id) and l.status = 'published'
     where b.store_code = s.store_code and b.paused is null and not exists (select 1 from public.stock_counts c where (c.store_code, c.sku) = (b.store_code, b.sku)) and not exists (select 1 from public.stock_parts p where (p.store_code, p.sku) = (b.store_code, b.sku))
       and exists (select 1 from public.taager_catalog t where (t.market, t.sku) = (b.store_code, b.sku));
    if v_new is not null then perform public.stock_counts_refresh(s.store_code, v_new); end if;
    n := n + public.stock_steps_refresh(s.store_code, null, p_now) + public.stock_unfilled_watch(s.store_code, p_now) + public.stock_rush_watch(s.store_code, p_now);
  end loop;
  return n;
end $$;

-- ---- the order: check and reserve inside order_begin, in the same transaction as the order itself
select pg_temp.swaps('public.order_begin(text,uuid,text,text,text,text,jsonb,jsonb,jsonb)',
$o$v_pieces integer;
begin$o$, $n$v_pieces integer; v_stock boolean := coalesce((select r.enabled from public.stock_rules r where r.store_code = p_store), false); v_short jsonb;
begin$n$,
$o$then return jsonb_build_object('conflict', true); end if;
$o$, $n$then return jsonb_build_object('conflict', true); end if;
    if v_stock and v_row.status in ('received', 'failed') then
      v_short := public.stock_again(p_store, v_row.order_number, v_row.items);
      if v_short is not null then return jsonb_build_object('short', v_short); end if;
    end if;
$n$,
-- A look without a lock first: once a product is gone, nobody waits in line for it.
$o$  loop
    -- Short enough$o$, $n$  if v_stock and not exists (select 1 from public.stock_need(p_store, p_quote->'items') x where not exists (select 1 from public.stock_counts c where (c.store_code, c.sku) = (p_store, x.part))) then
    v_short := public.stock_short(p_store, p_quote->'items');
    if v_short is not null then return jsonb_build_object('short', v_short); end if;
  end if;
  loop
    -- Short enough$n$,
-- An order that cannot be filled leaves nothing behind: no attempt that counts against the phone, no held order.
$o$  v_gate := public.order_gate($o$, $n$  begin
  v_gate := public.order_gate($n$,
$o$  v_action := v_gate->>'action';
$o$, $n$  v_action := v_gate->>'action';
  if v_stock and v_action <> 'refuse' then
    v_short := public.stock_reserve(p_store, v_number, p_quote->'items');
    if v_short is not null then raise exception 'stock_short' using errcode = 'YS001'; end if;
  end if;
$n$,
$o$left(nullif(p_facts->>'region', ''), 60));
$o$, $n$left(nullif(p_facts->>'region', ''), 60));
  exception when sqlstate 'YS001' then return jsonb_build_object('short', v_short);
  end;
$n$);

-- A first try that failed holds the last piece itself: its product may be closed now, and the second press must still go through.
create function public.order_attempt_open(p_store text, p_event_id uuid, p_phone_hash text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('subtotal_minor', o.subtotal_minor, 'saving_minor', o.saving_minor, 'delivery_minor', o.delivery_minor, 'total_minor', o.total_minor, 'free_delivery', o.free_delivery, 'items', o.items)
    from public.store_orders o where o.store_code = p_store and o.event_id = p_event_id and o.phone_hash = p_phone_hash and o.status in ('received', 'failed')
     and exists (select 1 from public.stock_holds h where h.store_code = o.store_code and h.order_number = o.order_number and h.released_at is null) $$;

-- ---- what the pages, the cart, the search, the helper and the ads read
select pg_temp.swaps('public.brain_listing_state_base(text)',
$o$      when t.item_type = 'bundle' and not public.taager_offer_counts(p_store, 'bundle')$o$, $n$      when ss.step = 'closed' then 'stock_closed'
      when t.item_type = 'bundle' and not public.taager_offer_counts(p_store, 'bundle')$n$,
$o$  left join full_sync fs on true$o$, $n$  left join public.stock_steps ss on (ss.store_code, ss.sku) = (b.store_code, b.sku)
  left join full_sync fs on true$n$);
create function pg_temp.patch_overlay() returns void language plpgsql as $f$
declare d text := pg_get_functiondef('public.public_snapshot_overlay(text,uuid)'::regprocedure); a text;
begin
  a := 'p.price_minor = b.price_minor::text and v_fresh';
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 2 then raise exception 'public_snapshot_overlay: prices'; end if;
  d := replace(d, a, a || ' and ss.step is null');
  a := 'v.id = b.variant_id and v.listing_id = b.listing_id';
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 2 then raise exception 'public_snapshot_overlay: join'; end if;
  d := replace(d, a, a || chr(10) || '      left join public.stock_steps ss on (ss.store_code, ss.sku) = (p_store, b.sku)');
  a := 'v.price_minor = b.price_minor;';
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 2 then raise exception 'public_snapshot_overlay: end'; end if;
  execute replace(d, a, 'v.price_minor = b.price_minor and ss.step is distinct from ''closed'';');
end $f$;
select pg_temp.patch_overlay();

create function public.stock_low_listings(p_store text) returns table(listing_id uuid) language sql stable security definer set search_path = '' as $$
  select b.listing_id from public.stock_steps s join public.brain_listings b on (b.store_code, b.sku) = (s.store_code, s.sku) where s.store_code = p_store $$;
-- Low: no quantity price, no pair and no daily price. The nightly step keeps its offers; they show again when there is enough.
select pg_temp.swap('public.store_quantity_offers_compute(text)', $o$  select d.listing_id, d.quantity, d.price_minor, d.sku from d
   where $o$, $n$  select d.listing_id, d.quantity, d.price_minor, d.sku from d
   where d.listing_id not in (select w.listing_id from public.stock_low_listings(p_store) w) and $n$);
select pg_temp.swap('public.store_daily_live_compute(text)', $o$and o.problem is null and$o$, $n$and o.problem is null and o.listing_id not in (select w.listing_id from public.stock_low_listings(p_store) w) and$n$);
-- The pages also learn how many of a low product one order may hold: the first 8 signs of its number are enough to know it.
create function public.stock_low_public(p_store text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('low', jsonb_build_object('max', (select r.low_per_order from public.stock_rules r where r.store_code = p_store), 'ids', jsonb_agg(left(b.listing_id::text, 8) order by b.listing_id)))
    from public.stock_steps s join public.brain_listings b on (b.store_code, b.sku) = (s.store_code, s.sku) where s.store_code = p_store and s.step = 'low' having count(*) > 0 $$;
select pg_temp.swap('public.public_store_offers_live(text)', $o$  with st as (select * from public.store_offer_state(p_store) o where o.status = 'approved' and o.problem is null)$o$, $n$  with few as materialized (select w.listing_id from public.stock_low_listings(p_store) w),
  st as (select * from public.store_offer_state(p_store) o where o.status = 'approved' and o.problem is null
          and (o.kind <> 'bundle' or not exists (select 1 from jsonb_array_elements(o.items) i where (i->>'listing_id')::uuid in (select few.listing_id from few))))$n$);
select pg_temp.swap('public.public_store_offers_live(text)', $o$from st o where o.kind = 'bundle'), '[]'::jsonb))$o$, $n$from st o where o.kind = 'bundle'), '[]'::jsonb)) || coalesce(public.stock_low_public(p_store), '{}'::jsonb)$n$);
select pg_temp.swap('public.public_store_offers(text)', $o$      select v || jsonb_build_object($o$, $n$      select (v - 'low') || coalesce(public.stock_low_public(p_store), '{}'::jsonb) || jsonb_build_object($n$);
select pg_temp.swap('public.ads_blocker_product(public.ad_campaigns,timestamptz)', $o$public.taager_nearly_out(t)) then return 'nearly_out'; end if;$o$, $n$(public.taager_nearly_out(t) or exists (select 1 from public.stock_steps s where (s.store_code, s.sku) = (b.store_code, b.sku)))) then return 'nearly_out'; end if;$n$);
select pg_temp.swap(p.oid::regprocedure::text, $o$'few_left_old_sync', $o$, $n$'few_left_old_sync', 'stock_closed', $n$) from pg_proc p where p.proname = 'woo_site_apply' and p.pronamespace = 'public'::regnamespace;
select pg_temp.swap('public.owner_channel_checks(timestamptz)', $o$l.hidden_reason in ('in_family', 'few_left_old_sync');$o$, $n$l.hidden_reason in ('in_family', 'few_left_old_sync', 'stock_closed');$n$);
-- The order's own page may name a similar product, only while the owner has that switch on.
create function public.stock_order_note(p_store text, p_order_number text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('unfilled', true, 'similar', case when exists (select 1 from public.public_snapshot_pages p where (p.store_code, p.slug) = (u.store_code, u.similar_slug)) then (public.stock_unfilled_card(p_store, p_order_number)->'similar') || jsonb_build_object('close', u.similar_close) end))
    from public.stock_unfilled u join public.stock_rules r on r.store_code = u.store_code and r.enabled and r.customer_note where (u.store_code, u.order_number) = (p_store, p_order_number) $$;
select pg_temp.swap('public.public_order_status(text,text,uuid)', $o$|| coalesce(v_steps, '[]'::jsonb));$o$, $n$|| coalesce(v_steps, '[]'::jsonb)) || coalesce(case when v_status = 'cancelled' then public.stock_order_note(p_store, v_order.order_number) end, '{}'::jsonb);$n$);

-- ---- the sync: when its figures were read, and the "stock" mode (lists only: prices and stock)
select pg_temp.swap('public.taager_import_begin(text,jsonb)', $o$  -- The same file again would show$o$, $n$  -- Prices and stock from the lists only: never a full read, whatever the file says.
  if p_meta->>'source' = 'taager-stock' then v_full := false; end if;
  -- The same file again would show$n$);
-- A sync that arrives after a stock run made meanwhile is still taken: only the pieces of that run are read again next time.
select pg_temp.swap('public.taager_import_begin(text,jsonb)', $o$s.finished_at <= now() + interval '10 minutes'$o$, $n$s.finished_at <= now() + interval '10 minutes' and (s.source <> 'taager-stock' or p_meta->>'source' = 'taager-stock')$n$);
select pg_temp.swaps('public.taager_import_begin(text,jsonb)', $o$errors, is_full, imported_by)$o$, $n$errors, is_full, imported_by, read_from)$n$,
$o$v_errors, v_full, auth.uid())$o$, $n$v_errors, v_full, auth.uid(),
    case when nullif(p_meta->>'started_at', '') is null then now() - interval '2 hours'
         else least((p_meta->>'started_at')::timestamptz, now() - greatest((nullif(p_meta->>'finished_at', ''))::timestamptz - (p_meta->>'started_at')::timestamptz, interval '0')) end)$n$);
select pg_temp.swap('public.taager_import_finish(text,uuid)', $o$  delete from public.taager_changes where at < now() - interval '60 days';$o$, $n$  -- The new counts are the truth from here on; our orders they already hold are no longer subtracted.
  if (select r.enabled from public.stock_rules r where r.store_code = p_store) then perform public.stock_counts_refresh(p_store); perform public.stock_steps_refresh(p_store); end if;
  delete from public.taager_changes where at < now() - interval '60 days';$n$);

-- One part of a stock run. Only products we already know, only what the lists say about price and stock; nothing is added, removed or forgotten.
-- Products that are neither on sale nor changed are not written again, so a run every 15 minutes does not blow up the database.
create function public.taager_stock_rows(p_store text, p_batch uuid, p_rows jsonb) returns integer language plpgsql security definer set search_path = '' as $$
declare v_read timestamptz; v_n integer;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  select case when finished_at < now() - interval '1 hour' then finished_at else now() end into v_read from public.taager_sync_batches where id = p_batch and market = p_store and completed_at is null and source = 'taager-stock';
  if v_read is null then raise exception 'unknown_or_closed_batch' using errcode = '22023'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 500 then raise exception 'rows_must_be_1_to_500' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_rows) r where coalesce(r->>'sku', '') !~ '^[A-Za-z0-9_-]{4,64}$' or jsonb_typeof(r->'stock') is distinct from 'object' and r->'stock' is distinct from 'null'::jsonb or jsonb_typeof(r->'financials') is distinct from 'object') then
    raise exception 'invalid_rows' using errcode = '22023';
  end if;
  update public.taager_catalog c set
      listing = c.listing || jsonb_build_object('stockAvailability', r.stock, 'financials', r.fin), batch_id = p_batch, synced_at = v_read,
      previous_financials = case when c.financials is distinct from r.fin then c.financials else c.previous_financials end,
      price_changed_at = case when c.financials is not null and c.financials is distinct from r.fin then now() else c.price_changed_at end, financials = r.fin
    from (select distinct on (x->>'sku') x->>'sku' as sku, x->'stock' as stock, x->'financials' as fin from jsonb_array_elements(p_rows) x) r
   where c.market = p_store and c.sku = r.sku and (c.listing->'stockAvailability' is distinct from r.stock or c.financials is distinct from r.fin
      or exists (select 1 from public.brain_listings b where b.store_code = p_store and b.sku = c.sku and b.paused is null) or exists (select 1 from public.stock_counts k where k.store_code = p_store and k.sku = c.sku));
  get diagnostics v_n = row_count;
  update public.taager_sync_batches set rows_received = rows_received + jsonb_array_length(p_rows) where id = p_batch;
  return v_n;
end $$;
create function public.taager_stock_finish(p_store text, p_batch uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_rows integer; v_prices integer; v_steps integer := 0;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  -- The work after a sync (prices, offers) runs only when Taager changed a price of a product on sale. No Telegram report for a stock run.
  select count(*) into v_prices from public.taager_catalog t join public.brain_listings b on (b.store_code, b.sku) = (t.market, t.sku) and b.paused is null
   where t.market = p_store and t.batch_id = p_batch and t.price_changed_at >= (select y.imported_at from public.taager_sync_batches y where y.id = p_batch);
  update public.taager_sync_batches y set completed_at = clock_timestamp(), imported_at = clock_timestamp(), is_full = false, handled_at = case when v_prices = 0 then now() end,
      -- Quiet, unless the message of a sync just before it is still to come: that one is then told with it.
      reported_at = case when v_prices = 0 or not exists (select 1 from public.taager_sync_batches n where n.market = p_store and n.handled_at is null and n.completed_at is not null and n.id <> p_batch) then now() end
   where y.id = p_batch and y.market = p_store and y.completed_at is null and y.source = 'taager-stock' returning y.rows_received into v_rows;
  if v_rows is null then raise exception 'unknown_or_closed_batch' using errcode = '22023'; end if;
  if (select r.enabled from public.stock_rules r where r.store_code = p_store) then perform public.stock_counts_refresh(p_store); v_steps := public.stock_steps_refresh(p_store); end if;
  delete from public.taager_sync_batches y where y.market = p_store and y.source = 'taager-stock' and y.imported_at < now() - interval '3 days' and y.handled_at is not null
     and not exists (select 1 from public.taager_catalog t where t.market = p_store and t.batch_id = y.id) and not exists (select 1 from public.taager_changes g where g.batch_id = y.id);
  return jsonb_build_object('rows', v_rows, 'prices', v_prices, 'steps', v_steps, 'closed', (select count(*) from public.stock_steps s where s.store_code = p_store and s.step = 'closed'), 'low', (select count(*) from public.stock_steps s where s.store_code = p_store and s.step = 'low'));
end $$;
-- What a sync could not store is said of the last sync, not of a stock run after it.
select pg_temp.swap('public.taager_not_stored(text)', $o$where b.market = p_store and b.completed_at is not null$o$, $n$where b.market = p_store and b.source <> 'taager-stock' and b.completed_at is not null$n$);
select pg_temp.swap('public.taager_sync_parts(text,jsonb)', $o$where b.market = p_store and b.completed_at is not null$o$, $n$where b.market = p_store and b.source <> 'taager-stock' and b.completed_at is not null$n$);
-- "In sync with Taager" speaks of the full reads; a stock run after one is no half sync.
select pg_temp.swap('public.taager_in_sync(text,timestamptz)', $o$where b.market = p_store and (b.completed_at is not null or b.rows_received > 0)$o$, $n$where b.market = p_store and b.source <> 'taager-stock' and (b.completed_at is not null or b.rows_received > 0)$n$);

-- ---- the owner's page
create function public.owner_stock_set(p_store text, p_key text, p_value text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_key = 'enabled' and p_value in ('true', 'false') then
    update public.stock_rules set enabled = p_value::boolean, changed_at = now() where store_code = p_store and enabled <> p_value::boolean;
    if found then
      delete from public.stock_steps where store_code = p_store; delete from public.stock_counts where store_code = p_store and lock_pieces is null; delete from public.stock_parts where store_code = p_store;
      if p_value = 'true' then
        -- Orders that came in while it was off count too.
        insert into public.stock_holds(store_code, order_number, sku, pieces, placed_at)
        select p_store, o.order_number, n.part, sum(n.quantity * n.n), o.created_at from public.store_orders o cross join lateral public.stock_need(p_store, o.items) n
         where o.store_code = p_store and o.status <> 'refused' and o.created_at > now() - interval '45 days' group by o.order_number, n.part, o.created_at on conflict do nothing;
        perform public.stock_counts_refresh(p_store); perform public.stock_follow(p_store); perform public.stock_steps_refresh(p_store);
      end if;
      perform public.stock_mark(p_store);
    end if;
  elsif p_key = 'customer_note' and p_value in ('true', 'false') then update public.stock_rules set customer_note = p_value::boolean, changed_at = now() where store_code = p_store;
  elsif p_key = 'taken_step' and p_value in ('placed', 'confirmed', 'shipped') then
    update public.stock_rules set taken_step = p_value, taken_proven = true, changed_at = now() where store_code = p_store;
    perform public.stock_follow(p_store); perform public.stock_steps_refresh(p_store);
  else raise exception 'invalid_setting' using errcode = '22023'; end if;
  return public.owner_stock_block(p_store);
end $$;
-- Pieces Taager confirmed for us alone. 0 takes the promise back. Orders from now on count against it; after 30 days it ends by itself.
create function public.owner_stock_lock(p_store text, p_slug text, p_pieces integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_part text; v_n integer;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_pieces is null or p_pieces not between 0 and 5000 then raise exception 'invalid_pieces' using errcode = '22023'; end if;
  select min(i.part), count(*) into v_part, v_n from public.country_listings l join public.brain_listings b on (b.store_code, b.listing_id) = (l.store_code, l.id) cross join lateral public.stock_inside(p_store, array[b.sku]) i where l.store_code = p_store and l.slug = p_slug;
  if v_n is distinct from 1 then raise exception 'one_product_only' using errcode = '22023'; end if;
  update public.stock_counts c set lock_pieces = nullif(p_pieces, 0), lock_at = case when p_pieces > 0 then clock_timestamp() end where c.store_code = p_store and c.sku = v_part;
  if not found then raise exception 'not_on_sale' using errcode = '22023'; end if;
  perform public.stock_steps_refresh(p_store, array[v_part]);
  return public.owner_stock_block(p_store);
end $$;
create function public.owner_stock_block(p_store text default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb := '[]'; s record; v_now timestamptz := clock_timestamp();
begin
  for s in select r.* from public.stock_rules r where (p_store is null or r.store_code = p_store) and public.brain_is_member(r.store_code) order by r.store_code loop
    v := v || jsonb_build_object('store', s.store_code, 'on', s.enabled, 'note', s.customer_note, 'taken', s.taken_step, 'proven', s.taken_proven,
      'read_at', case when s.enabled then (select percentile_disc(0.5) within group (order by c.read_at) from public.stock_counts c where c.store_code = s.store_code) else (select coalesce(b.read_from, b.started_at, b.imported_at) from public.taager_sync_batches b where b.market = s.store_code and b.completed_at is not null order by b.imported_at desc limit 1) end,
      'closed', (select count(*) from public.stock_steps x join public.brain_listings b on (b.store_code, b.sku) = (x.store_code, x.sku) and b.paused is null where x.store_code = s.store_code and x.step = 'closed'),
      'low', (select count(*) from public.stock_steps x join public.brain_listings b on (b.store_code, b.sku) = (x.store_code, x.sku) and b.paused is null where x.store_code = s.store_code and x.step = 'low'),
      'products', coalesce((select jsonb_agg(to_jsonb(q) - 'ord' order by q.ord, q.title) from (
          select l.slug, b.page->>'title' as title, x.step, f.orders_today as today, coalesce(f.rush, false) as fast, x.since, (select min(k.pieces_left / i.n) from public.stock_inside(s.store_code, array[b.sku]) i join public.stock_left(s.store_code, null, v_now) k on k.sku = i.part) as pieces_left,
                 (select c.lock_pieces from public.stock_counts c where (c.store_code, c.sku) = (b.store_code, b.sku)) as locked,
                 case when f.rush then 0 when h.n > 0 and x.step = 'closed' then 1 when h.n > 0 then 2 else 3 end as ord
            from public.brain_listings b join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id) left join public.stock_steps x on (x.store_code, x.sku) = (b.store_code, b.sku)
            left join public.stock_speed(s.store_code, v_now) f on f.slug = l.slug
            left join lateral (select count(*) as n from public.stock_holds z where z.store_code = b.store_code and z.sku = b.sku and z.placed_at > v_now - interval '7 days') h on true
           where s.enabled and b.store_code = s.store_code and b.paused is null and (f.rush or (x.step is not null and h.n > 0) or exists (select 1 from public.stock_counts c where (c.store_code, c.sku) = (b.store_code, b.sku) and c.lock_pieces is not null))
           order by ord, x.since desc limit 12) q), '[]'::jsonb),
      'unfilled', coalesce((select jsonb_agg(public.stock_unfilled_card(u.store_code, u.order_number) order by u.seen_at desc) from (select * from public.stock_unfilled z where z.store_code = s.store_code and z.done_at is null order by z.seen_at desc limit 5) u), '[]'::jsonb));
  end loop;
  if v = '[]'::jsonb then raise exception 'forbidden' using errcode = '42501'; end if;
  return v;
end $$;
create function public.owner_stock_unfilled_done(p_store text, p_order_number text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.stock_unfilled u set done_at = now() where u.store_code = p_store and u.order_number = p_order_number and u.done_at is null; return found;
end $$;

-- Ordering and stock control go together (owner, 30 Dec 2026): a store cannot open while its stock control is off, and stock control cannot go off
-- while the store is open. For every way of writing, not only the owner's buttons. Both sides wait for the same lock, so two switches pressed in the
-- same second cannot pass each other: the second one sees what the first one did.
create function public.stock_control_opening_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('stock_ordering:' || new.code, 0));
  if not exists (select 1 from public.stock_rules r where r.store_code = new.code and r.enabled) then
    raise exception 'stock_control_off' using errcode = '22023', hint = 'Switch stock control on in this store first (owner_stock_set).';
  end if;
  return new;
end $$;
create trigger stock_control_opening_guard before update of checkout_enabled on public.stores for each row when (new.checkout_enabled and not old.checkout_enabled) execute function public.stock_control_opening_guard();
create trigger stock_control_opening_guard_new before insert on public.stores for each row when (new.checkout_enabled) execute function public.stock_control_opening_guard();
create function public.stock_control_closing_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('stock_ordering:' || old.store_code, 0));
  if exists (select 1 from public.stores s where s.code = old.store_code and s.checkout_enabled) then
    raise exception 'ordering_open' using errcode = '22023', hint = 'Stop ordering in this store first (brain_set_checkout).';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger stock_control_closing_guard before update on public.stock_rules for each row when (old.enabled and (not new.enabled or new.store_code <> old.store_code)) execute function public.stock_control_closing_guard();
create trigger stock_control_closing_guard_gone before delete on public.stock_rules for each row when (old.enabled) execute function public.stock_control_closing_guard();
do $$ begin if exists (select 1 from public.stores where checkout_enabled) then raise exception 'a store is open: stock control must be switched on there first'; end if; end $$;

-- Closed to visitors. The order function calls order_begin and order_attempt_open; the owner's page calls its own five.
do $$ declare t text; f record; begin
  foreach t in array array['stock_rules', 'stock_counts', 'stock_parts', 'stock_holds', 'stock_steps', 'stock_unfilled'] loop
    execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
  end loop;
  for f in select p.oid::regprocedure::text as sig, p.proname as name from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'stock\_%' or p.proname like 'owner\_stock\_%' or p.proname in ('order_attempt_open', 'taager_stock_rows', 'taager_stock_finish')) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.name like 'owner\_stock\_%' or f.name in ('taager_stock_rows', 'taager_stock_finish') then execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.name in ('order_attempt_open', 'stock_tick') then execute format('grant execute on function %s to service_role', f.sig); end if;
  end loop;
end $$;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then execute $c$select cron.schedule('yawmiyati-stock', '1-59/2 * * * *', 'select public.stock_tick();')$c$; end if;
end $$;
