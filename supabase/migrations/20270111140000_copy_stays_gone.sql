-- Her details stay deleted (docs/handoff/ORDER-NEVER-LOST.md, section 1). Pressed again in the very moment the order site confirmed the first press,
-- the order still looked unsent, its safe copy was deleted, and then the second press wrote it back: an encrypted copy nobody needs stayed up to 7 days.
-- The order was never sent twice. Now the order's row is locked and read once more before a copy is written: sent or refused meanwhile, no copy.
-- Undo: docs/handoff/undo/copy-stays-gone-undo.sql
set lock_timeout = '10s';
create function pg_temp.swap(p_fn regprocedure, p_old text, p_new text) returns void language plpgsql as $f$
declare d text := pg_get_functiondef(p_fn);
begin
  if (length(d) - length(replace(d, p_old, ''))) / length(p_old) <> 1 then raise exception 'not exactly once in %: %', p_fn, left(p_old, 80); end if;
  execute replace(d, p_old, p_new);
end $f$;

select pg_temp.swap('public.order_begin_safe(text,text,uuid,text,text,text,text,jsonb,jsonb,jsonb)', $o$c public.order_copy_rule; v_at timestamptz;
begin$o$, $n$c public.order_copy_rule; v_at timestamptz; v_status text; v_site bigint;
begin$n$);
select pg_temp.swap('public.order_begin_safe(text,text,uuid,text,text,text,text,jsonb,jsonb,jsonb)', $o$  select o.created_at into v_at from public.store_orders o where (o.store_code, o.order_number) = (p_store, r->>'order_number');
$o$, $n$  select o.created_at, o.status, o.connector_order_id into v_at, v_status, v_site from public.store_orders o where (o.store_code, o.order_number) = (p_store, r->>'order_number') for update;
  if v_status not in ('received', 'failed') then return r || jsonb_build_object('status', v_status, 'connector_order_id', v_site); end if;
$n$);
notify pgrst, 'reload schema';
