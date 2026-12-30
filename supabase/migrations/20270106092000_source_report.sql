-- Our own orders by where they came from, for the owner's table "By country and source" (docs/handoff/TRACKING.md). A refused order is no
-- order. Sales = what the customers of delivered orders paid at the door. A parcel refused or returned costs its own fee, as in the ads system.
create function public.owner_source_facts(p_store text, p_from timestamptz, p_to timestamptz) returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare v_unit numeric; v_lost numeric;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to <= p_from or p_to - p_from > interval '100 days' then raise exception 'invalid_period' using errcode = '22023'; end if;
  if not public.tracking_on('source_report') then return jsonb_build_object('store', p_store, 'on', false); end if;
  select power(10::numeric, s.minor_digits) * public.reporting_per_usd(s.code), coalesce(f.refused_parcel_cost_minor, f.refusal_charge_minor, 0) into v_unit, v_lost
    from public.stores s join public.store_commerce_facts f on f.store_code = s.code where s.code = p_store;
  return jsonb_build_object('store', p_store, 'on', true, 'ordering', (select s.checkout_enabled from public.stores s where s.code = p_store), 'rows', coalesce((
    select jsonb_agg(to_jsonb(g)) from (
      select coalesce(nullif(o.source->>'source', ''), 'direct') as source, coalesce(o.source->>'medium', '') as medium, coalesce(o.source->>'paid_click', '') as paid_click,
             count(*) as placed, count(*) filter (where t.confirmed_at is not null) as confirmed, count(*) filter (where t.status = 'delivered') as delivered,
             count(*) filter (where t.status = 'delivered' and t.profit_minor is null) as no_cost,
             coalesce(round(sum(o.total_minor) filter (where t.status = 'delivered') / v_unit, 2), 0) as sales_usd,
             round((coalesce(sum(t.profit_minor) filter (where t.status = 'delivered'), 0) - v_lost * count(*) filter (where t.status in ('refused', 'returned'))) / v_unit, 2) as profit_usd
        from public.store_orders o left join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id)
       where o.store_code = p_store and o.status <> 'refused' and o.created_at >= p_from and o.created_at < p_to group by 1, 2, 3) g), '[]'::jsonb));
end $function$;
revoke all on function public.owner_source_facts(text, timestamptz, timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.owner_source_facts(text, timestamptz, timestamptz) to authenticated;
