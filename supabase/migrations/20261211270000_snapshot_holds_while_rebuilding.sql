-- 5 Dec 2026: the prepared catalogue holds while it is rebuilt.
-- Until now any price, offer or publication change sent every visitor read to the full live computation until the
-- minute job rebuilt the snapshot. On staging with 143 Saudi products that computation takes 4.3 s for the catalogue
-- and 2.8 s for one product page, so a visitor whose Worker had no copy got no answer (the Worker gives up after
-- 3.5 s): 3 failed reads in 24 hours, each just after the brain changed offers.
--
-- Now, for up to 5 minutes after a change, visitors still read the snapshot, checked against one cheap live read of
-- what is released (current_catalog_release, ~0.1 s):
--   * a product no longer released is not shown, at once;
--   * a product's price is the live price, at once;
--   * when a product's price differs from the snapshot, its offer claims (sale and was-price, deals, free delivery,
--     delivery included, today's offer, the sets it is in) are left out until the rebuild, never shown wrong.
-- A product newly released appears at the rebuild (within about a minute). If the snapshot stays dirty for more than
-- 5 minutes (a failing rebuild), reads fall back to the live computation as before. Orders are always priced live.
--
-- Also: store_listing_perks computed the day's offers twice; it now computes them once.

-- The snapshot is recent enough to be read at all (the first half of public_snapshot_ok).
create or replace function public.public_snapshot_fresh(p_store text) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.public_snapshot s join public.stores st on st.code = s.store_code
                  where s.store_code = p_store and st.catalog_release_enabled and s.built_at > now() - interval '15 minutes' and now() < s.valid_until)
$$;
revoke all on function public.public_snapshot_fresh(text) from public, anon, authenticated;

-- Fresh, built while the store was shown (a snapshot built while it was hidden is empty), with changes waiting for
-- the rebuild, none of them older than 5 minutes.
create or replace function public.public_snapshot_held(p_store text) returns boolean
language sql stable security definer set search_path to '' as $$
  select public.public_snapshot_fresh(p_store)
     and exists (select 1 from public.public_snapshot s where s.store_code = p_store and s.products > 0)
     and exists (select 1 from public.public_snapshot_changes c where not c.soft)
     and not exists (select 1 from public.public_snapshot_changes c where not c.soft and c.at < now() - interval '5 minutes')
$$;
revoke all on function public.public_snapshot_held(text) from public, anon, authenticated;

-- What is released now, beside the snapshot's price: the overlay for a held snapshot.
create or replace function public.public_snapshot_overlay(p_store text)
returns table(listing_id uuid, slug text, price_minor text, same_price boolean)
language sql stable security definer set search_path to '' as $$
  select r.listing_id, r.slug, r.price_minor, (p.price_minor is not distinct from r.price_minor)
    from public.current_catalog_release(p_store) r
    left join public.public_snapshot_pages p on (p.store_code, p.listing_id) = (p_store, r.listing_id)
$$;
revoke all on function public.public_snapshot_overlay(text) from public, anon, authenticated;

create or replace function public.public_catalog(p_store text, p_limit integer default 50, p_offset integer default 0)
 returns table(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text, rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamp with time zone, was_price_minor bigint, free_delivery boolean, delivery_included boolean, is_new boolean, trending boolean)
 language plpgsql stable security definer set search_path to ''
as $function$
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
  elsif public.public_snapshot_held(p_store) then
    return query
    with o as materialized (select * from public.public_snapshot_overlay(p_store))
    select x.listing_id, x.slug, x.title, o.price_minor, x.currency, x.approved_category_slugs, x.category_release, x.image, x.rank, x.kind,
           x.offer and o.same_price,
           case when o.same_price then x.sale_price_minor end, case when o.same_price then x.sale_ends_at end, case when o.same_price then x.was_price_minor end,
           x.free_delivery and o.same_price, x.delivery_included and o.same_price, x.is_new, x.trending
    from public.public_snapshot s,
         jsonb_to_recordset(s.catalog) as x(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text,
              rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, free_delivery boolean, delivery_included boolean, is_new boolean, trending boolean)
    join o on o.listing_id = x.listing_id
    where s.store_code = p_store order by x.slug, x.listing_id limit v_limit offset v_offset;
  else
    return query select * from public.public_catalog_live(p_store) c order by c.slug, c.listing_id limit v_limit offset v_offset;
  end if;
end $function$;

create or replace function public.public_product_page(p_store text, p_slug text) returns jsonb
language plpgsql stable security definer set search_path to '' as $function$
declare v_page jsonb; v_same boolean;
begin
  if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return null; end if;
  if public.public_snapshot_ok(p_store) then
    return (select p.page from public.public_snapshot_pages p where p.store_code = p_store and p.slug = p_slug);
  end if;
  if public.public_snapshot_held(p_store) then
    select p.page, o.same_price into v_page, v_same
      from public.public_snapshot_pages p join public.public_snapshot_overlay(p_store) o on o.listing_id = p.listing_id
     where p.store_code = p_store and p.slug = p_slug;
    if v_page is null or v_same then return v_page; end if;
    return v_page || jsonb_build_object('sale', null, 'quantity_offers', '[]'::jsonb, 'daily', null, 'free_delivery', false, 'delivery_included', false);
  end if;
  return public.public_product_page_live_one(p_store, p_slug);
end $function$;

create or replace function public.public_store_offers(p_store text) returns jsonb
language plpgsql stable security definer set search_path to '' as $function$
declare v jsonb;
begin
  if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return null; end if;
  if public.public_snapshot_ok(p_store) then return (select s.store_offers from public.public_snapshot s where s.store_code = p_store); end if;
  if public.public_snapshot_held(p_store) then
    select s.store_offers into v from public.public_snapshot s where s.store_code = p_store;
    if v is null then return null; end if;
    return (with o as materialized (select o.listing_id from public.public_snapshot_overlay(p_store) o where o.same_price)
      select v || jsonb_build_object(
        -- A set shows only while every piece in it is still released at its snapshot price.
        'bundles', coalesce((select jsonb_agg(b order by n) from jsonb_array_elements(coalesce(v->'bundles', '[]'::jsonb)) with ordinality as e(b, n)
                    where not exists (select 1 from jsonb_array_elements(coalesce(b->'items', '[]'::jsonb)) i
                                       where (i->>'listing_id')::uuid not in (select o.listing_id from o))), '[]'::jsonb),
        'delivery_included', coalesce((select jsonb_agg(d order by n) from jsonb_array_elements(coalesce(v->'delivery_included', '[]'::jsonb)) with ordinality as e(d, n)
                    where (d #>> '{}')::uuid in (select o.listing_id from o)), '[]'::jsonb)));
  end if;
  return public.public_store_offers_live(p_store);
end $function$;

create or replace function public.public_daily_offers(p_store text) returns jsonb
language plpgsql stable security definer set search_path to '' as $function$
declare v jsonb;
begin
  if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return null; end if;
  if public.public_snapshot_ok(p_store) then return (select s.daily_offers from public.public_snapshot s where s.store_code = p_store); end if;
  if public.public_snapshot_held(p_store) then
    select s.daily_offers into v from public.public_snapshot s where s.store_code = p_store;
    if v is null or jsonb_typeof(v->'offers') is distinct from 'array' then return v; end if;
    return v || jsonb_build_object('offers', coalesce((select jsonb_agg(x order by n) from jsonb_array_elements(v->'offers') with ordinality as e(x, n)
              where (x->>'listing_id')::uuid in (select o.listing_id from public.public_snapshot_overlay(p_store) o where o.same_price)), '[]'::jsonb));
  end if;
  return public.public_daily_offers_live(p_store);
end $function$;

-- The owner's health line says when visitors are reading a held snapshot.
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.public_read_health(text)'::regprocedure);
  n := replace(d, $a$'serving', case when public.public_snapshot_ok(p_store) then 'prepared' else 'live' end$a$,
                  $a$'serving', case when public.public_snapshot_ok(p_store) then 'prepared' when public.public_snapshot_held(p_store) then 'held' else 'live' end$a$);
  if n = d then raise exception 'public_read_health patch did not apply'; end if;
  execute n;

  -- The day's offers once, not twice.
  d := pg_get_functiondef('public.store_listing_perks(text)'::regprocedure);
  n := replace(d, $a$  d as (select * from public.store_daily_live(p_store) x where x.quantity = 1 and x.kind <> 'free_delivery'),
  fd as (select x.listing_id from public.store_daily_live(p_store) x where x.kind = 'free_delivery'),$a$,
                  $a$  dl as materialized (select * from public.store_daily_live(p_store)),
  d as (select * from dl x where x.quantity = 1 and x.kind <> 'free_delivery'),
  fd as (select x.listing_id from dl x where x.kind = 'free_delivery'),$a$);
  if n = d then raise exception 'store_listing_perks patch did not apply'; end if;
  execute n;
end $patch$;
