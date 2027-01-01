do $$ begin if to_regprocedure('public.order_copies_tell(timestamptz)') is not null then raise exception 'undo orders-not-sent first'; end if; end $$;
-- UNDO of supabase/migrations/20270111100000_order_send_again.sql (docs/handoff/ORDER-NEVER-LOST.md). Not a migration: to use it, copy it to
-- supabase/migrations/ under a new time and apply it with Staging SQL, AFTER the order code before the change is deployed again. Orders still waiting
-- are then no longer sent by themselves: look at `select store_code, order_number from public.order_copies` first. Tested by scripts/local-db/undo-test.sh.
create function pg_temp.swap(p_fn text, p_now text, p_back text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_now, ''))) / length(p_now);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_now, 90); end if;
  execute replace(d, p_now, p_back);
end $$;
select cron.unschedule('yawmiyati-order-send');
select pg_temp.swap('public.owner_channel_tick(timestamptz)', $n$and coalesce(m.lease_until, '-infinity') <= p_now and not exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (m.store_code, m.order_number))) then return 0;$n$, $o$and coalesce(m.lease_until, '-infinity') <= p_now) then return 0;$o$);
select pg_temp.swap('public.owner_order_moves_take(timestamptz)', $n$and coalesce(y.lease_until, '-infinity') <= p_now and not exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (y.store_code, y.order_number)) order by$n$, $o$and coalesce(y.lease_until, '-infinity') <= p_now order by$o$);
select pg_temp.swap('public.owner_order_move_note()', $n$on conflict do nothing;
  if new.status = 'cancelled' then update public.order_copies k set stop_wanted = true, next_at = least(k.next_at, now()) where (k.store_code, k.order_number) = (new.store_code, new.order_ref); end if;
$n$, $o$on conflict do nothing;
$o$);
select pg_temp.swap('public.stock_follow(text, timestamptz)', $n$      left join public.order_copies k on (k.store_code, k.order_number) = (o.store_code, o.order_number)
      left join public.order_quality_queue q on$n$, $o$      left join public.order_quality_queue q on$o$);
select pg_temp.swap('public.stock_follow(text, timestamptz)', $n$             or o.status = 'refused' or (o.status = 'failed' and k.order_number is null and coalesce$n$, $o$             or (o.status = 'failed' and coalesce$o$);
select pg_temp.swap('public.stock_follow(text, timestamptz)', $n$case when h.placed_at < p_now - make_interval(days => r.hold_days) and k.order_number is null then$n$, $o$case when h.placed_at < p_now - make_interval(days => r.hold_days) then$o$);
select pg_temp.swap('public.order_risk(text, text, text, text, jsonb)', $n$(coalesce(o.status, 'sent') <> 'failed' or o.failure like 'unknown%' or exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (o.store_code, o.order_number)))$n$, $o$(coalesce(o.status, 'sent') <> 'failed' or o.failure like 'unknown%')$o$);
select pg_temp.swap('public.public_order_status(text, text, uuid)', $n$  if not found or v_order.status = 'refused' then return null; end if;
  if v_order.status = 'failed' and not exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (v_order.store_code, v_order.order_number)) then return null; end if;$n$, $o$  if not found or v_order.status in ('refused', 'failed') then return null; end if;$o$);
select pg_temp.swap('public.order_attempt_state(text, uuid, text)', $n$and (o.status = 'sent' or (o.status <> 'refused' and exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (o.store_code, o.order_number))))$n$, $o$and o.status = 'sent'$o$);
select pg_temp.swap('public.order_begin_safe(text, text, uuid, text, text, text, text, jsonb, jsonb, jsonb)', $n$box, created_at, delete_after, next_at) values (p_store, r->>'order_number', p_copy, v_at, v_at + make_interval(days => c.keep_days), public.order_send_next(v_at, now()))$n$, $o$box, created_at, delete_after) values (p_store, r->>'order_number', p_copy, v_at, v_at + make_interval(days => c.keep_days))$o$);
CREATE OR REPLACE FUNCTION public.order_finish(p_store text, p_order_number text, p_connector_order_id bigint, p_failure text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.store_orders o
     set status = case when p_connector_order_id is not null then 'sent' else 'failed' end,
         connector_order_id = coalesce(p_connector_order_id, o.connector_order_id),
         -- 'unknown': the site gave no clear answer and may still be making it. Nobody sends again before the lease ends.
         sending_until = case when p_connector_order_id is null and p_failure like 'unknown%' then o.sending_until end,
         sent_at = case when p_connector_order_id is not null then now() else o.sent_at end, failure = left(p_failure, 200)
   where o.store_code = p_store and o.order_number = p_order_number and o.status in ('received', 'failed');
  return found;
end $function$;
drop function public.order_send_tick(timestamptz);
drop function public.order_send_take(text, text);
drop function public.order_stopped(text, text);
drop function public.order_send_due(integer, timestamptz);
drop function public.order_send_next(timestamptz, timestamptz);
alter table public.order_copies drop column next_at, drop column stop_wanted;
notify pgrst, 'reload schema';
