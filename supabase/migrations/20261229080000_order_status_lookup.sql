-- Order status by order number + phone number, from any device (owner, 26 Dec 2026: "yes, both required").
-- Until now one order's status opened only in the browser that placed it (public_order_status: order number + the
-- order's event id). This adds a second way in for the customer on another phone: the order number AND the phone
-- number the order was placed with. ADDITIVE ONLY: one table, one function. Nothing that exists is changed, nothing
-- is scheduled, ordering stays off. Apply AFTER 20261229070000_order_status_tracking.sql (it calls public_order_status).
--
-- Who may call it: the service role only. Visitors never call it: the order function (Edge Function yawmiyati-order,
-- action "status") does, because the phone is compared as the keyed one-way hash the order was stored with
-- (store_orders.phone_hash), and that key lives only in the function's secrets. No phone number reaches the database.
--
-- Against guessing (order numbers are 7 random digits, phone numbers are half public):
--   · one answer for "no such order", "the phone is not this order's" and "this order was never placed": not_found;
--   · tries are counted, per hour: 5 failed tries on one order number, 10 failed tries with one phone number,
--     20 tries of any kind from one caller (a keyed hash of the address; the address itself is not stored).
--     Over a limit the answer is "limited", whatever was typed, right or wrong, and the try is not counted again;
--   · the answer for a match is exactly public_order_status's: order_number, status, steps. The event id, the hashes
--     and every other column stay inside.
-- The tries are kept one day (deleted here, on the next call), so the table stays small without a scheduled job.

create table public.order_lookup_attempts (
  id bigint generated always as identity primary key,
  store_code text not null references public.stores(code),
  order_number text not null check (order_number ~ '^[A-Z]{2}-[0-9]{7}$'),
  -- The keyed hash of the phone that was typed (the same hash orders are stored with), never the number.
  phone_hash text not null check (phone_hash ~ '^[0-9a-f]{64}$'),
  -- A keyed hash of the caller's address, made by the order function. Not the address.
  caller_hash text not null check (caller_hash ~ '^[0-9a-f]{64}$'),
  matched boolean not null,
  created_at timestamptz not null default now()
);
create index order_lookup_attempts_order on public.order_lookup_attempts (store_code, order_number, created_at);
create index order_lookup_attempts_phone on public.order_lookup_attempts (phone_hash, created_at);
create index order_lookup_attempts_caller on public.order_lookup_attempts (caller_hash, created_at);
create index order_lookup_attempts_created on public.order_lookup_attempts (created_at);
alter table public.order_lookup_attempts enable row level security;
revoke all on public.order_lookup_attempts from public, anon, authenticated;
grant select, insert, delete on public.order_lookup_attempts to service_role;

-- {"result":"found","order":{order_number,status,steps}} | {"result":"not_found"} | {"result":"limited"}
create function public.order_status_by_phone(p_store text, p_order_number text, p_phone_hash text, p_caller_hash text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_order public.store_orders; v_answer jsonb; v_match boolean := false;
  c_per_order constant integer := 5; c_per_phone constant integer := 10; c_per_caller constant integer := 20;
begin
  if coalesce(p_order_number, '') !~ '^[A-Z]{2}-[0-9]{7}$' or coalesce(p_phone_hash, '') !~ '^[0-9a-f]{64}$' or coalesce(p_caller_hash, '') !~ '^[0-9a-f]{64}$'
     or not exists (select 1 from public.stores s where s.code = p_store) then
    return jsonb_build_object('result', 'not_found');
  end if;
  -- One try at a time per order number and per phone: a burst of parallel tries cannot slip past the counts.
  perform pg_advisory_xact_lock(hashtextextended('order_lookup:' || p_store || ':' || p_order_number, 0));
  perform pg_advisory_xact_lock(hashtextextended('order_lookup_phone:' || p_phone_hash, 0));
  delete from public.order_lookup_attempts a where a.created_at < now() - interval '1 day';
  if (select count(*) from public.order_lookup_attempts a where a.store_code = p_store and a.order_number = p_order_number and not a.matched and a.created_at > now() - interval '1 hour') >= c_per_order
     or (select count(*) from public.order_lookup_attempts a where a.phone_hash = p_phone_hash and not a.matched and a.created_at > now() - interval '1 hour') >= c_per_phone
     or (select count(*) from public.order_lookup_attempts a where a.caller_hash = p_caller_hash and a.created_at > now() - interval '1 hour') >= c_per_caller then
    return jsonb_build_object('result', 'limited');
  end if;
  -- The same read whether the order exists or not; the phone is compared as a whole (two 64-character hashes).
  select * into v_order from public.store_orders s where s.store_code = p_store and s.order_number = p_order_number;
  if found and v_order.phone_hash = p_phone_hash then
    -- The steps, exactly as the browser that placed the order gets them. Null for an order that was never placed
    -- (refused by the quality filter, or never reached the order site): that is "not found" too.
    v_answer := public.public_order_status(p_store, v_order.order_number, v_order.event_id);
    v_match := v_answer is not null;
  end if;
  insert into public.order_lookup_attempts(store_code, order_number, phone_hash, caller_hash, matched) values (p_store, p_order_number, p_phone_hash, p_caller_hash, v_match);
  if v_match then
    return jsonb_build_object('result', 'found', 'order', jsonb_build_object('order_number', v_answer->'order_number', 'status', v_answer->'status', 'steps', v_answer->'steps'));
  end if;
  return jsonb_build_object('result', 'not_found');
end $$;
revoke all on function public.order_status_by_phone(text, text, text, text) from public, anon, authenticated;
grant execute on function public.order_status_by_phone(text, text, text, text) to service_role;
