-- A price the owner proposes, held against every rule before anyone sets it (owner, 28 Dec 2026, item 8). It only reads, and it answers with
-- yes and no, never with a figure of Taager's: the answer may stand in a public workflow log.
--   select public.owner_price_check('iq', '[{"product_id": 1, "price_minor": 1}]');
-- `rules` are the ones a price must keep; `ok` is true when all do. `good_to_know` refuses nothing.
create function public.owner_price_check(p_store text, p_rows jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  with r as (select (x->>'product_id')::bigint as pid, (x->>'price_minor')::bigint as price from jsonb_array_elements(p_rows) x),
  f as (select c.*, s.minor_digits, (select o.price_minor from public.store_offer_state(p_store) o where o.kind = 'free_delivery' and o.status = 'approved' and o.problem is null limit 1) as free_from
          from public.store_commerce_facts c join public.stores s on s.code = c.store_code where c.store_code = p_store),
  d as (select r.pid, r.price, b.listing_id, b.sku, b.paused->>'kind' as paused, b.not_featured, f.free_from, f.margin_floor_minor, f.delivery_fee_minor,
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
$$;
revoke all on function public.owner_price_check(text, jsonb) from public, anon, authenticated;
grant execute on function public.owner_price_check(text, jsonb) to service_role;
