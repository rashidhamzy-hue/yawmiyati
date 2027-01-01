-- Takes the two kinds of comparison back. The imported comparisons of similar stores go with their table: keep the file they came from.
-- Undoes supabase/migrations/20270201090000_two_comparisons.sql. The newest undo file first (README.md).
drop function public.owner_comparisons_import(jsonb,boolean);
drop function public.real_shop_doors(text);
drop function public.similar_store_doors(text);
drop function public.similar_store_url(text);
CREATE OR REPLACE FUNCTION public.owner_price_check(p_store text, p_rows jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with r as (select (x->>'product_id')::bigint as pid, (x->>'price_minor')::bigint as price from jsonb_array_elements(p_rows) x),
  f as (select c.*, s.minor_digits, (select o.price_minor from public.store_offer_state(p_store) o where o.kind = 'free_delivery' and o.status = 'approved' and o.problem is null limit 1) as free_from
          from public.store_commerce_facts c join public.stores s on s.code = c.store_code where c.store_code = p_store),
  d as (select r.pid, r.price, b.listing_id, b.sku, b.paused->>'kind' as paused, b.not_featured, f.free_from, public.store_order_floor(p_store, f.margin_floor_minor) as margin_floor_minor, f.delivery_fee_minor,
               t.financials is not null and coalesce(st.hidden_reason, '') not in ('missing_from_catalogue', 'bundle_contents_changed') as at_taager,
               public.taager_minor(t.financials->'originalPrice', f.minor_digits) as cost, public.taager_minor(t.financials->'price', f.minor_digits) as least,
               public.taager_minor(coalesce(t.financials->'pricingRange'->'max', t.financials->'maxPrice'), f.minor_digits) as most, f.vat_added_profit_bps, f.undelivered_cost_minor, v.match, v.shop_price_minor, v.shop_delivery_minor
          from r cross join f left join public.brain_listings b on b.store_code = p_store and b.taager_product_id = r.pid
          left join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku)
          left join public.brain_listing_state(p_store) st on st.listing_id = b.listing_id
          left join public.store_market_verdicts v on v.store_code = p_store and v.product_id = r.pid),
  e as (select d.*, public.store_profit(price, cost, least, vat_added_profit_bps) - undelivered_cost_minor as earns, coalesce(price >= free_from, false) as ships_free from d),
  a as (select pid, sku, price, jsonb_build_object(
          'in_the_store', listing_id is not null, 'on_sale', listing_id is not null and paused is null, 'at_taager', coalesce(at_taager, false),
          'not_under_taagers_lowest', coalesce(price >= least, false), 'not_over_taagers_highest', least is not null and coalesce(most <= 0 or most < least or price <= most, true),
          'earns_the_floor', coalesce(earns >= margin_floor_minor, false), 'keeps_12_5_percent', coalesce(earns * 10000 >= price * 1250, false), 'margin_under_70_percent', coalesce(earns * 10 < price * 7, false),
          'pays_its_delivery', coalesce(earns - case when ships_free then delivery_fee_minor else 0 end > 0, false),
          -- More than 40% over Taager's lowest price is only for a product that is not featured.
          'within_40_percent_or_not_featured', coalesce(not_featured or price * 10 <= least * 14, false),
          'not_dearer_than_the_same_item', coalesce(match <> 'exact' or shop_price_minor is null
             or (price + case when ships_free or shop_delivery_minor is null then 0 else delivery_fee_minor end) * 10 <= (shop_price_minor + coalesce(shop_delivery_minor, 0)) * 13, true)) as rules,
          jsonb_build_object('ships_free', ships_free, 'keeps_12_5_percent_after_free_delivery', coalesce((earns - case when ships_free then delivery_fee_minor else 0 end) * 10000 >= price * 1250, false),
          'much_dearer_than_a_look_alike', coalesce(match = 'similar' and price * 10 > (shop_price_minor + coalesce(shop_delivery_minor, 0)) * 13, false)) as good_to_know from e)
  select jsonb_build_object('store', p_store, 'ok', coalesce(bool_and(not exists (select 1 from jsonb_each_text(rules) y where y.value <> 'true')), false),
    'prices', coalesce(jsonb_agg(jsonb_build_object('product_id', pid, 'price_minor', price, 'ok', not exists (select 1 from jsonb_each_text(rules) y where y.value <> 'true'),
      'broken', (select coalesce(jsonb_agg(y.key order by y.key), '[]'::jsonb) from jsonb_each_text(rules) y where y.value <> 'true'), 'good_to_know', good_to_know) order by pid), '[]'::jsonb)) from a
$function$;
CREATE OR REPLACE FUNCTION public.public_catalog_live(p_store text)
 RETURNS TABLE(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text, rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamp with time zone, was_price_minor bigint, is_new boolean, trending boolean, not_featured boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 with rel as materialized (select * from public.current_catalog_release(p_store)),
 vel as materialized (select * from public.taager_stock_velocity(p_store)),
 shown as (
  select c.listing_id,c.slug,c.title,c.price_minor,c.currency,b.category,b.media->0->>'id' as image,
   -- The brain's order: its score, lifted by stock movement at the supplier (pieces a day, capped).
   (row_number() over (order by exists(select 1 from public.store_market_verdicts d where d.store_code=p_store and d.product_id=b.taager_product_id and d.dear),(coalesce(a.content->'pictures'->>'main_ok','true')='false'),(a.score is null),a.score*(1+least(coalesce(v.per_day,0),20)/20*0.3) desc,c.slug))::integer as rank,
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
  k.sale_price_minor,k.sale_ends_at,k.was_price_minor,coalesce(k.is_new,false),coalesce(k.trending,false),s.not_featured
 from shown s left join k on k.listing_id=s.listing_id
 where s.listing_id not in (select col.listing_id from col)
$function$;
CREATE OR REPLACE FUNCTION public.store_market_apply(p_store text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;
CREATE OR REPLACE FUNCTION public.store_thin_listings(p_store text)
 RETURNS TABLE(listing_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select b.listing_id from public.brain_listings b
    join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id)
   where b.store_code = p_store and b.not_featured and jsonb_typeof(a.decision->'not_featured_why') = 'array' and jsonb_array_length(a.decision->'not_featured_why') > 0
     and a.decision->'not_featured_why' <@ '["profit_0_at_minimum", "margin_outside_band"]'::jsonb
     and not exists (select 1 from public.store_market_verdicts v where (v.store_code, v.product_id) = (p_store, b.taager_product_id) and v.dear)
$function$;
drop table public.product_standing, public.similar_store_prices, public.similar_stores, public.price_rules;
