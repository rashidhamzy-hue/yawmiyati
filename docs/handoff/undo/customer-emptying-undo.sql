-- Undo of 20270120090000_customer_emptying.sql. Run with Staging SQL only after the nightly loop no longer calls customer_records_night.
-- Nothing that was emptied comes back. The log's lines of the three new kinds go (the old check would refuse them); they name nobody.
drop function public.customer_records_night(text, integer, timestamptz);
delete from public.customer_data_log l where l.what in ('deletion', 'marketing', 'record');
alter table public.customer_data_log drop constraint customer_data_log_what_check;
alter table public.customer_data_log add constraint customer_data_log_what_check check (what in ('order', 'attempt', 'account'));
comment on table public.customer_data_log is 'How many orders were cleared, when. No order number, no person.';
-- The two functions as they were after 20270119090000.
CREATE OR REPLACE FUNCTION public.customer_data_due(p_store text, p_limit integer DEFAULT 40, p_now timestamp with time zone DEFAULT now())
 RETURNS bigint[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(array_agg(x.woo_order_id order by x.woo_order_id), '{}') from (
    select o.woo_order_id from public.order_tracking o cross join public.customer_data_rule r
     where r.enabled and o.store_code = p_store and o.personal_removed_at is null and o.status in ('delivered', 'refused', 'returned', 'unreachable', 'cancelled')
       and greatest(o.closed_at, o.delivered_at, case when o.closed_at is null and o.delivered_at is null then o.modified_at end) < p_now - make_interval(days => r.keep_days)
     order by o.modified_at limit least(greatest(coalesce(p_limit, 0), 0), 100)) x
$function$;
CREATE OR REPLACE FUNCTION public.customer_data_forget(p_store text, p_orders bigint[], p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.customer_data_rule; v_due bigint[]; v_numbers text[]; n integer := 0; m integer := 0; a integer := 0; v_before timestamptz;
begin
  select * into r from public.customer_data_rule; if not r.enabled then return '{"off":true}'; end if;
  v_before := p_now - make_interval(days => r.keep_days);
  -- Only what is due by our own dates, whatever the caller sends.
  select coalesce(array_agg(x), '{}') into v_due from unnest(public.customer_data_due(p_store, 100, p_now)) x where x = any(p_orders);
  update public.order_tracking o set phone_hash = null, paid_click = null, reason = null, personal_removed_at = p_now where o.store_code = p_store and o.woo_order_id = any(v_due);
  get diagnostics n = row_count;
  -- An order that was refused or failed here has no row of the order site.
  select coalesce(array_agg(o.order_number), '{}') into v_numbers from public.store_orders o where o.store_code = p_store and o.personal_removed_at is null and o.connector_order_id is null and o.created_at < v_before;
  m := cardinality(v_numbers);
  select v_numbers || coalesce(array_agg(o.order_number), '{}') into v_numbers from public.store_orders o where o.store_code = p_store and o.personal_removed_at is null and o.connector_order_id = any(v_due);
  update public.store_orders o set phone_hash = encode(sha256(gen_random_uuid()::text::bytea), 'hex'), basket_hash = encode(sha256(gen_random_uuid()::text::bytea), 'hex'), region = null, failure = null,
         source = (select coalesce(jsonb_object_agg(e.key, e.value), '{}') from jsonb_each(o.source) e where e.key in ('source', 'medium', 'campaign')), personal_removed_at = p_now
   where o.store_code = p_store and o.order_number = any(v_numbers);
  update public.order_quality_queue q set phone_hash = encode(sha256(gen_random_uuid()::text::bytea), 'hex'), summary = '{}' where q.store_code = p_store and q.order_ref = any(v_numbers) and q.status <> 'waiting';
  delete from public.order_confirmations c where c.store_code = p_store and (c.order_ref = any(v_numbers) or c.created_at < v_before);
  -- "Let this customer order again": of no use once none of that customer's orders is known any more.
  delete from public.customer_risk c where c.updated_at < v_before and not exists (select 1 from public.order_tracking o where o.phone_hash = c.phone_hash) and not exists (select 1 from public.store_orders o where o.phone_hash = c.phone_hash);
  -- The first design's customer list (name and phone in plain words). Empty and unused; if it is ever filled, the same rule holds.
  a := 0;
  insert into public.customer_data_log(store_code, at, what, cleared) select p_store, p_now, x.w, x.c from (values ('order', n), ('attempt', m), ('account', a)) x(w, c) where x.c > 0;
  return jsonb_build_object('orders', n, 'attempts', m, 'accounts', a);
end $function$;
