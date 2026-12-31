-- One record per customer and store (owner, 31 December 2026; docs/handoff/CUSTOMER-DATA.md). It replaces the first design's list `customers`,
-- which held a name and a phone in plain words and was never filled: there is no second system.
-- A customer is the keyed one-way code of her phone in one store (the same code the orders and customer_risk carry), so the same number written in
-- different ways is one customer. What she typed (name, phone, region, city, address) is kept in one closed box (_shared/crypto/sealed.ts, purpose
-- "customer-record"): the key is a function secret of its own (CUSTOMER_RECORD_KEY) and never reaches the database. Whoever holds the database, or a
-- backup of it, reads no name and no phone here. Only for delivery, returns, recalls and refused parcels.
do $$ begin
  if exists (select 1 from public.customers) or exists (select 1 from public.orders o where o.customer_id is not null) then raise exception 'the old customer list is not empty: look before it is replaced'; end if;
end $$;
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

create table public.customer_records (
  store_code text not null references public.stores(code),
  phone_hash text not null check (phone_hash ~ '^[0-9a-f]{64}$'),
  id uuid not null default gen_random_uuid() unique,
  -- Closed boxes only: the database refuses anything that is not one.
  service_box text check (service_box ~ '^v1\.[0-9a-f]{8}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{20,}$' and length(service_box) <= 30000),
  first_order_at timestamptz not null default now(),
  last_order_at timestamptz not null default now(),
  -- She asked for deletion while an order was under way: the delivery data stays until it is finished.
  delete_asked_at timestamptz,
  service_emptied_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (store_code, phone_hash));
alter table public.customer_records enable row level security;
revoke all on public.customer_records from public, anon, authenticated;
comment on table public.customer_records is 'One customer per store and phone. Name, phone, region, city and address only inside service_box, closed with a key the database never holds.';

-- Kept with her order, by the order function, after the order itself is safe. Only for an order that exists under this very phone.
create function public.customer_record_keep(p_store text, p_phone_hash text, p_order_number text, p_box text, p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from public.store_orders o where o.store_code = p_store and o.order_number = p_order_number and o.phone_hash = p_phone_hash and o.status <> 'refused') then return '{"kept":false,"why":"no_order"}'; end if;
  insert into public.customer_records as c (store_code, phone_hash, service_box, first_order_at, last_order_at, updated_at) values (p_store, p_phone_hash, p_box, p_now, p_now, p_now)
    on conflict (store_code, phone_hash) do update set service_box = excluded.service_box, last_order_at = greatest(c.last_order_at, excluded.last_order_at), delete_asked_at = null, service_emptied_at = null, updated_at = p_now;
  return '{"kept":true}';
end $$;
revoke all on function public.customer_record_keep(text, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.customer_record_keep(text, text, text, text, timestamptz) to service_role;

-- The two places that read the old list.
select pg_temp.swap('public.dashboard_summary(text)', $o$from public.customers where$o$, $n$from public.customer_records where$n$);
select pg_temp.swap('public.customer_data_forget(text, bigint[], timestamp with time zone)', $o$  update public.customers c set display_name = null, phone_e164 = '+999' || lpad((floor(random() * 1e10))::bigint::text, 10, '0')
   where c.store_code = p_store and c.display_name is not null and c.created_at < v_before and not exists (select 1 from public.orders o where o.store_code = c.store_code and o.customer_id = c.id and o.created_at >= v_before);
  get diagnostics a = row_count;$o$, $n$  a := 0;$n$);
alter table public.orders drop column customer_id;
drop table public.customers;
notify pgrst, 'reload schema';
