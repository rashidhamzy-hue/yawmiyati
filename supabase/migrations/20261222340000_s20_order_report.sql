-- Session 20 (22 Dec 2026): the owner's simple report per product, read straight from order_tracking.
-- Orders, confirmed, shipped, delivered, returned, refused, and profit per delivered order.
-- "Confirmed" counts every order that WAS confirmed (confirmed_at), also after it moved on to shipped or delivered;
-- the daily scorecards count only orders whose status is "confirmed" today, which is why they could not answer this.
-- An order with two products counts once for each; its profit is split by what each product cost the customer.
-- Holds no customer data. Owner only.
create or replace function public.brain_order_report(p_store text, p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_per_usd numeric; v_digits smallint;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_days not between 1 and 365 then raise exception 'invalid_days' using errcode = '22023'; end if;
  select f.per_usd into v_per_usd from public.store_commerce_facts f where f.store_code = p_store;
  select s.minor_digits into v_digits from public.stores s where s.code = p_store;
  return (
    with o as (
      select * from public.order_tracking t where t.store_code = p_store and t.placed_at > now() - make_interval(days => p_days)
    ), lines as (
      select o.woo_order_id, o.status, o.confirmed_at, o.shipped_at, o.profit_minor, i.value->>'sku' as sku,
             coalesce((i.value->>'total_minor')::numeric, 0) as line_total,
             sum(coalesce((i.value->>'total_minor')::numeric, 0)) over (partition by o.woo_order_id) as order_total
        from o cross join lateral jsonb_array_elements(o.items) i
    ), per as (
      select l.sku, count(distinct woo_order_id) as orders,
             count(distinct woo_order_id) filter (where confirmed_at is not null) as confirmed,
             count(distinct woo_order_id) filter (where shipped_at is not null) as shipped,
             count(distinct woo_order_id) filter (where status = 'delivered') as delivered,
             count(distinct woo_order_id) filter (where status = 'returned') as returned,
             count(distinct woo_order_id) filter (where status = 'refused') as refused,
             count(distinct woo_order_id) filter (where status in ('unreachable', 'cancelled')) as not_confirmed,
             count(distinct woo_order_id) filter (where status = 'delivered' and profit_minor is not null) as delivered_with_profit,
             sum(profit_minor * line_total / order_total) filter (where status = 'delivered' and profit_minor is not null and order_total > 0) as profit_minor
        from lines l group by l.sku
    )
    select jsonb_build_object('days', p_days,
      'orders', (select count(*) from o),
      'unknown_status', (select coalesce(jsonb_agg(distinct o.raw_status), '[]'::jsonb) from o where o.status = 'unknown'),
      'last_read', (select y.last_run_at from public.order_sync_state y where y.store_code = p_store),
      'last_error', (select y.last_error from public.order_sync_state y where y.store_code = p_store),
      'products', coalesce((select jsonb_agg(jsonb_build_object('sku', p.sku, 'title', coalesce(b.page->>'title', p.sku), 'orders', p.orders, 'confirmed', p.confirmed,
          'shipped', p.shipped, 'delivered', p.delivered, 'returned', p.returned, 'refused', p.refused, 'not_confirmed', p.not_confirmed,
          'profit_per_delivered_usd', case when p.delivered_with_profit > 0 and v_per_usd > 0
             then round(coalesce(p.profit_minor, 0) / p.delivered_with_profit / power(10::numeric, v_digits) / v_per_usd, 2) end)
          order by p.orders desc, p.sku)
        from per p left join lateral (select l.page from public.brain_listings l where l.store_code = p_store and l.sku = p.sku limit 1) b on true), '[]'::jsonb)));
end $$;
revoke all on function public.brain_order_report(text, integer) from public, anon;
grant execute on function public.brain_order_report(text, integer) to authenticated;
