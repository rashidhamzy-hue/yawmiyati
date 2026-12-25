-- Session 22 (owner, 25 Dec 2026): products that are sold but never promoted, and publishing prepared pages without a build.
-- 1. brain_listings.not_featured. The public catalogue emits `not_featured: true` (the key src/lib/store/featured.ts reads);
--    daily offers, standing deals and ready sets are never proposed for such a product; the nightly re-price keeps its price
--    while it earns the floor inside Taager's limits; the store check judges it on the outer margin limits (5% to 70%).
-- 2. brain_publish_prepared(store, items): pages, prices and pictures prepared in a session become a finished build and go through
--    the store's own publish (brain_claude_publish) with the look-alike hold, all inside the database (no egress, no AI).
-- Function bodies below are the live ones with only the lines named above changed.
alter table public.brain_listings add column if not exists not_featured boolean not null default false;
comment on column public.brain_listings.not_featured is 'Owner, 25 Dec 2026: sold normally, never promoted (home page, daily offers, curated shelves, best lists, ads).';

drop function public.public_catalog(text, integer, integer);
drop function public.public_catalog_live(text);
CREATE OR REPLACE FUNCTION public.public_catalog_live(p_store text)
 RETURNS TABLE(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text, rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamp with time zone, was_price_minor bigint, free_delivery boolean, delivery_included boolean, is_new boolean, trending boolean, not_featured boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 with rel as materialized (select * from public.current_catalog_release(p_store)),
 vel as materialized (select * from public.taager_stock_velocity(p_store)),
 shown as (
  select c.listing_id,c.slug,c.title,c.price_minor,c.currency,b.category,b.media->0->>'id' as image,
   -- The brain's order: its score, lifted by stock movement at the supplier (pieces a day, capped).
   (row_number() over (order by (coalesce(a.content->'pictures'->>'main_ok','true')='false'),(a.score is null),a.score*(1+least(coalesce(v.per_day,0),20)/20*0.3) desc,c.slug))::integer as rank,
   case when public.bundle_kinds(b.extras->'bundle')>=2 then 'bundle' end as kind, coalesce(b.not_featured,false) as not_featured
  from rel c
  left join public.brain_listings b on (b.store_code,b.listing_id)=(p_store,c.listing_id)
  left join public.brain_product_analysis a on (a.run_id,a.product_id,a.variation_id)=(b.run_id,b.taager_product_id,b.taager_variant_id) and a.store_code=p_store
  left join vel v on v.sku=b.sku
 ), offered as materialized (
  select distinct o.listing_id from public.store_quantity_offers(p_store) o
 ), k as materialized (select * from public.store_listing_perks(p_store)),
 col as materialized (select r.listing_id from public.store_colour_rows(p_store) r where r.head_listing_id <> r.listing_id)
 select s.listing_id,s.slug,s.title,s.price_minor,s.currency,
  case when s.category is null then '{}'::text[] else array[s.category] end,'owner_approved',s.image,
  s.rank,s.kind,exists(select 1 from offered f where f.listing_id=s.listing_id),
  k.sale_price_minor,k.sale_ends_at,k.was_price_minor,coalesce(k.free_delivery,false),coalesce(k.delivery_included,false),coalesce(k.is_new,false),coalesce(k.trending,false),s.not_featured
 from shown s left join k on k.listing_id=s.listing_id
 where s.listing_id not in (select col.listing_id from col)
$function$;
revoke all on function public.public_catalog_live(text) from public, anon, authenticated;
grant execute on function public.public_catalog_live(text) to service_role;
CREATE OR REPLACE FUNCTION public.public_catalog(p_store text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS TABLE(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text, rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamp with time zone, was_price_minor bigint, free_delivery boolean, delivery_included boolean, is_new boolean, trending boolean, not_featured boolean)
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
           x.offer, x.sale_price_minor, x.sale_ends_at, x.was_price_minor, x.free_delivery, x.delivery_included, x.is_new, x.trending, coalesce(x.not_featured, false)
    from public.public_snapshot s,
         jsonb_to_recordset(s.catalog) as x(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text,
              rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, free_delivery boolean, delivery_included boolean, is_new boolean, trending boolean, not_featured boolean)
    where s.store_code = p_store order by x.slug, x.listing_id limit v_limit offset v_offset;
  elsif public.public_snapshot_held(p_store) then
    return query
    with o as materialized (select * from public.public_snapshot_overlay(p_store))
    select x.listing_id, x.slug, x.title, o.price_minor, x.currency, x.approved_category_slugs, x.category_release, x.image, x.rank, x.kind,
           x.offer and o.same_price,
           case when o.same_price then x.sale_price_minor end, case when o.same_price then x.sale_ends_at end, case when o.same_price then x.was_price_minor end,
           x.free_delivery and o.same_price, x.delivery_included and o.same_price, x.is_new, x.trending, coalesce(x.not_featured, false)
    from public.public_snapshot s,
         jsonb_to_recordset(s.catalog) as x(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text,
              rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, free_delivery boolean, delivery_included boolean, is_new boolean, trending boolean, not_featured boolean)
    join o on o.listing_id = x.listing_id
    where s.store_code = p_store order by x.slug, x.listing_id limit v_limit offset v_offset;
  else
    return query select * from public.public_catalog_live(p_store) c order by c.slug, c.listing_id limit v_limit offset v_offset;
  end if;
end $function$;
revoke all on function public.public_catalog(text, integer, integer) from public;
grant execute on function public.public_catalog(text, integer, integer) to anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.public_snapshot_mark_brain_listings()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Per store: soft when every changed row of that store changed only its page text or notes.
  insert into public.public_snapshot_changes(soft, store_code)
  select not bool_or(o.listing_id is null
           or (o.price_minor, o.pricing, o.price_since, o.paused, o.published_at, o.published_by, o.sku, o.variant_id,
               o.taager_product_id, o.taager_variant_id, o.category, o.not_featured)
              is distinct from
              (n.price_minor, n.pricing, n.price_since, n.paused, n.published_at, n.published_by, n.sku, n.variant_id,
               n.taager_product_id, n.taager_variant_id, n.category, n.not_featured)), n.store_code
    from new_rows n left join old_rows o on (o.store_code, o.listing_id) = (n.store_code, n.listing_id)
   group by n.store_code;
  return null;
end $function$;

CREATE OR REPLACE FUNCTION public.brain_daily_offer_inputs(p_store text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
                'margin_floor_minor', f.margin_floor_minor, 'margin_min_bps', f.margin_min_bps, 'undelivered_cost_minor', f.undelivered_cost_minor, 'time_zone', f.time_zone, 'delivery_fee_minor', f.delivery_fee_minor) from f),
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
        'price_since', c.price_since, 'last_offered', (select max(p.offer_day) from public.store_daily_offers p where p.store_code = p_store and p.listing_id = c.listing_id and p.status = 'approved')) order by c.slug)
      from public.store_listing_costs(p_store) c left join v on v.sku = c.sku where c.visible and c.cost_minor is not null and c.listing_id not in (select nf.listing_id from public.brain_listings nf where nf.store_code = p_store and nf.not_featured)), '[]'::jsonb))
$function$;

CREATE OR REPLACE FUNCTION public.brain_daily_offer_inputs_day(p_store text, p_day date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with f as (select * from public.store_commerce_facts where store_code = p_store),
  st as (select * from public.store_offer_state(p_store) o where o.status = 'approved' and o.problem is null),
  v as (select * from public.taager_stock_velocity(p_store))
  select jsonb_build_object(
    'today', public.store_day(p_store),
    -- The day the brain proposes for (tomorrow in the market) and the day it measures (yesterday), as exact instants.
    'target', jsonb_build_object('day', p_day, 'starts_at', public.store_day_start(p_store, p_day),
                                 'ends_at', public.store_day_start(p_store, p_day + 1)),
    'yesterday', jsonb_build_object('day', public.store_day(p_store) - 1, 'starts_at', public.store_day_start(p_store, public.store_day(p_store) - 1),
                                    'ends_at', public.store_day_start(p_store, public.store_day(p_store)),
                                    'slugs', coalesce((select jsonb_agg(l.slug) from public.store_daily_offers o join public.country_listings l on l.id = o.listing_id
                                                        where o.store_code = p_store and o.offer_day = public.store_day(p_store) - 1 and o.status = 'approved'), '[]'::jsonb)),
    'facts', (select jsonb_build_object('vat_added_profit_bps', f.vat_added_profit_bps, 'taager_discounts_proven', f.taager_discounts_proven,
                'margin_floor_minor', f.margin_floor_minor, 'margin_min_bps', f.margin_min_bps, 'undelivered_cost_minor', f.undelivered_cost_minor, 'time_zone', f.time_zone, 'delivery_fee_minor', f.delivery_fee_minor) from f),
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
        'price_since', c.price_since, 'last_offered', (select max(p.offer_day) from public.store_daily_offers p where p.store_code = p_store and p.listing_id = c.listing_id and p.status = 'approved')) order by c.slug)
      from public.store_listing_costs(p_store) c left join v on v.sku = c.sku where c.visible and c.cost_minor is not null and c.listing_id not in (select nf.listing_id from public.brain_listings nf where nf.store_code = p_store and nf.not_featured)), '[]'::jsonb))
$function$;

CREATE OR REPLACE FUNCTION public.brain_offer_inputs_core(p_store text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  return jsonb_build_object(
    'facts', (select to_jsonb(f) - 'store_code' from public.store_commerce_facts f where f.store_code = p_store),
    'listings', coalesce((with pk as materialized (select * from public.store_listing_families(p_store))
      select jsonb_agg(jsonb_build_object('listing_id', c.listing_id, 'slug', c.slug, 'title', c.title, 'category', c.category,
        'price_minor', c.price_minor, 'cost_minor', c.cost_minor, 'floor_minor', c.floor_minor, 'image', c.image, 'is_bundle', c.is_bundle,
        'rank', c.rank, 'quantity_offers', c.quantity_offers, 'tiers', c.tiers, 'addon_cost_minor', (c.addon->>'cost_minor')::bigint,
        'sale', c.sale, 'positioning', c.positioning,
        'priced_with_delivery', coalesce((c.pricing->>'delivery_included')::boolean, false),
        'band_exception', c.pricing->'band_exception'->>'reason',
        'packs', coalesce((select jsonb_agg(jsonb_build_object('quantity', p.quantity, 'price_minor', p.price_minor) order by p.quantity)
                             from pk p where p.head_listing_id = c.listing_id and p.price_minor < p.quantity * c.price_minor), '[]'::jsonb)) order by c.rank)
      from (select x.*, row_number() over (order by (x.score is null), x.score desc, x.slug) as rank,
                   coalesce(b.pricing, a.decision) as pricing
            from public.store_listing_costs(p_store) x
            join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, x.listing_id)
            left join public.brain_product_analysis a
              on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id)
            where x.visible and x.cost_minor is not null and not b.not_featured) c), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.public_daily_offers_live(p_store text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with live as (select l.* from public.store_daily_live(p_store) l where l.listing_id not in (select nf.listing_id from public.brain_listings nf where nf.store_code = p_store and nf.not_featured))
  select jsonb_build_object('market', p_store, 'release', 'owner_approved', 'day', public.store_day(p_store),
           'weekday', extract(dow from public.store_day(p_store))::integer,
           'starts_at', (select min(l.starts_at) from live l), 'ends_at', (select min(l.ends_at) from live l),
           'offers', (select jsonb_agg(jsonb_build_object('id', l.id, 'kind', case l.kind when 'quantity' then 'quantity' when 'free_delivery' then 'delivery' else 'price' end, 'listing_id', l.listing_id, 'slug', l.slug, 'title', l.title, 'image', l.image,
                               'category', l.category, 'quantity', l.quantity, 'price_minor', l.price_minor, 'regular_minor', l.regular_minor,
                               'was_price_minor', l.was_price_minor) order by l.position, l.slug) from live l))
   where exists (select 1 from public.stores s where s.code = p_store and s.catalog_release_enabled) and exists (select 1 from live)
$function$;

CREATE OR REPLACE FUNCTION public.brain_daily_listings(p_store text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('listing_id', st.listing_id, 'sku', st.sku, 'slug', st.slug, 'title', st.title, 'category', st.category, 'image', st.image,
      'price_minor', st.price_minor, 'hidden_reason', st.hidden_reason,
      'cost_minor', public.taager_minor(t.financials->'originalPrice', s.minor_digits), 'floor_minor', public.taager_minor(t.financials->'price', s.minor_digits),
      'pricing', coalesce(b.pricing, a.decision, '{}'::jsonb), 'has_video', jsonb_array_length(coalesce(b.extras->'videos', '[]'::jsonb)) > 0,
      'published_at', b.published_at, 'not_featured', b.not_featured, 'synced_at', t.synced_at) order by st.slug), '[]'::jsonb)
    from public.brain_listing_state(p_store) st
    join public.stores s on s.code = p_store
    join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, st.listing_id)
    left join public.taager_catalog t on (t.market, t.sku) = (p_store, st.sku)
    left join public.brain_product_analysis a
      on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id)
$function$;

CREATE OR REPLACE FUNCTION public.price_audit_input_core(p_store text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with s as (select minor_digits from public.stores where code = p_store),
  c as materialized (select * from public.store_listing_costs(p_store) where visible),
  st as materialized (select * from public.store_offer_state(p_store) where status = 'approved'),
  di as (select listing_id from st where kind = 'delivery_included' and problem is null)
  select jsonb_build_object(
    'delivery_rate_bps', (select bs.delivery_rate_bps from public.brain_settings bs where bs.store_code = p_store),
    'listings', coalesce((select jsonb_agg(jsonb_build_object(
        'listing_id', c.listing_id, 'sku', c.sku, 'slug', c.slug, 'title', c.title, 'category', c.category,
        'price_minor', c.price_minor, 'cost_minor', c.cost_minor, 'floor_minor', c.floor_minor,
        'max_minor', public.taager_minor(coalesce(t.financials->'pricingRange'->'max', t.financials->'maxPrice'), s.minor_digits),
        'tiers', case when jsonb_typeof(c.tiers) = 'array' then c.tiers else '[]'::jsonb end, 'is_bundle', coalesce(c.is_bundle, false),
        'delivery_included', c.listing_id in (select di.listing_id from di),
        'priced_with_delivery', coalesce((coalesce(b.pricing, a.decision)->>'delivery_included')::boolean, false),
        'band_exception', jsonb_typeof(coalesce(b.pricing, a.decision)->'band_exception') = 'object',
        'price_since', c.price_since, 'not_featured', b.not_featured, 'synced_at', t.synced_at) order by c.sku)
      from c cross join s
      join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, c.listing_id)
      left join public.taager_catalog t on (t.market, t.sku) = (p_store, c.sku)
      left join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id)), '[]'::jsonb),
    'offers', coalesce((select jsonb_agg(jsonb_build_object('id', st.id, 'kind', st.kind, 'listing_id', st.listing_id, 'quantity', st.quantity, 'price_minor', st.price_minor, 'title', st.title,
        'problem', st.problem, 'separate_minor', st.separate_minor, 'profit_full_minor', st.profit_full_minor, 'was_price_minor', st.was_price_minor, 'ends_at', st.ends_at,
        'items', case when st.kind = 'bundle' then st.items end))
      from st where st.kind <> 'free_delivery' and coalesce(st.problem, '') not in ('product_not_shown', 'piece_not_shown', 'not_started', 'ended')
        and (st.listing_id is null or st.listing_id in (select c.listing_id from c))), '[]'::jsonb),
    'daily_offers', coalesce((select jsonb_agg(jsonb_build_object('listing_id', o.listing_id, 'kind', o.kind, 'quantity', o.quantity, 'price_minor', o.price_minor, 'offer_day', o.offer_day,
        'regular_minor', nullif(o.meta->>'regular_minor', '')::bigint, 'starts_at', public.store_day_start(p_store, o.offer_day), 'was_price_minor', w.was_price_minor))
      from public.store_daily_offers o
      left join public.store_daily_offer_state(p_store, public.store_day(p_store), public.store_day(p_store) + 7) w on w.id = o.id
     where o.store_code = p_store and o.status = 'approved' and o.offer_day >= public.store_day(p_store) and w.id is not null and w.problem is null
        and o.listing_id in (select c.listing_id from c)), '[]'::jsonb),
    'evidence', coalesce((select jsonb_agg(jsonb_build_object('sku', e.sku, 'retailer', e.retailer, 'url', e.url, 'price_minor', e.price_minor, 'delivery_minor', e.delivery_minor,
        'match', e.match, 'confidence', e.confidence, 'credible', e.credible, 'source', e.source, 'seen_at', e.seen_at))
      from public.market_price_evidence e where e.store_code = p_store and e.sku in (select c.sku from c)), '[]'::jsonb))
$function$;

CREATE OR REPLACE FUNCTION public.store_check_core(p_store text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with f as (select * from public.store_commerce_facts where store_code = p_store),
  st as (select * from public.brain_listing_state(p_store) where hidden_reason is distinct from 'unpublished'),
  c as (
    select st.listing_id, st.slug, st.title, st.sku, st.hidden_reason, x.category, x.price_minor, x.cost_minor, x.floor_minor, x.is_bundle, x.tiers,
           b.extras, b.not_featured, coalesce(b.pricing, a.decision) as pricing, a.content->'pictures' as pictures
      from st
      join public.store_listing_costs(p_store) x on x.listing_id = st.listing_id
      join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, st.listing_id)
      left join public.brain_product_analysis a
        on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id)),
  p as (
    select c.*,
      case when c.cost_minor is null or c.price_minor is null or c.price_minor <= 0 then null
           else public.store_profit(c.price_minor, c.cost_minor, c.floor_minor, f.vat_added_profit_bps) - f.undelivered_cost_minor
                - case when coalesce((c.pricing->>'delivery_included')::boolean, false) then f.delivery_fee_minor else 0 end end as profit_minor,
      case when c.not_featured then 500 else f.margin_min_bps end as margin_min_bps, case when c.not_featured then 7000 else f.margin_max_bps end as margin_max_bps, f.margin_floor_minor, (f.per_usd * power(10, (select minor_digits from public.stores where code = p_store)))::numeric as minor_per_usd
    from c cross join f),
  sd as materialized (select d.sku, array_remove(d.issues, 'tier_dearer_than_singles') as issues from public.supplier_data_issues(p_store) d where d.sku in (select st.sku from st)),
  pa as materialized (select r.audited_at, r.result from public.price_audit_runs r where r.store_code = p_store order by r.audited_at desc limit 1),
  paf as materialized (select (x->>'listing_id')::uuid as listing_id, array_agg('price_' || f.flag) as flags
                         from pa, jsonb_array_elements(pa.result->'rows') x, jsonb_array_elements_text(x->'flags') f(flag)
                        where pa.audited_at > now() - interval '36 hours' group by 1),
  fam as materialized (select * from public.store_listing_family_rows(p_store)),
  twin as materialized (
    select g.sku from (
      select st.sku, min(st.sku) over (partition by lower(btrim(t.name))) as first_sku, max(st.sku) over (partition by lower(btrim(t.name))) as last_sku
        from st join public.taager_catalog t on (t.market, t.sku) = (p_store, st.sku)
       where st.hidden_reason is null and btrim(coalesce(t.name, '')) <> '') g
     where g.first_sku <> g.last_sku),
  shown_deals as materialized (select distinct q.listing_id from public.store_quantity_offers(p_store) q),
  setp as materialized (
    select k.listing_id, bool_and(v.listing_id is not null) as all_live, sum(v.price_minor * greatest((i->>'quantity')::integer, 1)) as pieces_minor
      from fam k join public.taager_catalog t on (t.market, t.sku) = (p_store, k.sku)
      cross join lateral jsonb_array_elements(case when jsonb_typeof(t.detail->'variant'->'bundleItems') = 'array' then t.detail->'variant'->'bundleItems' else '[]'::jsonb end) i
      left join fam v on v.sku = i->>'sku' and v.hidden_reason is null
     where k.hidden_reason is null and coalesce(i->>'quantity', '1') ~ '^[0-9]{1,3}$'
     group by k.listing_id having count(*) >= 2),
  issues as (
    select p.*, array_remove(array[
      case when p.hidden_reason is not null and p.hidden_reason <> 'in_family' then 'hidden_' || p.hidden_reason end,
      case when p.hidden_reason is null and exists (select 1 from fam a join fam o on o.base_sku = a.base_sku and o.listing_id <> a.listing_id and o.hidden_reason is null
                                                    where a.listing_id = p.listing_id) then 'duplicate_on_store' end,
      case when p.hidden_reason is null and p.sku in (select twin.sku from twin) then 'same_product_twice' end,
      case when p.hidden_reason is null and exists (select 1 from setp where setp.listing_id = p.listing_id and setp.all_live and p.price_minor >= setp.pieces_minor) then 'set_dearer_than_its_pieces' end,
      case when p.pictures->>'main_ok' = 'false' then 'weak_main_picture' end,
      case when p.is_bundle and (jsonb_typeof(p.extras->'bundle') <> 'array' or jsonb_array_length(p.extras->'bundle') = 0
             or exists (select 1 from jsonb_array_elements(p.extras->'bundle') e where btrim(coalesce(e->>'name', '')) = ''
                        or (btrim(coalesce(e->>'what', '')) = '' and jsonb_array_length(p.extras->'bundle') > 1))) then 'set_not_described' end,
      case when p.profit_minor is not null and p.profit_minor * 10000 > p.margin_max_bps::bigint * p.price_minor then 'margin_above_band' end,
      case when p.profit_minor is not null and (p.profit_minor < p.margin_floor_minor or p.profit_minor * 10000 < p.margin_min_bps::bigint * p.price_minor) then 'margin_below_band' end,
      case when jsonb_typeof(p.tiers) = 'array' and jsonb_array_length(p.tiers) > 0
             and not coalesce(p.is_bundle, false)
             and coalesce((select (x->>'price_minor')::bigint from jsonb_array_elements(p.tiers) x where (x->>'quantity')::integer = 2 limit 1),
                          case when p.category in ('beauty', 'home', 'organize', 'cleaning', 'grooming') and p.price_minor <= 60 * p.minor_per_usd
                               then 2 * coalesce(p.floor_minor, 0) end) <= floor(2 * p.price_minor * 0.93)
             and p.hidden_reason is null and p.cost_minor is not null and p.price_minor > 0
             and public.store_profit(floor(2 * p.price_minor * 0.93)::bigint, 2 * p.cost_minor,
                   coalesce((select (x->>'price_minor')::bigint from jsonb_array_elements(p.tiers) x where (x->>'quantity')::integer = 2 limit 1), 2 * coalesce(p.floor_minor, p.cost_minor)),
                   (select ff.vat_added_profit_bps from public.store_commerce_facts ff where ff.store_code = p_store))
                 >= public.store_profit(p.price_minor, p.cost_minor, p.floor_minor, (select ff.vat_added_profit_bps from public.store_commerce_facts ff where ff.store_code = p_store))
             and not exists (select 1 from shown_deals sd2 where sd2.listing_id = p.listing_id) then 'no_quantity_deal' end,
      case when p.category is null then 'no_category' end,
      case when exists (select 1 from public.listing_review_latest_core(p_store) rv join public.brain_listings bl on bl.store_code = p_store and bl.listing_id = rv.listing_id
                         where rv.listing_id = p.listing_id and rv.verdict in ('fix', 'hide') and rv.reviewed_at >= bl.page_changed_at) then 'shopper_review' end,
      case when exists (select 1 from public.brain_listings bl, jsonb_array_elements(case when jsonb_typeof(bl.page->'specs') = 'array' then bl.page->'specs' else '[]'::jsonb end) e
                         where bl.store_code = p_store and bl.listing_id = p.listing_id
                           and (coalesce(e->>'value', '') ~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}' or coalesce(e->>'label', '') ~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}')) then 'supplier_code_on_page' end,
      case when p.floor_minor is not null and p.price_minor < p.floor_minor then 'under_taager_minimum' end
    ]::text[], null)
      || coalesce((select paf.flags from paf where paf.listing_id = p.listing_id), '{}'::text[])
      || coalesce((select array_agg('supplier_' || i) from sd, unnest(sd.issues) i where sd.sku = p.sku), '{}'::text[]) as problems
    from p)
  select jsonb_build_object(
    'store', p_store, 'checked_at', now(),
    'price_audit', (select jsonb_build_object('audited_at', pa.audited_at, 'stale', pa.audited_at <= now() - interval '36 hours', 'products', pa.result->'products', 'flagged', pa.result->'flagged',
                      'counts', pa.result->'counts', 'dearer_at_lowest_allowed', pa.result->'dearer_at_lowest_allowed', 'no_exact_seller', pa.result->'no_exact_seller',
                      'sets', (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements(pa.result->'sets') x where jsonb_array_length(x->'flags') > 0)) from pa),
    'products_on_store', (select count(*) from issues),
    'visible', (select count(*) from issues where hidden_reason is null),
    'counts', coalesce((select jsonb_object_agg(k, n) from (select unnest(problems) k, count(*) n from issues group by 1) z), '{}'::jsonb),
    'sections', (select jsonb_agg(jsonb_build_object('category', s.cat, 'visible', coalesce(v.n, 0), 'thin', coalesce(v.n, 0) < 12) order by s.cat)
                   from unnest(array['kids','home','kitchen','beauty','wellness','organize','cleaning','appliances','grooming','tools','car']) s(cat)
                   left join (select category, count(*) n from issues where hidden_reason is null group by 1) v on v.category = s.cat),
    'products', coalesce((select jsonb_agg(jsonb_build_object('listing_id', listing_id, 'slug', slug, 'title', title, 'sku', sku, 'problems', problems,
                  'price_usd', round(price_minor / minor_per_usd, 2), 'profit_usd', round(profit_minor / minor_per_usd, 2),
                  'margin_pct', case when profit_minor is null then null else round(profit_minor * 100.0 / price_minor) end)
                  order by array_length(problems, 1) desc, title)
               from issues where cardinality(problems) > 0), '[]'::jsonb));
$function$;

CREATE OR REPLACE FUNCTION public.brain_reprice_apply_rules(p_store text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p record; v_cost bigint; v_floor bigint; v_now bigint; v_on boolean; f public.store_commerce_facts;
  v_ok integer := 0; v_no integer := 0; v_stale integer := 0; v_left integer := 0; v_capped integer := 0; v_more boolean := false;
  v_digits smallint; v_state uuid[]; v_started timestamptz := clock_timestamp();
begin
  select coalesce(reprices_by_rules, false) into v_on from public.brain_settings where store_code = p_store;
  if not coalesce(v_on, false) then return jsonb_build_object('enabled', false); end if;
  select * into f from public.store_commerce_facts where store_code = p_store;
  select s.minor_digits into v_digits from public.stores s where s.code = p_store;
  -- The listings store_listing_costs covers (shown cards and the packs folded into them), read once.
  v_state := coalesce((select array_agg(st.listing_id) from public.brain_listing_state(p_store) st), '{}');
  for p in select * from public.brain_reprice_proposals x where x.store_code = p_store and x.status = 'proposed' order by x.created_at for update loop
    if clock_timestamp() - v_started > interval '5 seconds' then v_more := true; exit; end if;
    -- A price under the profit floor comes as 'pause' with the price that earns the floor. It is applied like any other change
    -- (owner: price up to the floor, never ask), unless it needs more than 40% over the supplier's minimum.
    if p.action <> 'change' and (p.new_price_minor is null or p.new_price_minor <= p.old_price_minor or p.pricing->>'state' is distinct from 'priced'
       or coalesce((p.pricing->>'taager_minimum_minor')::bigint, 0) <= 0
       or p.new_price_minor * 100 > (p.pricing->>'taager_minimum_minor')::bigint * 140) then v_left := v_left + 1; continue; end if;
    select b.price_minor into v_now from public.brain_listings b where b.store_code = p_store and b.listing_id = p.listing_id;
    if v_now is distinct from p.old_price_minor then
      update public.brain_reprice_proposals set status = 'superseded', decided_at = now(), decided_via = 'rules' where id = p.id;
      v_stale := v_stale + 1; continue;
    end if;
    v_cost := null; v_floor := null;
    if p.listing_id = any(v_state) then
      select public.taager_minor(t.financials->'originalPrice', v_digits), public.taager_minor(t.financials->'price', v_digits)
        into v_cost, v_floor
        from public.brain_listings b
        left join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku)
       where b.store_code = p_store and b.listing_id = p.listing_id;
    end if;
    if p.new_price_minor is null or v_cost is null or (p.new_price_minor < coalesce(v_floor, 0) and not coalesce(f.taager_discounts_proven, false))
       or public.store_profit(p.new_price_minor, v_cost, v_floor, f.vat_added_profit_bps) - f.undelivered_cost_minor < f.margin_floor_minor then
      update public.brain_reprice_proposals set status = 'rejected', decided_at = now(), decided_via = 'rules' where id = p.id;
      insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, 'left_for_owner', p.id::text, '',
        jsonb_build_object('what', 'price_refused_by_rules', 'listing_id', p.listing_id, 'old_price_minor', p.old_price_minor, 'new_price_minor', p.new_price_minor));
      v_no := v_no + 1; continue;
    end if;
    -- The owner's 40% limit (20 and 22 Dec 2026): without an exact shop price the rules never raise a price past 40% over the
    -- supplier's minimum. The price stays as it is.
    if p.new_price_minor > p.old_price_minor and v_floor > 0 and p.new_price_minor * 100 > v_floor * 140
       and coalesce(p.pricing->>'competitor_basis', '') <> 'exact'
       and p.listing_id not in (select nf.listing_id from public.brain_listings nf where nf.store_code = p_store and nf.not_featured) then
      update public.brain_reprice_proposals set status = 'rejected', decided_at = now(), decided_via = 'rules' where id = p.id;
      v_capped := v_capped + 1; continue;
    end if;
    update public.brain_listings b set price_minor = p.new_price_minor, pricing = p.pricing, updated_at = now()
     where b.store_code = p_store and b.listing_id = p.listing_id;
    update public.listing_variants v set price_minor = p.new_price_minor
      from public.brain_listings b where b.store_code = p_store and b.listing_id = p.listing_id and (v.store_code, v.id) = (b.store_code, b.variant_id);
    update public.brain_reprice_proposals set status = 'approved', decided_at = now(), decided_via = 'rules' where id = p.id;
    -- A day's offer worked out from the old price would show an old "regular" price or a deal no longer cheaper than
    -- singles (6 Dec 2026: a "2 for 179 AED" deal on a bag re-priced to 49). It comes off; the next daily run fills the day.
    update public.store_daily_offers d set status = 'rejected', decided_at = now(), decided_via = 'rules',
           meta = d.meta || jsonb_build_object('rejected_reason', 'the product was re-priced')
     where d.store_code = p_store and d.listing_id = p.listing_id and d.offer_day >= public.store_day(p_store) and d.status in ('approved', 'proposed');
    insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, 'price_change', p.listing_id::text, '',
      jsonb_build_object('listing_id', p.listing_id, 'old_price_minor', p.old_price_minor, 'new_price_minor', p.new_price_minor, 'reason', p.reason, 'via', 'rules'));
    v_ok := v_ok + 1;
  end loop;
  return jsonb_build_object('enabled', true, 'applied', v_ok, 'refused', v_no, 'superseded', v_stale, 'left', v_left, 'capped', v_capped, 'more', v_more);
end $function$;

-- One wave of prepared products. Each item:
--   {product_id, variation_id, price_minor, not_featured, singles_only, why, category, content:{title, subtitle, description, bullets, ...},
--    pictures:[{id, alt}, ...], figures_ok, not_a_duplicate}
-- An item is refused, never forced: unknown or unorderable product, already on the store and shown, price under Taager's
-- minimum or over its maximum, under the profit floor, more than 40% over the minimum while featured, no approved picture.
create or replace function public.brain_publish_prepared(p_store text, p_items jsonb, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i jsonb; t public.taager_catalog%rowtype; f public.store_commerce_facts; v_digits smallint; v_run uuid; v_price bigint; v_cost bigint; v_min bigint; v_max bigint; v_net bigint;
  v_why text; v_left jsonb := '[]'::jsonb; v_n integer := 0; v_held integer; r jsonb; v_shown integer; v_nf boolean;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 400 then raise exception 'invalid_items' using errcode = '22023'; end if;
  select * into f from public.store_commerce_facts where store_code = p_store;
  if f.store_code is null then raise exception 'unknown_store' using errcode = '22023'; end if;
  select minor_digits into v_digits from public.stores where code = p_store;
  insert into public.brain_runs(store_code, stage, status, summary)
    values (p_store, 'review', 'awaiting_review', jsonb_build_object('build', jsonb_build_object('prepared', true, 'note', p_note, 'items', jsonb_array_length(p_items)))) returning id into v_run;
  for i in select * from jsonb_array_elements(p_items) loop
    t := null; v_why := null; v_nf := coalesce((i->>'not_featured')::boolean, false);
    select * into t from public.taager_catalog c where c.market = p_store and c.product_id = (i->>'product_id')::bigint and coalesce(c.variant_id, 0) = (i->>'variation_id')::bigint
     order by c.synced_at desc limit 1;
    v_price := (i->>'price_minor')::bigint;
    v_cost := public.taager_minor(t.financials->'originalPrice', v_digits);
    v_min := public.taager_minor(t.financials->'price', v_digits);
    v_max := public.taager_minor(coalesce(t.financials->'pricingRange'->'max', t.financials->'maxPrice'), v_digits);
    v_net := public.store_profit(v_price, v_cost, v_min, f.vat_added_profit_bps) - f.undelivered_cost_minor;
    v_why := case
      when t.sku is null then 'not_in_taager_catalogue'
      when exists (select 1 from public.brain_listings b where b.store_code = p_store and b.sku = t.sku and b.paused is null) then 'already_on_store'
      when v_price is null or v_cost is null or v_min is null then 'no_price'
      when v_price < v_min then 'under_taager_minimum'
      when coalesce(v_max, 0) > 0 and v_price > v_max then 'above_taager_maximum'
      when v_net < f.margin_floor_minor then 'under_profit_floor'
      when v_net * 10000 < 500 * v_price or v_net * 10000 > 7000 * v_price then 'outside_margin_limits'
      when not v_nf and v_price * 100 > v_min * 140 then 'over_40_percent_and_featured'
      when jsonb_typeof(i->'pictures') is distinct from 'array' or coalesce(jsonb_array_length(i->'pictures'), 0) = 0
        or exists (select 1 from jsonb_array_elements(i->'pictures') p where coalesce(p->>'id', '') !~ '^studio-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
                      and position(coalesce(p->>'id', '?') in coalesce(t.detail->'variant'->>'images', '')) = 0) then 'picture_not_ours_or_taagers'
    end;
    if v_why is not null then
      v_left := v_left || jsonb_build_object('product_id', i->'product_id', 'reason', v_why); continue;
    end if;
    insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, score, economics, decision, content, reasons)
    values (v_run, p_store, t.product_id, coalesce(t.variant_id, 0), t.name,
      case when jsonb_array_length(case when jsonb_typeof(t.detail->'variant'->'bundleItems') = 'array' then t.detail->'variant'->'bundleItems' else '[]'::jsonb end) > 0 then 'bundle' else 'single' end,
      i->>'category', 'selected', (i->>'score')::numeric, '{}'::jsonb,
      jsonb_strip_nulls(jsonb_build_object('state', 'priced', 'price_minor', v_price, 'taager_minimum_minor', v_min, 'taager_position', 'within', 'delivery_included', false,
        'not_featured', nullif(v_nf, false), 'not_featured_why', i->'why', 'not_a_duplicate', i->'not_a_duplicate',
        'band_exception', case when v_net * 10000 not between 1500 * v_price and 5000 * v_price then jsonb_build_object('reason', 'session 22: outside 15-50%, inside 5-70%') end)),
      (i->'content') || jsonb_build_object('category', i->>'category', 'issues', '[]'::jsonb,
        'pictures', jsonb_build_object('main_ok', true, 'order', (select jsonb_agg(p->>'id' order by n) from jsonb_array_elements(i->'pictures') with ordinality x(p, n)), 'verdicts', i->'pictures')),
      jsonb_build_array('session 22: prepared'))
    on conflict do nothing;
    v_n := v_n + 1;
  end loop;
  if v_n = 0 then
    update public.brain_runs set status = 'done', finished_at = now() where id = v_run;
    return jsonb_build_object('run_id', v_run, 'prepared', 0, 'left_out', v_left);
  end if;
  v_held := public.brain_run_twin_hold(p_store, v_run);
  r := public.brain_claude_publish(p_store, v_run, null);
  -- The pictures, the checks a session made by eye, and the flag. A studio picture is not in Taager's list, so the gallery is set here.
  update public.brain_listings b set not_featured = coalesce((x.i->>'not_featured')::boolean, false), media = x.i->'pictures', paused = null, updated_at = now(),
      extras = b.extras || jsonb_strip_nulls(jsonb_build_object('pictures_pinned', true, 'main_picture_ok', x.i->'pictures'->0->>'id',
        'gallery_ok', (select jsonb_agg(p->>'id' order by n) from jsonb_array_elements(x.i->'pictures') with ordinality y(p, n)), 'section_ok', x.i->>'category', 'figures_ok', x.i->'figures_ok', 'prepared_s22', true))
    from (select a.product_id, a.variation_id, i.value as i from public.brain_product_analysis a
            join jsonb_array_elements(p_items) i on (i.value->>'product_id')::bigint = a.product_id and (i.value->>'variation_id')::bigint = a.variation_id
           where a.run_id = v_run and a.store_code = p_store and a.owner_decision = 'approved') x
   where b.store_code = p_store and b.run_id = v_run and (b.taager_product_id, b.taager_variant_id) = (x.product_id, x.variation_id);
  get diagnostics v_shown = row_count;
  return coalesce(r, '{}'::jsonb) || jsonb_build_object('run_id', v_run, 'prepared', v_n, 'on_store', v_shown, 'held_as_possible_duplicates', v_held, 'left_out', v_left,
    'held', coalesce((select jsonb_agg(jsonb_build_object('product_id', a.product_id, 'like', a.decision->>'possible_duplicate_of')) from public.brain_product_analysis a
                       where a.run_id = v_run and a.owner_decision is null), '[]'::jsonb));
end $$;
revoke all on function public.brain_publish_prepared(text, jsonb, text) from public, anon, authenticated;
grant execute on function public.brain_publish_prepared(text, jsonb, text) to service_role;

notify pgrst, 'reload schema';
