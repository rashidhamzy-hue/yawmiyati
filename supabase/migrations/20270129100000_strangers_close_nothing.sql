-- Session K, attacks 5 and 6.
--   1. Anybody can report page errors with the public key. Alone they no longer make the launch gate red; the owner is told as before, and our own look at the pages decides.
--   2. Looking up an order or "your data with us": a stranger's wrong tries no longer lock the customer out, and right ones are never counted against a shared connection.
--   3. Hiding a store also switches its ordering off: shown again, it opens only through the launch gate.
-- Undo: docs/handoff/undo/strangers-close-nothing-undo.sql. Test: docs/strangers-close-nothing-test.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.launch_lines_now(text, boolean, timestamptz)', $o$(p.kind in ('store_down', 'store_hidden', 'ordering_down', 'orders_unsent', 'store_errors') or$o$, $n$(p.kind in ('store_down', 'store_hidden', 'ordering_down', 'orders_unsent') or (p.kind = 'store_errors' and s.ok is not true) or$n$);
select pg_temp.swap('public.order_status_by_phone(text, text, text, text)', $o$c_per_order constant integer := 5; c_per_phone constant integer := 10; c_per_caller constant integer := 20;$o$, $n$c_per_order constant integer := 5; c_per_phone constant integer := 10; c_per_caller constant integer := 30; c_order_all constant integer := 40; c_phone_all constant integer := 60;$n$);
select pg_temp.swap('public.order_status_by_phone(text, text, text, text)', $o$  if (select count(*) from public.order_lookup_attempts a where a.store_code = p_store and a.order_number = p_order_number and not a.matched and a.created_at > now() - interval '1 hour') >= c_per_order
     or (select count(*) from public.order_lookup_attempts a where a.phone_hash = p_phone_hash and not a.matched and a.created_at > now() - interval '1 hour') >= c_per_phone
     or (select count(*) from public.order_lookup_attempts a where a.caller_hash = p_caller_hash and a.created_at > now() - interval '1 hour') >= c_per_caller then
$o$, $n$  -- Only wrong tries count, and a stranger's wrong tries close the door to the stranger, not to her: the limit for everybody together is far higher.
  if exists (select 1 from (select count(*) as n, count(*) filter (where a.caller_hash = p_caller_hash) as mine from public.order_lookup_attempts a where a.store_code = p_store and a.order_number = p_order_number and not a.matched and a.created_at > now() - interval '1 hour') x where x.mine >= c_per_order or x.n >= c_order_all)
     or exists (select 1 from (select count(*) as n, count(*) filter (where a.caller_hash = p_caller_hash) as mine from public.order_lookup_attempts a where a.phone_hash = p_phone_hash and not a.matched and a.created_at > now() - interval '1 hour') x where x.mine >= c_per_phone or x.n >= c_phone_all)
     or (select count(*) from public.order_lookup_attempts a where a.caller_hash = p_caller_hash and not a.matched and a.created_at > now() - interval '1 hour') >= c_per_caller then
$n$);
select pg_temp.swap('public.customer_take_back(text, text, text, text, text, timestamptz)', $o$c_per_order constant integer := 5; c_per_phone constant integer := 10; c_per_caller constant integer := 20;$o$, $n$c_per_order constant integer := 5; c_per_phone constant integer := 10; c_per_caller constant integer := 30; c_order_all constant integer := 40; c_phone_all constant integer := 60;$n$);
select pg_temp.swap('public.customer_take_back(text, text, text, text, text, timestamptz)', $o$  if (select count(*) from public.order_lookup_attempts a where a.store_code = p_store and a.order_number = p_order_number and not a.matched and a.created_at > now() - interval '1 hour') >= c_per_order
     or (select count(*) from public.order_lookup_attempts a where a.phone_hash = p_phone_hash and not a.matched and a.created_at > now() - interval '1 hour') >= c_per_phone
     or (select count(*) from public.order_lookup_attempts a where a.caller_hash = p_caller_hash and a.created_at > now() - interval '1 hour') >= c_per_caller then
$o$, $n$  -- Only wrong tries count, and a stranger's wrong tries close the door to the stranger, not to her: the limit for everybody together is far higher.
  if exists (select 1 from (select count(*) as n, count(*) filter (where a.caller_hash = p_caller_hash) as mine from public.order_lookup_attempts a where a.store_code = p_store and a.order_number = p_order_number and not a.matched and a.created_at > now() - interval '1 hour') x where x.mine >= c_per_order or x.n >= c_order_all)
     or exists (select 1 from (select count(*) as n, count(*) filter (where a.caller_hash = p_caller_hash) as mine from public.order_lookup_attempts a where a.phone_hash = p_phone_hash and not a.matched and a.created_at > now() - interval '1 hour') x where x.mine >= c_per_phone or x.n >= c_phone_all)
     or (select count(*) from public.order_lookup_attempts a where a.caller_hash = p_caller_hash and not a.matched and a.created_at > now() - interval '1 hour') >= c_per_caller then
$n$);
select pg_temp.swap('public.brain_set_release(text, boolean)', $o$  return p_enabled;$o$, $n$  if not p_enabled then
    update public.stores set checkout_enabled = false where code = p_store and checkout_enabled;
    if found then insert into public.ordering_switch_log(store_code, enabled, changed_by) values (p_store, false, auth.uid()); end if;
  end if;
  return p_enabled;$n$);
drop function pg_temp.swap(text, text, text);
