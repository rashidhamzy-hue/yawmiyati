-- Three facts in the public row of a product, and the old switch "delivery inside the prices" is gone (session M2, 1 Jan 2027).
--   from_quantity, from_price_minor  the smallest quantity price of the product («قطعتان بـ 179 ر.س»)
--   pieces                           how many pieces a ready set holds
--   first_seen                       the day the supplier's list first showed the product. Empty for what was already there on the very first
--                                    reading of that list: nobody knows when those arrived.
-- The public copy leaves out what is empty or "no" (jsonb_strip_nulls, and the four yes/no fields only when yes), so it is smaller than before.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

drop function public.public_catalog(text, integer, integer);
drop function public.public_catalog_live(text);
create FUNCTION public.public_catalog_live(p_store text)
 RETURNS TABLE(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text, rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamp with time zone, was_price_minor bigint, is_new boolean, trending boolean, not_featured boolean, from_quantity integer, from_price_minor bigint, pieces integer, first_seen date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 with first_day as materialized (select min(t.first_seen_at)::date as day from public.taager_catalog t where t.market=p_store),
 rel as materialized (select * from public.current_catalog_release(p_store)),
 vel as materialized (select * from public.taager_stock_velocity(p_store)),
 shown as (
  select c.listing_id,c.slug,c.title,c.price_minor,c.currency,b.category,b.media->0->>'id' as image,
   -- The brain's order: its score, lifted by stock movement at the supplier (pieces a day, capped).
   (row_number() over (order by exists(select 1 from public.product_standing d where d.store_code=p_store and d.listing_id=b.listing_id and d.last),(coalesce(a.content->'pictures'->>'main_ok','true')='false'),(a.score is null),a.score*(1+least(coalesce(v.per_day,0),20)/20*0.3) desc,c.slug))::integer as rank,
   case when public.bundle_kinds(b.extras->'bundle')>=2 then 'bundle' end as kind,b.extras->'bundle' as inside,b.sku, coalesce(b.not_featured,false) as not_featured
  from rel c
  left join public.brain_listings b on (b.store_code,b.listing_id)=(p_store,c.listing_id)
  left join public.brain_product_analysis a on (a.run_id,a.product_id,a.variation_id)=(b.run_id,b.taager_product_id,b.taager_variant_id) and a.store_code=p_store
  left join vel v on v.sku=b.sku
 ), offered as materialized (
  select distinct on (o.listing_id) o.listing_id,o.quantity,o.price_minor from public.store_quantity_offers(p_store) o order by o.listing_id,o.quantity
 ), k as materialized (select * from public.store_listing_perks(p_store)),
 col as materialized (select r.listing_id from public.store_colour_rows(p_store) r where r.head_listing_id <> r.listing_id)
 select s.listing_id,s.slug,s.title,s.price_minor,s.currency,
  case when s.category is null then '{}'::text[] else array[s.category] end,'owner_approved',s.image,
  s.rank,s.kind,f.listing_id is not null,
  k.sale_price_minor,k.sale_ends_at,k.was_price_minor,coalesce(k.is_new,false),coalesce(k.trending,false),s.not_featured,
  f.quantity,f.price_minor,
  case when s.kind='bundle' then (select sum(greatest(1,coalesce((i->>'quantity')::integer,1)))::integer from jsonb_array_elements(s.inside) i) end,
  case when t.first_seen_at::date > (select d.day from first_day d) then t.first_seen_at::date end
 from shown s left join k on k.listing_id=s.listing_id left join offered f on f.listing_id=s.listing_id left join public.taager_catalog t on (t.market,t.sku)=(p_store,s.sku)
 where s.listing_id not in (select col.listing_id from col)
$function$;
create FUNCTION public.public_catalog(p_store text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS TABLE(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text, rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamp with time zone, was_price_minor bigint, is_new boolean, trending boolean, not_featured boolean, from_quantity integer, from_price_minor bigint, pieces integer, first_seen date)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100); v_offset integer := least(greatest(coalesce(p_offset, 0), 0), 10000);
begin
  if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return; end if;
  if public.public_snapshot_ok(p_store) then
    return query
    select x.listing_id, x.slug, x.title, x.price_minor, x.currency, x.approved_category_slugs, x.category_release, x.image, x.rank, x.kind,
           coalesce(x.offer, false), x.sale_price_minor, x.sale_ends_at, x.was_price_minor, coalesce(x.is_new, false), coalesce(x.trending, false), coalesce(x.not_featured, false),
           x.from_quantity, x.from_price_minor, x.pieces, x.first_seen
    from public.public_snapshot s,
         jsonb_to_recordset(s.catalog) as x(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text,
              rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, is_new boolean, trending boolean, not_featured boolean, from_quantity integer, from_price_minor bigint, pieces integer, first_seen date)
    where s.store_code = p_store order by x.slug, x.listing_id limit v_limit offset v_offset;
  elsif public.public_snapshot_held(p_store) then
    return query
    with o as materialized (select * from public.public_snapshot_overlay(p_store))
    select x.listing_id, x.slug, x.title, o.price_minor, x.currency, x.approved_category_slugs, x.category_release, x.image, x.rank, x.kind,
           coalesce(x.offer, false) and o.same_price,
           case when o.same_price then x.sale_price_minor end, case when o.same_price then x.sale_ends_at end, case when o.same_price then x.was_price_minor end,
           coalesce(x.is_new, false), coalesce(x.trending, false), coalesce(x.not_featured, false),
           case when o.same_price then x.from_quantity end, case when o.same_price then x.from_price_minor end, x.pieces, x.first_seen
    from public.public_snapshot s,
         jsonb_to_recordset(s.catalog) as x(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text,
              rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, is_new boolean, trending boolean, not_featured boolean, from_quantity integer, from_price_minor bigint, pieces integer, first_seen date)
    join o on o.listing_id = x.listing_id
    where s.store_code = p_store order by x.slug, x.listing_id limit v_limit offset v_offset;
  else
    return query select * from public.public_catalog_live(p_store) c order by c.slug, c.listing_id limit v_limit offset v_offset;
  end if;
end $function$;
revoke all on function public.public_catalog_live(text), public.public_catalog(text, integer, integer) from public, anon, authenticated;
grant execute on function public.public_catalog_live(text) to service_role;
grant execute on function public.public_catalog(text, integer, integer) to anon, authenticated, service_role;
select pg_temp.swap('public.public_snapshot_refresh(text)', 'jsonb_agg(to_jsonb(c) order by c.slug, c.listing_id)',
  $n$jsonb_agg(jsonb_strip_nulls(to_jsonb(c) || jsonb_build_object('offer', case when c.offer then true end, 'is_new', case when c.is_new then true end, 'trending', case when c.trending then true end, 'not_featured', case when c.not_featured then true end)) order by c.slug, c.listing_id)$n$);

-- ---- "delivery inside the prices": never used in any store; the fee is always one line of its own (owner, 1 Jan 2027).
select pg_temp.swap('public.store_offer_state_compute(text)', ' and not x.delivery_in_prices limit 1', ' limit 1');
select pg_temp.swap('public.store_offer_state_compute(text)', $o$case when f.delivery_in_prices then 'delivery_is_in_the_prices'
                  when th.margin_bps is null$o$, 'case when th.margin_bps is null');
create or replace function public.store_offer_share_bps(p_store text) returns integer language sql stable security definer set search_path = '' as $$
  select 1250 from public.store_commerce_facts f where f.store_code = p_store
$$;
select pg_temp.swap('public.brain_ladder_night(text,boolean,uuid[])', $o$  update public.store_commerce_facts set delivery_in_prices = p_on where store_code = p_store and delivery_in_prices is distinct from p_on;
$o$, '');
select pg_temp.swap('public.product_facts(text)', $o$  ), dlv as (
    select distinct o.listing_id from public.store_offers o where o.store_code = p_store and o.kind = 'delivery_included' and o.status = 'approved'
$o$, '');
select pg_temp.swap('public.product_facts(text)', $o$'delivery_included', case when dlv.listing_id is not null then true end, $o$, '');
select pg_temp.swap('public.product_facts(text)', 'left join dlv on dlv.listing_id = st.listing_id ', '');
drop function pg_temp.swap(text, text, text);
alter table public.store_commerce_facts drop column delivery_in_prices;
comment on function public.brain_ladder_night(text, boolean, uuid[]) is 'Takes old quantity prices off. p_on is not used any more (1 Jan 2027).';
