-- Takes back 20270129120000_waiting_order_known.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.customer_orders_under_way(text, text, timestamptz)', $o$(s.status in ('received', 'sent') or (s.status = 'failed' and exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (s.store_code, s.order_number))))$o$, $n$s.status in ('received', 'sent')$n$);
select pg_temp.swap('public.mail_order(text, text, text)', $o$o.status <> 'refused' and (o.status <> 'failed' or exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (o.store_code, o.order_number)))$o$, $n$o.status not in ('refused', 'failed')$n$);
select pg_temp.swap('public.mail_order(text, text, text)', $o$jsonb_build_object('status', coalesce(nullif(t.status, 'unknown'), 'placed'), 'at', case coalesce(nullif(t.status, 'unknown'), 'placed') when$o$, $n$jsonb_build_object('status', coalesce(t.status, 'placed'), 'at', case coalesce(t.status, 'placed') when$n$);
drop function pg_temp.swap(text, text, text);
