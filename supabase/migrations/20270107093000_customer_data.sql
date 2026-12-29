-- Personal data of old orders is removed after 180 days; the figures stay (owner, 28 Dec 2026; docs/handoff/CUSTOMER-DATA.md).
-- OFF until the owner says yes: nothing is read or changed while customer_data_rule.enabled is false.
-- Our database never holds a name, a phone number or an address of an order: those are on the order site (WooCommerce) and at Taager. It
-- holds a keyed hash of the phone, the area and the ad click. So the nightly loop first clears the order on the order site
-- (_shared/learn/forget-customers.ts), and only then this function clears our row: a site that does not answer is asked again tomorrow.
create table public.customer_data_rule (
  one boolean primary key default true check (one), enabled boolean not null default false, keep_days integer not null default 180 check (keep_days between 90 and 3650), changed_at timestamptz not null default now());
insert into public.customer_data_rule(one) values (true);
create table public.customer_data_log (
  id bigint generated always as identity primary key, store_code text not null references public.stores(code), at timestamptz not null default now(), what text not null check (what in ('order', 'attempt', 'account')), cleared integer not null check (cleared > 0));
create index customer_data_log_store on public.customer_data_log(store_code, at desc);
alter table public.order_tracking add column personal_removed_at timestamptz;
alter table public.store_orders add column personal_removed_at timestamptz;
create index order_tracking_personal_due on public.order_tracking(store_code, modified_at) where personal_removed_at is null;
alter table public.customer_data_rule enable row level security; alter table public.customer_data_log enable row level security;
revoke all on public.customer_data_rule, public.customer_data_log from public, anon, authenticated;
grant select on public.customer_data_rule, public.customer_data_log to service_role;
comment on table public.customer_data_rule is 'The owner''s switch for removing personal data of finished orders after keep_days. Off until the owner says yes.';
comment on table public.customer_data_log is 'How many orders were cleared, when. No order number, no person.';

-- Orders whose personal fields are due: finished (delivered, refused, returned, never answered, cancelled) longer ago than the rule says.
create function public.customer_data_due(p_store text, p_limit integer default 40, p_now timestamptz default now()) returns bigint[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(x.woo_order_id order by x.woo_order_id), '{}') from (
    select o.woo_order_id from public.order_tracking o cross join public.customer_data_rule r
     where r.enabled and o.store_code = p_store and o.personal_removed_at is null and o.status in ('delivered', 'refused', 'returned', 'unreachable', 'cancelled')
       and greatest(o.closed_at, o.delivered_at, case when o.closed_at is null and o.delivered_at is null then o.modified_at end) < p_now - make_interval(days => r.keep_days)
     order by o.modified_at limit least(greatest(coalesce(p_limit, 0), 0), 100)) x
$$;
-- p_orders: the orders the order site has cleared. Then, whatever the site did: old rows here that never became an order there.
-- A random hash takes the place of a required one, so no two cleared orders look like one customer.
create function public.customer_data_forget(p_store text, p_orders bigint[], p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path = '' as $$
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
  update public.customers c set display_name = null, phone_e164 = '+999' || lpad((floor(random() * 1e10))::bigint::text, 10, '0')
   where c.store_code = p_store and c.display_name is not null and c.created_at < v_before and not exists (select 1 from public.orders o where o.store_code = c.store_code and o.customer_id = c.id and o.created_at >= v_before);
  get diagnostics a = row_count;
  insert into public.customer_data_log(store_code, at, what, cleared) select p_store, p_now, x.w, x.c from (values ('order', n), ('attempt', m), ('account', a)) x(w, c) where x.c > 0;
  return jsonb_build_object('orders', n, 'attempts', m, 'accounts', a);
end $$;
revoke all on function public.customer_data_due(text, integer, timestamptz), public.customer_data_forget(text, bigint[], timestamptz) from public, anon, authenticated;
grant execute on function public.customer_data_due(text, integer, timestamptz), public.customer_data_forget(text, bigint[], timestamptz) to service_role;
