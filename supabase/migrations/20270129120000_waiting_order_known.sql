-- Session K, attack 4. While the order site is down an order is safe with us and goes out by itself. The order page and the look-up knew it; the e-mail draft said
-- "number and phone do not fit", and "delete my data" answered "done" although a parcel was still to come. Both now know it. A status we cannot read is "placed" in the
-- e-mail draft too, as on the order page.
-- Undo: docs/handoff/undo/waiting-order-known-undo.sql. Test: docs/waiting-order-known-test.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.mail_order(text, text, text)', $o$jsonb_build_object('status', coalesce(t.status, 'placed'), 'at', case coalesce(t.status, 'placed') when$o$, $n$jsonb_build_object('status', coalesce(nullif(t.status, 'unknown'), 'placed'), 'at', case coalesce(nullif(t.status, 'unknown'), 'placed') when$n$);
select pg_temp.swap('public.mail_order(text, text, text)', $o$o.status not in ('refused', 'failed')$o$, $n$o.status <> 'refused' and (o.status <> 'failed' or exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (o.store_code, o.order_number)))$n$);
select pg_temp.swap('public.customer_orders_under_way(text, text, timestamptz)', $o$s.status in ('received', 'sent')$o$, $n$(s.status in ('received', 'sent') or (s.status = 'failed' and exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (s.store_code, s.order_number))))$n$);
drop function pg_temp.swap(text, text, text);
