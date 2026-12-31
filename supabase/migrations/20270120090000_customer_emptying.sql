-- Emptying the customer record (owner, 31 Dec 2026; docs/handoff/CUSTOMER-DATA.md). Each night, small steps, a log that names nobody.
--
-- ALWAYS, with no switch (it touches only our own database):
--   customer_records_night(store)
--     1. a deletion that had to wait for an order is finished (customer_deletions_finish);
--     2. 24 months after her last order every tick ends as "too_old" and the marketing copy of her phone goes;
--     3. a record that holds nothing any more, and whose orders are all cleared, is removed with its ended ticks.
-- ONLY WHILE THE OWNER'S SWITCH IS ON (customer_data_rule.enabled, off): the 180 days. The order site is cleared first
-- (_shared/learn/forget-customers.ts), then customer_data_forget clears our order rows as before, and now also
--     4. empties the sealed details of every customer whose orders are all cleared (180 days after her last finished order),
--        and of any record twice that old whatever its orders say;
--     5. counts as due, at once, the finished orders of a customer who asked for deletion and has not ordered since. A parcel she
--        refused, or an order she never answered, stays 90 days after it closed: the rule "two in 90 days" needs its phone code.
-- Nothing here sends anything anywhere: no HTTP, no queue, no order row's status, items or amount is written.
-- Undo: docs/handoff/undo/customer-emptying-undo.sql.

alter table public.customer_data_log drop constraint customer_data_log_what_check;
alter table public.customer_data_log add constraint customer_data_log_what_check check (what in ('order', 'attempt', 'account', 'deletion', 'marketing', 'record'));
comment on table public.customer_data_log is 'How many orders, records, ticks and deletions were cleared, when. No order number, no person.';

create or replace function public.customer_data_due(p_store text, p_limit integer default 40, p_now timestamptz default now()) returns bigint[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(x.woo_order_id order by x.woo_order_id), '{}') from (
    select o.woo_order_id from public.order_tracking o cross join public.customer_data_rule r
      cross join lateral (select greatest(o.closed_at, o.delivered_at, case when o.closed_at is null and o.delivered_at is null then o.modified_at end) as at) f
     where r.enabled and o.store_code = p_store and o.personal_removed_at is null and o.status in ('delivered', 'refused', 'returned', 'unreachable', 'cancelled')
       and (f.at < p_now - make_interval(days => r.keep_days)
         or ((o.status not in ('refused', 'unreachable') or f.at < p_now - interval '90 days')
             and exists (select 1 from public.customer_records c where c.store_code = o.store_code and c.phone_hash = o.phone_hash and c.delete_asked_at is not null and c.last_order_at <= c.delete_asked_at)))
     order by o.modified_at limit least(greatest(coalesce(p_limit, 0), 0), 100)) x
$$;

create or replace function public.customer_data_forget(p_store text, p_orders bigint[], p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.customer_data_rule; v_due bigint[]; v_numbers text[]; n integer := 0; m integer := 0; a integer := 0; v_before timestamptz;
begin
  select * into r from public.customer_data_rule; if not r.enabled then return '{"off":true}'; end if;
  v_before := p_now - make_interval(days => r.keep_days);
  -- Only what is due by our own dates, whatever the caller sends.
  select coalesce(array_agg(x), '{}') into v_due from unnest(public.customer_data_due(p_store, 100, p_now)) x where x = any(p_orders);
  -- An order that was refused or failed here has no row of the order site: by age, or at once for a customer who asked for deletion.
  select coalesce(array_agg(o.order_number), '{}') into v_numbers from public.store_orders o where o.store_code = p_store and o.personal_removed_at is null and o.connector_order_id is null
     and (o.created_at < v_before or (o.status in ('failed', 'refused') and exists (select 1 from public.customer_records c where c.store_code = o.store_code and c.phone_hash = o.phone_hash and c.delete_asked_at is not null and c.last_order_at <= c.delete_asked_at)));
  m := cardinality(v_numbers);
  select v_numbers || coalesce(array_agg(o.order_number), '{}') into v_numbers from public.store_orders o where o.store_code = p_store and o.personal_removed_at is null and o.connector_order_id = any(v_due);
  -- The record first, while the order rows still say whose they are: every customer of these orders with no other order left.
  update public.customer_records c set service_box = null, service_emptied_at = p_now, updated_at = p_now
   where c.store_code = p_store and c.service_box is not null
     and ((exists (select 1 from public.store_orders s where s.store_code = c.store_code and s.phone_hash = c.phone_hash and s.order_number = any(v_numbers))
           and not exists (select 1 from public.store_orders s where s.store_code = c.store_code and s.phone_hash = c.phone_hash and s.personal_removed_at is null and not (s.order_number = any(v_numbers))))
       or c.last_order_at < p_now - make_interval(days => 2 * r.keep_days));
  get diagnostics a = row_count;
  update public.order_tracking o set phone_hash = null, paid_click = null, reason = null, personal_removed_at = p_now where o.store_code = p_store and o.woo_order_id = any(v_due);
  get diagnostics n = row_count;
  update public.store_orders o set phone_hash = encode(sha256(gen_random_uuid()::text::bytea), 'hex'), basket_hash = encode(sha256(gen_random_uuid()::text::bytea), 'hex'), region = null, failure = null,
         source = (select coalesce(jsonb_object_agg(e.key, e.value), '{}') from jsonb_each(o.source) e where e.key in ('source', 'medium', 'campaign')), personal_removed_at = p_now
   where o.store_code = p_store and o.order_number = any(v_numbers);
  update public.order_quality_queue q set phone_hash = encode(sha256(gen_random_uuid()::text::bytea), 'hex'), summary = '{}' where q.store_code = p_store and q.order_ref = any(v_numbers) and q.status <> 'waiting';
  delete from public.order_confirmations c where c.store_code = p_store and (c.order_ref = any(v_numbers) or c.created_at < v_before);
  -- "Let this customer order again": of no use once none of that customer's orders is known any more.
  delete from public.customer_risk c where c.updated_at < v_before and not exists (select 1 from public.order_tracking o where o.phone_hash = c.phone_hash) and not exists (select 1 from public.store_orders o where o.phone_hash = c.phone_hash);
  insert into public.customer_data_log(store_code, at, what, cleared) select p_store, p_now, x.w, x.c from (values ('order', n), ('attempt', m), ('account', a)) x(w, c) where x.c > 0;
  return jsonb_build_object('orders', n, 'attempts', m, 'accounts', a);
end $$;

create function public.customer_records_night(p_store text, p_limit integer default 200, p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_old timestamptz := p_now - interval '24 months'; v_most integer := least(greatest(coalesce(p_limit, 0), 0), 500); d integer := 0; k integer := 0; g integer := 0;
begin
  if not exists (select 1 from public.stores s where s.code = p_store) then raise exception 'unknown_store' using errcode = '22023'; end if;
  d := public.customer_deletions_finish(p_store, v_most, p_now);
  -- 24 months after her last order: every tick ends, the marketing copy of her phone goes.
  with old as (select c.phone_hash from public.customer_records c where c.store_code = p_store and c.last_order_at < v_old
                  and (c.marketing_box is not null or exists (select 1 from public.customer_consents t where t.store_code = c.store_code and t.phone_hash = c.phone_hash and t.ended_at is null))
                order by c.last_order_at limit v_most for update skip locked),
       ended as (update public.customer_consents t set ended_at = p_now, ended_why = 'too_old' from old where t.store_code = p_store and t.phone_hash = old.phone_hash and t.ended_at is null returning 1),
       boxes as (update public.customer_records c set marketing_box = null, updated_at = p_now from old where c.store_code = p_store and c.phone_hash = old.phone_hash returning 1)
  select (select count(*) from boxes) + 0 * (select count(*) from ended) into k;
  -- A record that holds nothing and stands for no order: removed, its ended ticks with it. After a request at once, else after the 24 months.
  with gone as (select c.phone_hash from public.customer_records c where c.store_code = p_store and c.service_box is null and c.marketing_box is null
                   and not exists (select 1 from public.customer_consents t where t.store_code = c.store_code and t.phone_hash = c.phone_hash and t.ended_at is null)
                   and ((c.delete_asked_at is not null and c.last_order_at <= c.delete_asked_at) or c.last_order_at < v_old)
                   and not exists (select 1 from public.store_orders s where s.store_code = c.store_code and s.phone_hash = c.phone_hash and s.personal_removed_at is null)
                   and not exists (select 1 from public.order_tracking o where o.store_code = c.store_code and o.phone_hash = c.phone_hash)
                 order by c.last_order_at limit v_most for update skip locked),
       del as (delete from public.customer_records c using gone where c.store_code = p_store and c.phone_hash = gone.phone_hash returning 1)
  select count(*) into g from del;
  insert into public.customer_data_log(store_code, at, what, cleared) select p_store, p_now, x.w, x.c from (values ('deletion', d), ('marketing', k), ('record', g)) x(w, c) where x.c > 0;
  return jsonb_build_object('deletions', d, 'marketing', k, 'records', g);
end $$;
revoke all on function public.customer_records_night(text, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.customer_records_night(text, integer, timestamptz) to service_role;
