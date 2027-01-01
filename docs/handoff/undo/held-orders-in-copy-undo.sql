-- Takes back 20270129140000_held_orders_in_copy.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.orders_copy_mark()', $o$'support_cases', 'support_case_events', 'order_quality_queue']$o$, $n$'support_cases', 'support_case_events']$n$);
drop function pg_temp.swap(text, text, text);
