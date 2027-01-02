-- Undo of 20270206120000_sales_back.sql. Deploy yawmiyati-ads from a state before it first: it asks for sales_back_take.
do $$ declare d text := pg_get_functiondef('public.tracking_tick()'::regprocedure); a text := $b$if public.sales_back_collect(now()) = 0 and not exists (select 1 from public.sales_back b where b.sent_at is null and b.gave_up_at is null) and public.tracking_reconcile_days(now()) = '[]'::jsonb then$b$;
begin if position(a in d) = 0 then raise exception 'tracking_tick has changed since'; end if; execute replace(d, a, $a$if public.tracking_reconcile_days(now()) = '[]'::jsonb then$a$); end $$;
drop function public.sales_back_take(timestamptz), public.sales_back_collect(timestamptz), public.sales_back_done(text, boolean, text, timestamptz);
drop table public.sales_back;
delete from public.tracking_switches where key = 'sales_back';
alter table public.tracking_switches drop constraint tracking_switches_key_check;
alter table public.tracking_switches add constraint tracking_switches_key_check check (key in ('tiktok', 'feed_snapchat', 'feed_tiktok', 'feed_google', 'order_source', 'reconcile', 'source_report'));
