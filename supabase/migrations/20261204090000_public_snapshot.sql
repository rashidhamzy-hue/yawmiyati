-- Session 7 (30 Nov 2026): a storefront that does not show "couldn't load".
--
-- What happened: on 30 Nov 07:24 UTC public_catalog and public_product_page were cancelled by the visitors' 3 s limit.
-- Each visitor request recomputed everything: the offer rules four times, every listing's cost six times and the
-- supplier's whole 14-day stock history twice (18,640 buffers for 2 products; 59,000 for a 500-product store).
--
-- What this does:
--   1. public_snapshot / public_snapshot_pages: the finished public answers per store (catalogue rows, product pages,
--      offers, daily offers), computed ONCE by the same rule functions as before and read by visitors with one index
--      lookup. The rules (visibility, never-a-loss, supplier minimum, offer dates) are not re-implemented anywhere.
--   2. A snapshot is rebuilt by the scheduler every minute when something it depends on changed, when a time limit
--      inside it is reached (an offer starts or ends, the store's day ends, the supplier sync turns too old), and at
--      least every 10 minutes. A visitor is served from it only while it is younger than 15 minutes, inside its time
--      limit and no owner or brain change is waiting for a rebuild; otherwise the old live computation answers, exactly
--      as before. So an approval, a hidden product or a switched-off store shows at once.
--   3. taager_stock_velocity reads a small precomputed table instead of the whole history.
--   4. public_read_health: how long the snapshot took, how old it is and the last error, for the owner page.
-- The visitors' 3 s limit is unchanged. Orders are still priced live on the server (yawmiyati-order), never from here.

-- ---------------------------------------------------------------- stock movement, precomputed
create table public.taager_stock_velocity_cache (
  market text not null check (market in ('sa','ae','om','eg','iq')),
  sku text not null,
  per_day numeric not null,
  primary key (market, sku)
);
alter table public.taager_stock_velocity_cache enable row level security;
revoke all on public.taager_stock_velocity_cache from public, anon, authenticated;

alter function public.taager_stock_velocity(text) rename to taager_stock_velocity_live;
revoke all on function public.taager_stock_velocity_live(text) from public, anon, authenticated;

create function public.taager_stock_velocity(p_store text)
returns table(sku text, per_day numeric)
language sql stable security definer set search_path = '' as $$
  select c.sku, c.per_day from public.taager_stock_velocity_cache c where c.market = p_store
$$;
revoke all on function public.taager_stock_velocity(text) from public, anon, authenticated;

-- ---------------------------------------------------------------- the snapshot
create table public.public_snapshot (
  store_code text primary key references public.stores(code),
  built_at timestamptz not null default '-infinity',
  valid_until timestamptz not null default '-infinity',
  build_ms integer,
  products integer not null default 0,
  velocity_at timestamptz,
  catalog jsonb not null default '[]'::jsonb,
  store_offers jsonb,
  daily_offers jsonb,
  last_error text,
  last_error_at timestamptz
);
create table public.public_snapshot_pages (
  store_code text not null references public.stores(code),
  slug text not null,
  listing_id uuid not null,
  title text not null,
  description text not null,
  price_minor text not null,
  currency text not null,
  page jsonb,
  primary key (store_code, slug)
);
-- One row per change that can alter a public answer. Append-only, so a writer never waits for a rebuild; the rebuild
-- deletes only the rows it has seen, so a change committed while it runs is picked up by the next one.
-- soft = a supplier sync wrote (thousands of statements over minutes): visitors keep the prepared answer and the scheduler
-- rebuilds it. Not soft = the owner or the brain changed a listing, an offer or a switch: visitors get the live
-- computation until the rebuild, so such a change shows at once, as it always did.
create table public.public_snapshot_changes (id bigint generated always as identity primary key, at timestamptz not null default now(), soft boolean not null default false);
alter table public.public_snapshot enable row level security;
alter table public.public_snapshot_pages enable row level security;
alter table public.public_snapshot_changes enable row level security;
revoke all on public.public_snapshot, public.public_snapshot_pages, public.public_snapshot_changes from public, anon, authenticated;
insert into public.public_snapshot(store_code) select code from public.stores on conflict do nothing;

create function public.public_snapshot_mark() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.public_snapshot_changes(soft) values (tg_table_name = 'taager_catalog');
  return null;
end $$;
revoke all on function public.public_snapshot_mark() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['stores','brain_listings','country_listings','listing_variants','store_offers','store_daily_offers',
                           'store_commerce_facts','brain_settings','taager_catalog','catalog_release_log'] loop
    execute format('create trigger public_snapshot_mark after insert or update or delete on public.%I for each statement execute function public.public_snapshot_mark()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- the live computation (what visitors got before), whole store at once
alter function public.public_catalog(text, integer, integer) rename to public_catalog_live_page;
revoke all on function public.public_catalog_live_page(text, integer, integer) from public, anon, authenticated;
alter function public.public_product_page(text, text) rename to public_product_page_live_one;
revoke all on function public.public_product_page_live_one(text, text) from public, anon, authenticated;
alter function public.public_store_offers(text) rename to public_store_offers_live;
revoke all on function public.public_store_offers_live(text) from public, anon, authenticated;
alter function public.public_daily_offers(text) rename to public_daily_offers_live;
revoke all on function public.public_daily_offers_live(text) from public, anon, authenticated;

-- Every catalogue row of a store. Same columns and rules as the former public_catalog; each rule set is computed once.
create function public.public_catalog_live(p_store text)
returns table(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text, rank integer, kind text,
              offer boolean, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, free_delivery boolean, delivery_included boolean, is_new boolean, trending boolean)
language sql stable security definer set search_path = '' as $$
 with rel as materialized (select * from public.current_catalog_release(p_store)),
 vel as materialized (select * from public.taager_stock_velocity(p_store)),
 shown as (
  select c.listing_id,c.slug,c.title,c.price_minor,c.currency,b.category,b.media->0->>'id' as image,
   -- The brain's order: its score, lifted by stock movement at the supplier (pieces a day, capped).
   (row_number() over (order by (a.score is null),a.score*(1+least(coalesce(v.per_day,0),20)/20*0.3) desc,c.slug))::integer as rank,
   case when jsonb_array_length(coalesce(b.extras->'bundle','[]'::jsonb))>0 then 'bundle' end as kind
  from rel c
  left join public.brain_listings b on (b.store_code,b.listing_id)=(p_store,c.listing_id)
  left join public.brain_product_analysis a on (a.run_id,a.product_id,a.variation_id)=(b.run_id,b.taager_product_id,b.taager_variant_id) and a.store_code=p_store
  left join vel v on v.sku=b.sku
 ), offered as materialized (
  select distinct o.listing_id from public.store_offer_state(p_store) o where o.kind='quantity' and o.status='approved' and o.problem is null
 ), k as materialized (select * from public.store_listing_perks(p_store))
 select s.listing_id,s.slug,s.title,s.price_minor,s.currency,
  case when s.category is null then '{}'::text[] else array[s.category] end,'owner_approved',s.image,
  s.rank,s.kind,exists(select 1 from offered f where f.listing_id=s.listing_id),
  k.sale_price_minor,k.sale_ends_at,k.was_price_minor,coalesce(k.free_delivery,false),coalesce(k.delivery_included,false),coalesce(k.is_new,false),coalesce(k.trending,false)
 from shown s left join k on k.listing_id=s.listing_id
$$;
revoke all on function public.public_catalog_live(text) from public, anon, authenticated;

-- Every product page of a store. Same object as the former public_product_page.
create function public.public_product_pages_live(p_store text)
returns table(listing_id uuid, slug text, title text, description text, price_minor text, currency text, page jsonb)
language sql stable security definer set search_path = '' as $$
 with rel as materialized (select * from public.current_catalog_release(p_store)),
 k as materialized (select * from public.store_listing_perks(p_store)),
 q as materialized (select o.listing_id, jsonb_agg(jsonb_build_object('quantity',o.quantity,'price_minor',o.price_minor,'free_delivery',o.free_delivery) order by o.quantity) as offers
                      from public.store_quantity_offers(p_store) o group by o.listing_id),
 d as materialized (select * from public.store_daily_live(p_store))
 select c.listing_id, c.slug, c.title, c.description, c.price_minor, c.currency,
   case when b.listing_id is not null then
   jsonb_build_object('listing_id',c.listing_id,'market',p_store,'release','public_approved',
   'category',b.category,'page',b.page,'images',b.media,
   'videos',coalesce(b.extras->'videos','[]'::jsonb),
   'bundle',coalesce(b.extras->'bundle','[]'::jsonb),
   'quantity_offers',coalesce(q.offers,'[]'::jsonb),
   'sale',case when k.sale_price_minor is not null then jsonb_build_object('price_minor',k.sale_price_minor,'ends_at',k.sale_ends_at,'was_price_minor',k.was_price_minor) end,
   'free_delivery',coalesce(k.free_delivery,false),'delivery_included',coalesce(k.delivery_included,false),
   'stock_signal',case when t.detail->'variant'->>'availability'='available_with_low_qty' then 'low' end,
   -- Today's offer on this product, if any (the price itself is already in 'sale' or 'quantity_offers').
   'daily',(select jsonb_build_object('kind',case when x.kind='quantity' then 'quantity' else 'price' end,'quantity',x.quantity,'ends_at',x.ends_at) from d x where x.listing_id=c.listing_id limit 1)) end
 from rel c
 left join public.brain_listings b on (b.store_code,b.listing_id)=(p_store,c.listing_id)
 left join public.taager_catalog t on (t.market,t.sku)=(b.store_code,b.sku)
 left join k on k.listing_id=c.listing_id
 left join q on q.listing_id=c.listing_id
$$;
revoke all on function public.public_product_pages_live(text) from public, anon, authenticated;

-- ---------------------------------------------------------------- rebuild
create function public.public_snapshot_refresh(p_store text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_t0 timestamptz := clock_timestamp(); v_released boolean; v_until timestamptz; v_n integer; v_hist timestamptz; v_vel timestamptz; v_ms integer;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('public_snapshot:' || p_store, 0)) then return jsonb_build_object('store', p_store, 'skipped', 'already running'); end if;
  select catalog_release_enabled into v_released from public.stores where code = p_store;
  if v_released is null then raise exception 'unknown store' using errcode = '22023'; end if;
  insert into public.public_snapshot(store_code) values (p_store) on conflict do nothing;

  if not v_released then
    delete from public.public_snapshot_pages where store_code = p_store;
    update public.public_snapshot set built_at = now(), valid_until = now() + interval '10 minutes', build_ms = 0, products = 0, catalog = '[]'::jsonb, store_offers = null, daily_offers = null
     where store_code = p_store;
    return jsonb_build_object('store', p_store, 'products', 0, 'released', false);
  end if;

  -- Stock movement: recomputed only when the supplier sync wrote new readings.
  select max(observed_at) into v_hist from public.taager_stock_history where market = p_store;
  select velocity_at into v_vel from public.public_snapshot where store_code = p_store;
  if v_hist is not null and (v_vel is null or v_hist > v_vel or v_vel < now() - interval '6 hours') then
    delete from public.taager_stock_velocity_cache where market = p_store;
    insert into public.taager_stock_velocity_cache(market, sku, per_day)
    select p_store, x.sku, x.per_day from public.taager_stock_velocity_live(p_store) x where x.per_day is not null;
    update public.public_snapshot set velocity_at = now() where store_code = p_store;
  end if;

  delete from public.public_snapshot_pages where store_code = p_store;
  insert into public.public_snapshot_pages(store_code, slug, listing_id, title, description, price_minor, currency, page)
  select distinct on (x.slug) p_store, x.slug, x.listing_id, x.title, coalesce(x.description, ''), x.price_minor, x.currency, x.page
  from public.public_product_pages_live(p_store) x order by x.slug, x.listing_id;
  get diagnostics v_n = row_count;

  -- The next moment at which an answer could change by the clock alone.
  select least(
    public.store_day_start(p_store, public.store_day(p_store) + 1),
    (select min(least(case when o.starts_at > now() then o.starts_at end, case when o.ends_at > now() then o.ends_at end)) from public.store_offers o where o.store_code = p_store and o.status = 'approved'),
    (select min(t.synced_at + make_interval(hours => bs.stock_max_age_hours))
       from public.brain_listings b join public.brain_settings bs on bs.store_code = b.store_code
       join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
      where b.store_code = p_store and t.synced_at + make_interval(hours => bs.stock_max_age_hours) > now()),
    now() + interval '10 minutes') into v_until;

  v_ms := (extract(epoch from clock_timestamp() - v_t0) * 1000)::integer;
  update public.public_snapshot s
     set catalog = coalesce((select jsonb_agg(to_jsonb(c) order by c.slug, c.listing_id) from public.public_catalog_live(p_store) c), '[]'::jsonb),
         store_offers = public.public_store_offers_live(p_store),
         daily_offers = public.public_daily_offers_live(p_store),
         built_at = now(), valid_until = v_until, products = v_n, last_error = null
   where s.store_code = p_store;
  v_ms := (extract(epoch from clock_timestamp() - v_t0) * 1000)::integer;
  update public.public_snapshot set build_ms = v_ms where store_code = p_store;
  return jsonb_build_object('store', p_store, 'products', v_n, 'ms', v_ms, 'valid_until', v_until);
end $$;
revoke all on function public.public_snapshot_refresh(text) from public, anon, authenticated;

-- Called by the scheduler every minute: rebuilds what is due, one store at a time, and records a failure instead of hiding it.
create function public.public_snapshot_refresh_due() returns jsonb
language plpgsql security definer set search_path = '' set statement_timeout = '50s' as $$
declare r record; v_out jsonb := '[]'::jsonb; v_ids bigint[]; v_err text; v_failed boolean := false;
begin
  -- Only changes already committed now are counted as handled by this run; one committed while it works waits for the next.
  select array_agg(id) into v_ids from public.public_snapshot_changes;
  for r in select st.code, st.catalog_release_enabled as released, s.built_at, s.valid_until, s.products
             from public.stores st left join public.public_snapshot s on s.store_code = st.code order by st.code loop
    -- A store that is not visible keeps an empty snapshot; nothing to rebuild until it is switched on.
    continue when not r.released and r.products = 0 and r.built_at > '-infinity';
    if r.built_at is null or r.built_at = '-infinity' or now() >= r.valid_until or r.built_at < now() - interval '10 minutes'
       or v_ids is not null or not r.released then
      begin
        v_out := v_out || public.public_snapshot_refresh(r.code);
      exception when others then
        get stacked diagnostics v_err = message_text;
        update public.public_snapshot set last_error = left(v_err, 300), last_error_at = now() where store_code = r.code;
        v_out := v_out || jsonb_build_object('store', r.code, 'error', left(v_err, 300));
        v_failed := true;
      end;
    end if;
  end loop;
  if v_ids is not null and not v_failed then delete from public.public_snapshot_changes where id = any(v_ids); end if;
  return v_out;
end $$;
revoke all on function public.public_snapshot_refresh_due() from public, anon, authenticated;

-- ---------------------------------------------------------------- what visitors call
create function public.public_snapshot_ok(p_store text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.public_snapshot s join public.stores st on st.code = s.store_code
                  where s.store_code = p_store and st.catalog_release_enabled and s.built_at > now() - interval '15 minutes' and now() < s.valid_until)
     and not exists (select 1 from public.public_snapshot_changes c where not c.soft)
$$;
revoke all on function public.public_snapshot_ok(text) from public, anon, authenticated;

create function public.public_catalog(p_store text, p_limit integer default 50, p_offset integer default 0)
returns table(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text, rank integer, kind text,
              offer boolean, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, free_delivery boolean, delivery_included boolean, is_new boolean, trending boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100); v_offset integer := least(greatest(coalesce(p_offset, 0), 0), 10000);
begin
  if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return; end if;
  if public.public_snapshot_ok(p_store) then
    return query
    select x.listing_id, x.slug, x.title, x.price_minor, x.currency, x.approved_category_slugs, x.category_release, x.image, x.rank, x.kind,
           x.offer, x.sale_price_minor, x.sale_ends_at, x.was_price_minor, x.free_delivery, x.delivery_included, x.is_new, x.trending
    from public.public_snapshot s,
         jsonb_to_recordset(s.catalog) as x(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text,
              rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, free_delivery boolean, delivery_included boolean, is_new boolean, trending boolean)
    where s.store_code = p_store order by x.slug, x.listing_id limit v_limit offset v_offset;
  else
    return query select * from public.public_catalog_live(p_store) c order by c.slug, c.listing_id limit v_limit offset v_offset;
  end if;
end $$;

create function public.public_product_page(p_store text, p_slug text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return null; end if;
  if public.public_snapshot_ok(p_store) then
    return (select p.page from public.public_snapshot_pages p where p.store_code = p_store and p.slug = p_slug);
  end if;
  return public.public_product_page_live_one(p_store, p_slug);
end $$;

create function public.public_store_offers(p_store text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return null; end if;
  if public.public_snapshot_ok(p_store) then return (select s.store_offers from public.public_snapshot s where s.store_code = p_store); end if;
  return public.public_store_offers_live(p_store);
end $$;

create function public.public_daily_offers(p_store text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return null; end if;
  if public.public_snapshot_ok(p_store) then return (select s.daily_offers from public.public_snapshot s where s.store_code = p_store); end if;
  return public.public_daily_offers_live(p_store);
end $$;

create or replace function public.public_catalog_detail(p_store text, p_slug text)
returns table(listing_id uuid, slug text, title text, description text, price_minor text, currency text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return; end if;
  if public.public_snapshot_ok(p_store) then
    return query select p.listing_id, p.slug, p.title, p.description, p.price_minor, p.currency from public.public_snapshot_pages p where p.store_code = p_store and p.slug = p_slug;
  else
    return query select * from public.current_catalog_release(p_store) c where c.slug = p_slug limit 1;
  end if;
end $$;

create or replace function public.public_catalog_search(p_store text, p_query text, p_limit integer default 40)
returns table(listing_id uuid, slug text, title text, price_minor text, currency text, relevance integer)
language plpgsql stable security definer set search_path = '' as $$
declare q text; v_snap boolean;
begin
 q:=btrim(coalesce(p_query,''));
 if length(q) not between 2 and 120 or p_limit is null or p_limit not between 1 and 60 then
  raise exception 'Invalid search request';
 end if;
 if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return; end if;
 v_snap := public.public_snapshot_ok(p_store);
 return query
 with rel as (
  select p.listing_id,p.slug,p.title,p.description,p.price_minor,p.currency from public.public_snapshot_pages p where v_snap and p.store_code=p_store
  union all
  select c.listing_id,c.slug,c.title,c.description,c.price_minor,c.currency from public.current_catalog_release(p_store) c where not v_snap
 ), candidates as (
  select c.listing_id,c.slug,c.title,c.description,c.price_minor,c.currency,
   case when lower(c.title)=lower(q) then 100
   when left(lower(c.title),length(q))=lower(q) then 75
   when strpos(lower(c.title),lower(q))>0 then 55
   when strpos(lower(c.description),lower(q))>0 then 25
   else 0 end as score
  from rel c
 )
 select x.listing_id,x.slug,x.title,x.price_minor,x.currency,x.score
 from candidates x where x.score>0 order by x.score desc,x.slug,x.listing_id limit p_limit;
end $$;

revoke all on function public.public_catalog(text, integer, integer), public.public_product_page(text, text), public.public_store_offers(text), public.public_daily_offers(text),
  public.public_catalog_detail(text, text), public.public_catalog_search(text, text, integer) from public;
grant execute on function public.public_catalog(text, integer, integer), public.public_product_page(text, text), public.public_store_offers(text), public.public_daily_offers(text),
  public.public_catalog_detail(text, text), public.public_catalog_search(text, text, integer) to anon, authenticated, service_role;

-- The server's own callers (order pricing, the rebuild) keep the live computation.
grant execute on function public.public_catalog_live(text), public.public_product_pages_live(text), public.public_product_page_live_one(text, text),
  public.public_store_offers_live(text), public.public_daily_offers_live(text), public.public_snapshot_refresh(text), public.public_snapshot_refresh_due(),
  public.taager_stock_velocity(text), public.taager_stock_velocity_live(text) to service_role;

-- ---------------------------------------------------------------- health, for the owner page
create function public.public_read_health(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('built_at', s.built_at, 'age_seconds', case when s.built_at > '-infinity' then round(extract(epoch from now() - s.built_at)) end,
           'build_ms', s.build_ms, 'products', s.products, 'serving', case when public.public_snapshot_ok(p_store) then 'prepared' else 'live' end,
           'last_error', s.last_error, 'last_error_at', s.last_error_at,
           'ok', (not st.catalog_release_enabled) or (public.public_snapshot_ok(p_store) and coalesce(s.build_ms, 0) < 8000 and (s.last_error_at is null or s.last_error_at < now() - interval '30 minutes')))
    from public.public_snapshot s join public.stores st on st.code = s.store_code where s.store_code = p_store
$$;
revoke all on function public.public_read_health(text) from public, anon, authenticated;
grant execute on function public.public_read_health(text) to service_role;

-- First build, then the scheduler (its code is this migration, so it may start now).
select public.public_snapshot_refresh_due();
select cron.schedule('yawmiyati-public-snapshot', '* * * * *', 'select public.public_snapshot_refresh_due();');
