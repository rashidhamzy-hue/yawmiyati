do $$ begin if to_regprocedure('public.customer_records_night(text,integer,timestamptz)') is not null then raise exception 'undo customer-emptying first'; end if; end $$;
-- Undo of 20270119110000_customer_take_back.sql. Run with Staging SQL only after the order function no longer answers the action "mine".
-- Nothing a customer already took back comes back: ended ticks stay ended, emptied records stay empty.
drop function public.customer_deletions_finish(text, integer, timestamptz);
drop function public.customer_take_back(text, text, text, text, text, timestamptz);
drop function public.customer_record_empty(text, text, text, timestamptz);
drop function public.customer_orders_under_way(text, text, timestamptz);
drop table public.customer_request_log;
