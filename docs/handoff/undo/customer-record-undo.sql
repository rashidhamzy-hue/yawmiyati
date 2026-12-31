-- Takes 20270119090000_customer_record.sql back: the first design's empty list `customers` returns, the customer records go.
-- The records hold closed boxes that nothing else can open: once this has run, they are gone for good. Empty the stores' records on purpose first, or do not run it.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
create table public.customers (
 store_code text not null references public.stores(code),
 id uuid not null default gen_random_uuid(),
 phone_e164 text not null check(phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
 display_name text,
 created_at timestamptz not null default now(),
 primary key(store_code,id), unique(store_code,phone_e164)
);
alter table public.customers enable row level security;
revoke all on public.customers from anon, authenticated;
alter table public.orders add column customer_id uuid;
alter table public.orders add foreign key(store_code,customer_id) references public.customers(store_code,id);
create index orders_customer_history_idx on public.orders(store_code, customer_id, created_at desc);
select pg_temp.swap('public.customer_data_forget(text, bigint[], timestamp with time zone)', $n$  a := 0;$n$, $o$  update public.customers c set display_name = null, phone_e164 = '+999' || lpad((floor(random() * 1e10))::bigint::text, 10, '0')
   where c.store_code = p_store and c.display_name is not null and c.created_at < v_before and not exists (select 1 from public.orders o where o.store_code = c.store_code and o.customer_id = c.id and o.created_at >= v_before);
  get diagnostics a = row_count;$o$);
select pg_temp.swap('public.dashboard_summary(text)', $n$from public.customer_records where$n$, $o$from public.customers where$o$);
drop function public.customer_record_keep(text, text, text, text, timestamptz);
drop table public.customer_records;
notify pgrst, 'reload schema';
