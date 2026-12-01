-- The store check (owner, 1 Dec 2026: "rules, so the same mistake never repeats"). One read over EVERY product on the
-- store with the rules learnt so far; each problem is named. The daily loop puts the summary in the morning brief and
-- the owner page lists the products. The rules:
--   hidden_<reason>      the product is on the store but not visible (out of stock, gone from Taager, stale sync, ...)
--   weak_main_picture    no picture shows the whole product, sharp, in one shot (picture rule, #272)
--   set_not_described    a Taager set whose pieces are not all named in Arabic on the page (set rule, #271)
--   margin_above_band    delivered profit above the market's band (price too high against Taager's cost)
--   margin_below_band    delivered profit under the band or the floor
--   no_quantity_deal     Taager sells several pieces cheaper, but no quantity deal is on for this product
--   no_category          the product has no store section
-- Per section: how many products are visible (thin under 12 while the catalogue is being built).
-- Profit = price - Taager cost - Saudi VAT on what is above Taager's minimum - expected cost of failed deliveries
-- - the delivery fee when delivery is included in the price (same arithmetic as the publish and offer checks).

create or replace function public.store_check_core(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with f as (select * from public.store_commerce_facts where store_code = p_store),
  st as (select * from public.brain_listing_state(p_store) where hidden_reason is distinct from 'unpublished'),
  c as (
    select st.listing_id, st.slug, st.title, st.sku, st.hidden_reason, x.category, x.price_minor, x.cost_minor, x.floor_minor, x.is_bundle, x.tiers,
           b.extras, coalesce(b.pricing, a.decision) as pricing, a.content->'pictures' as pictures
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
      f.margin_min_bps, f.margin_max_bps, f.margin_floor_minor, (f.per_usd * power(10, (select minor_digits from public.stores where code = p_store)))::numeric as minor_per_usd
    from c cross join f),
  issues as (
    select p.*, array_remove(array[
      case when p.hidden_reason is not null then 'hidden_' || p.hidden_reason end,
      case when p.pictures->>'main_ok' = 'false' then 'weak_main_picture' end,
      case when p.is_bundle and (jsonb_typeof(p.extras->'bundle') <> 'array' or jsonb_array_length(p.extras->'bundle') = 0
             or exists (select 1 from jsonb_array_elements(p.extras->'bundle') e where btrim(coalesce(e->>'name', '')) = '')) then 'set_not_described' end,
      case when p.profit_minor is not null and p.profit_minor * 10000 > p.margin_max_bps::bigint * p.price_minor then 'margin_above_band' end,
      case when p.profit_minor is not null and (p.profit_minor < p.margin_floor_minor or p.profit_minor * 10000 < p.margin_min_bps::bigint * p.price_minor) then 'margin_below_band' end,
      case when jsonb_typeof(p.tiers) = 'array' and jsonb_array_length(p.tiers) > 0
             and not exists (select 1 from public.store_offers o where o.store_code = p_store and o.kind = 'quantity' and o.listing_id = p.listing_id and o.status = 'approved') then 'no_quantity_deal' end,
      case when p.category is null then 'no_category' end
    ]::text[], null) as problems
    from p)
  select jsonb_build_object(
    'store', p_store, 'checked_at', now(),
    'products_on_store', (select count(*) from issues),
    'visible', (select count(*) from issues where hidden_reason is null),
    'counts', coalesce((select jsonb_object_agg(k, n) from (select unnest(problems) k, count(*) n from issues group by 1) z), '{}'::jsonb),
    'sections', (select jsonb_agg(jsonb_build_object('category', s.cat, 'visible', coalesce(v.n, 0), 'thin', coalesce(v.n, 0) < 12) order by s.cat)
                   from unnest(array['kids','home','kitchen','beauty','fashion','wellness','organize']) s(cat)
                   left join (select category, count(*) n from issues where hidden_reason is null group by 1) v on v.category = s.cat),
    'products', coalesce((select jsonb_agg(jsonb_build_object('listing_id', listing_id, 'slug', slug, 'title', title, 'sku', sku, 'problems', problems,
                  'price_usd', round(price_minor / minor_per_usd, 2), 'profit_usd', round(profit_minor / minor_per_usd, 2),
                  'margin_pct', case when profit_minor is null then null else round(profit_minor * 100.0 / price_minor) end)
                  order by array_length(problems, 1) desc, title)
               from issues where cardinality(problems) > 0), '[]'::jsonb));
$$;
revoke all on function public.store_check_core(text) from public, anon, authenticated;
grant execute on function public.store_check_core(text) to service_role;

create or replace function public.store_check(p_store text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return public.store_check_core(p_store);
end $$;
revoke all on function public.store_check(text) from public, anon;
grant execute on function public.store_check(text) to authenticated;
