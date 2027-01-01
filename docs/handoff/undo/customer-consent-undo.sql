do $$ begin if to_regprocedure('public.customer_take_back(text,text,text,text,text,timestamptz)') is not null then raise exception 'undo customer-take-back first'; end if; end $$;
-- Takes 20270119100000_customer_consent.sql back: every tick and every marketing box is gone for good, the record itself stays.
drop function public.customer_record_keep(text, text, text, text, text, jsonb, timestamptz);
drop table public.customer_consents;
alter table public.customer_records drop column marketing_box;
create function public.customer_record_keep(p_store text, p_phone_hash text, p_order_number text, p_box text, p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from public.store_orders o where o.store_code = p_store and o.order_number = p_order_number and o.phone_hash = p_phone_hash and o.status <> 'refused') then return '{"kept":false,"why":"no_order"}'; end if;
  insert into public.customer_records as c (store_code, phone_hash, service_box, first_order_at, last_order_at, updated_at) values (p_store, p_phone_hash, p_box, p_now, p_now, p_now)
    on conflict (store_code, phone_hash) do update set service_box = excluded.service_box, last_order_at = greatest(c.last_order_at, excluded.last_order_at), delete_asked_at = null, service_emptied_at = null, updated_at = p_now;
  return '{"kept":true}';
end $$;
revoke all on function public.customer_record_keep(text, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.customer_record_keep(text, text, text, text, timestamptz) to service_role;
notify pgrst, 'reload schema';
