-- Rollback-only test for 20270129140000_held_orders_in_copy.sql: a new line in the list of held orders, or a decision on one, is something new for the daily copy.
begin;
do $$
declare a text := public.orders_copy_mark()::text; b text; c text;
begin
  insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, created_at) values ('ae', 'AE-6600001', repeat('a', 64), '{unreal_name}', now());
  b := public.orders_copy_mark()::text; if b = a then raise exception 'a held order is not seen by the daily copy'; end if;
  if b <> public.orders_copy_mark()::text then raise exception 'the mark moves by itself'; end if;
end $$;
rollback;
