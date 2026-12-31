-- Undo of 20270120100000_customer_page.sql. Run with Staging SQL only after the owner's customer page is no longer deployed.
-- The owner's notes go with the column: they are sealed and cannot be read without the key anyway.
drop trigger customer_note_follows on public.customer_records;
drop function public.customer_note_follows();
drop function public.owner_customer_note(text, uuid, text);
drop function public.owner_customer(text, text, text);
alter table public.customer_records drop column note_box;
-- As it was after 20270119110000.
CREATE OR REPLACE FUNCTION public.customer_record_empty(p_store text, p_phone_hash text, p_why text, p_now timestamp with time zone DEFAULT now())
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.customer_consents c set ended_at = p_now, ended_why = p_why where c.store_code = p_store and c.phone_hash = p_phone_hash and c.ended_at is null;
  update public.customer_records r set service_box = null, marketing_box = null, service_emptied_at = p_now, updated_at = p_now where r.store_code = p_store and r.phone_hash = p_phone_hash;
  delete from public.order_copies k using public.store_orders s where s.store_code = p_store and s.phone_hash = p_phone_hash and k.store_code = s.store_code and k.order_number = s.order_number;
end $function$;
