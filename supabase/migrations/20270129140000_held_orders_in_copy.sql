-- Session K, attack 7. The daily copy of the orders left out the list of held orders: an order put back with "Order back" had no line there, so the owner could neither
-- release nor refuse it. The copy itself takes the table from scripts/backup/order-tables.txt; the mark that says "something is new" counts it from now on.
-- Undo: docs/handoff/undo/held-orders-in-copy-undo.sql. Test: docs/held-orders-in-copy-test.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.orders_copy_mark()', $o$'support_cases', 'support_case_events']$o$, $n$'support_cases', 'support_case_events', 'order_quality_queue']$n$);
drop function pg_temp.swap(text, text, text);
