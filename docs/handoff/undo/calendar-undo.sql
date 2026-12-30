-- Takes back 20270112110000_calendar.sql. The pages then use the list in the code (supabase/functions/_shared/calendar.ts); a date the owner corrected is lost.
drop function if exists public.calendar_list(), public.order_late_at(text,timestamp with time zone,integer), public.owner_calendar(), public.owner_calendar_set(text,date,date,boolean);
CREATE OR REPLACE FUNCTION public.public_store_offers_live(p_store text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with few as materialized (select w.listing_id from public.stock_low_listings(p_store) w),
  st as (select * from public.store_offer_state(p_store) o where o.status = 'approved' and o.problem is null
          and (o.kind <> 'bundle' or not exists (select 1 from jsonb_array_elements(o.items) i where (i->>'listing_id')::uuid in (select few.listing_id from few))))
  select jsonb_build_object('market', p_store, 'release', 'owner_approved',
    'free_delivery', (select jsonb_build_object('threshold_minor', o.price_minor) from st o where o.kind = 'free_delivery' limit 1),
    'bundles', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'slug', o.slug, 'title', o.title, 'price_minor', o.price_minor,
                           'tagline', o.meta->>'tagline', 'theme', o.meta->>'theme',
                           'items', (select jsonb_agg(jsonb_build_object('listing_id', i.value->>'listing_id', 'quantity', greatest((i.value->>'quantity')::integer, 1)))
                                     from jsonb_array_elements(o.items) i)) order by o.slug)
                         from st o where o.kind = 'bundle'), '[]'::jsonb)) || coalesce(public.stock_low_public(p_store), '{}'::jsonb)
  where exists (select 1 from public.stores s where s.code = p_store and s.catalog_release_enabled)
$function$;
CREATE OR REPLACE FUNCTION public.support_watch(p_now timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r record; v_n integer := 0; v_case bigint; v_quiet boolean;
begin
  -- Cases that ended by themselves: the parcel arrived, the order was decided, sent or paid.
  for r in select c.id, c.number, c.kind from public.support_cases c left join public.store_orders o on (o.store_code, o.order_number) = (c.store_code, c.order_number) left join public.order_tracking t on (t.store_code, t.woo_order_id) = (c.store_code, o.connector_order_id)
            left join public.order_quality_queue q on (q.store_code, q.order_ref) = (c.store_code, c.order_number)
           where c.state <> 'closed' and case c.kind when 'late' then t.status in ('delivered', 'refused', 'cancelled') and t.closed_at > c.opened_at when 'stuck' then t.status not in ('placed', 'unknown') when 'not_sent' then o.status = 'sent' when 'held' then q.status <> 'waiting'
             when 'call_again' then t.status in ('confirmed', 'shipped', 'delivered') and t.modified_at > c.opened_at when 'cancel' then t.status = 'cancelled' and t.closed_at > c.opened_at
             when 'no_news' then exists (select 1 from public.order_tracking x where x.store_code = c.store_code and x.updated_at > c.opened_at) when 'payout' then public.support_owed(c.store_code, p_now) <= 0 else false end for update of c loop
    update public.support_cases x set state = 'closed', closed_at = p_now, outcome = 'by_itself' where x.id = r.id;
    update public.customer_messages m set done_at = p_now where m.case_id = r.id and m.done_at is null;
    perform public.support_log(p_now, r.id, 'rule', 'Ended by itself'); v_n := v_n + 1;
  end loop;

  -- Orders. One open case per order: a customer's own case is enough.
  for r in
    select o.store_code, o.order_number, x.kind from public.store_orders o left join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id) join public.support_stores s on s.store_code = o.store_code
      left join public.order_quality_queue q on (q.store_code, q.order_ref) = (o.store_code, o.order_number)
      cross join lateral (select case
        when o.status <> 'sent' and exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (o.store_code, o.order_number)) then null
        when (o.status = 'failed' and o.created_at < p_now - interval '5 minutes') or (o.status = 'received' and o.created_at < p_now - interval '30 minutes') then 'not_sent'
        when o.status <> 'sent' then null
        when q.status = 'waiting' then case when q.created_at < p_now - interval '24 hours' then 'held' end
        when q.status = 'cancelled' then null
        -- The money came in and the product went back.
        when t.status = 'returned' then 'refund'
        -- Taager calls within a day and tries for about three days: after four there must be an answer.
        when coalesce(t.status, 'placed') in ('placed', 'unknown') and greatest(o.created_at, coalesce(q.decided_at, o.created_at)) < p_now - interval '4 days' then 'stuck'
        when t.status in ('confirmed', 'shipped') and coalesce(t.confirmed_at, t.shipped_at, t.placed_at) < p_now - make_interval(days => s.late_days) then 'late' end as kind) x
     where x.kind is not null and o.created_at > p_now - interval '180 days'
       and not exists (select 1 from public.support_cases c where c.store_code = o.store_code and c.order_number = o.order_number and (c.state <> 'closed' or (x.kind in ('refund', 'not_sent') and (c.kind = x.kind or c.outcome in ('refunded', 'no_refund'))) or (c.kind = x.kind and c.closed_at > p_now - interval '3 days')))
     order by o.created_at limit 200
  loop
    -- The order site itself is silent: one case for the store, not one for each order.
    v_quiet := r.kind in ('stuck', 'late') and not exists (select 1 from public.order_tracking t where t.store_code = r.store_code and t.updated_at > p_now - interval '36 hours');
    if v_quiet then
      if exists (select 1 from public.support_cases c where c.store_code = r.store_code and c.kind = 'no_news' and c.state <> 'closed') then continue; end if;
      perform public.support_open(p_now, r.store_code, 'no_news', 'orders');
    else
      v_case := public.support_open(p_now, r.store_code, r.kind, 'orders', r.order_number);
      if r.kind = 'refund' then update public.support_cases c set state = 'refund' where c.id = v_case; end if;
      -- The owner just had the alert "did not reach Taager": the case speaks when its hour is over.
      if r.kind = 'not_sent' and exists (select 1 from public.owner_channel_orders x where (x.store_code, x.order_number, x.kind) = (r.store_code, r.order_number, 'failed')) then update public.support_cases c set told_at = p_now where c.id = v_case; end if;
    end if;
    v_n := v_n + 1;
  end loop;

  -- A customer's return case whose parcel is back: the money is next, whatever button was pressed before.
  for r in select c.id from public.support_cases c join public.store_orders o on (o.store_code, o.order_number) = (c.store_code, c.order_number) join public.order_tracking t on (t.store_code, t.woo_order_id) = (c.store_code, o.connector_order_id)
            where c.state in ('open', 'taager', 'customer') and t.status = 'returned' for update of c loop
    update public.support_cases c set state = 'refund', kind = case when c.kind in ('return', 'damaged', 'wrong', 'missing_item') then c.kind else 'refund' end, due_at = p_now, reminded_at = null where c.id = r.id;
    perform public.support_log(p_now, r.id, 'rule', 'The parcel is back: the money is next'); v_n := v_n + 1;
  end loop;

  -- Taager reports something about an order that was already closed.
  for r in select distinct on (o.store_code, o.order_number) o.store_code, o.order_number, e.recorded_at from public.order_status_events e join public.store_orders o on (o.store_code, o.connector_order_id) = (e.store_code, e.woo_order_id)
            where e.verdict = 'conflict' and e.recorded_at > p_now - interval '30 days' and not exists (select 1 from public.support_cases c where c.store_code = o.store_code and c.order_number = o.order_number and c.kind = 'conflict' and (c.state <> 'closed' or c.closed_at >= e.recorded_at)) order by o.store_code, o.order_number, e.recorded_at desc limit 50 loop
    perform public.support_open(p_now, r.store_code, 'conflict', 'orders', r.order_number); v_n := v_n + 1;
  end loop;

  -- Profit of orders delivered more than ten days ago that nobody wrote down as received.
  for r in select s.code from public.stores s where public.support_owed(s.code, p_now) > 0 and not exists (select 1 from public.support_cases c where c.store_code = s.code and c.kind = 'payout' and (c.state <> 'closed' or c.closed_at > p_now - interval '7 days')) loop
    perform public.support_open(p_now, r.code, 'payout', 'orders'); v_n := v_n + 1;
  end loop;
  return v_n;
end $function$;
drop table if exists public.calendar_dates, public.calendar_weekends;
insert into public.public_snapshot_changes(soft, store_code) select true, s.code from public.stores s;
