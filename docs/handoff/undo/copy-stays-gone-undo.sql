-- UNDO of supabase/migrations/20270111140000_copy_stays_gone.sql (docs/handoff/ORDER-NEVER-LOST.md). Not a migration: to use it, copy it to supabase/migrations/
-- under a new time and apply it with Staging SQL. A copy can come back again after the order was confirmed. Tested by scripts/local-db/undo-test.sh.
create function pg_temp.swap(p_fn text, p_now text, p_back text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_now, ''))) / length(p_now);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_now, 90); end if;
  execute replace(d, p_now, p_back);
end $$;
select pg_temp.swap('public.order_begin_safe(text,text,uuid,text,text,text,text,jsonb,jsonb,jsonb)', $n$  select o.created_at, o.status, o.connector_order_id into v_at, v_status, v_site from public.store_orders o where (o.store_code, o.order_number) = (p_store, r->>'order_number') for update;
  if v_status not in ('received', 'failed') then return r || jsonb_build_object('status', v_status, 'connector_order_id', v_site); end if;
$n$, $o$  select o.created_at into v_at from public.store_orders o where (o.store_code, o.order_number) = (p_store, r->>'order_number');
$o$);
select pg_temp.swap('public.order_begin_safe(text,text,uuid,text,text,text,text,jsonb,jsonb,jsonb)', $n$c public.order_copy_rule; v_at timestamptz; v_status text; v_site bigint;
begin$n$, $o$c public.order_copy_rule; v_at timestamptz;
begin$o$);
notify pgrst, 'reload schema';
