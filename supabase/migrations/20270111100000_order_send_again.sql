-- An order that did not reach the order site is sent again by itself (30 Dec 2026, docs/handoff/ORDER-NEVER-LOST.md, piece 2).
-- With the safe copy (20270111090000) nobody has to press again: the order function answers the shopper from our own record and hands the order
-- over in the background; whatever is not confirmed is tried again 1, 5 and 15 minutes after the order, then every hour, until the copy ends.
--   * The table order_copies is the waiting list: a row = an order the order site has not confirmed.
--   * One sender at a time, as before (order_send_claim); a second try always looks first whether the order is there already.
--   * When one order gets through, the other waiting orders of that store go at once: the site works again.
--   * An order the owner cancelled before it arrived is not sent. If an earlier try may have made it, the site is asked first.
--   * Its pieces stay kept while it waits, and it is an order for every other rule: her order page shows it, the same basket again is a repeat.
-- The function that sends: yawmiyati-order-send, called by the scheduler only when something is due. Undo: docs/handoff/undo/order-send-again-undo.sql.
-- Test: docs/order-send-again-test.sql, scripts/order-never-lost-sim.ts.

create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_old, 90); end if;
  execute replace(d, p_old, p_new);
end $$;

alter table public.order_copies add column next_at timestamptz not null default now() + interval '1 minute', add column stop_wanted boolean not null default false;
create index order_copies_next on public.order_copies (next_at);

-- 1, 5 and 15 minutes after the order, then every hour.
create function public.order_send_next(p_created timestamptz, p_now timestamptz) returns timestamptz language sql immutable set search_path = '' as $$
  select case when p_now < p_created + interval '1 minute' then p_created + interval '1 minute' when p_now < p_created + interval '5 minutes' then p_created + interval '5 minutes'
    when p_now < p_created + interval '15 minutes' then p_created + interval '15 minutes'
    else p_created + interval '15 minutes' + interval '1 hour' * (floor(extract(epoch from p_now - p_created - interval '15 minutes') / 3600) + 1) end $$;

create or replace function public.order_finish(p_store text, p_order_number text, p_connector_order_id bigint, p_failure text default null) returns boolean
language plpgsql security definer set search_path = '' as $function$
begin
  update public.store_orders o
     set status = case when p_connector_order_id is not null then 'sent' else 'failed' end,
         connector_order_id = coalesce(p_connector_order_id, o.connector_order_id),
         -- 'unknown': the site gave no clear answer and may still be making it. Nobody sends again before the lease ends.
         sending_until = case when p_connector_order_id is null and p_failure like 'unknown%' then o.sending_until end,
         sent_at = case when p_connector_order_id is not null then now() else o.sent_at end, failure = left(p_failure, 200)
   where o.store_code = p_store and o.order_number = p_order_number and o.status in ('received', 'failed');
  if not found then return false; end if;
  if p_connector_order_id is null then
    update public.order_copies k set next_at = greatest(public.order_send_next(k.created_at, now()), o.sending_until) from public.store_orders o
     where (k.store_code, k.order_number) = (p_store, p_order_number) and (o.store_code, o.order_number) = (p_store, p_order_number);
  else
    -- The site takes orders again: the others need not wait for their hour. An order the site clearly refused for itself keeps its own time.
    update public.order_copies k set next_at = now() where k.store_code = p_store and k.order_number in (
      select x.order_number from public.order_copies x join public.store_orders o using (store_code, order_number)
       where x.store_code = p_store and x.next_at > now() and o.status = 'failed' and coalesce(o.sending_until, '-infinity') <= now() and coalesce(o.failure, '') !~ '^connector_(400|404|422)'
       order by x.order_number for update of x skip locked);
  end if;
  return true;
end $function$;

-- What is due, the longest waiting first, at most p_each of one store.
create function public.order_send_due(p_each integer default 60, p_now timestamptz default now()) returns jsonb language sql stable security definer set search_path = '' as $function$
  select coalesce(jsonb_agg(jsonb_build_object('store', x.store_code, 'order', x.order_number) order by x.next_at, x.order_number), '[]') from (
    select k.store_code, k.order_number, k.next_at, row_number() over (partition by k.store_code order by k.next_at, k.order_number) as place
      from public.order_copies k join public.store_orders o using (store_code, order_number)
     where k.next_at <= p_now and k.delete_after > p_now and o.status in ('received', 'failed') and coalesce(o.sending_until, '-infinity') <= p_now) x where x.place <= p_each $function$;

-- Everything needed to send one order again; the lease is taken with it. 'stop' = the owner does not want it any more: only look, never make.
create function public.order_send_take(p_store text, p_order_number text) returns jsonb language plpgsql security definer set search_path = '' as $function$
declare c jsonb; o public.store_orders; k public.order_copies; v_decided text;
begin
  select * into k from public.order_copies x where (x.store_code, x.order_number) = (p_store, p_order_number);
  if not found then return '{"state":"no"}'; end if;
  c := public.order_send_claim(p_store, p_order_number);
  if c->>'state' <> 'send' then return c; end if;
  select * into o from public.store_orders x where (x.store_code, x.order_number) = (p_store, p_order_number);
  select q.status into v_decided from public.order_quality_queue q where (q.store_code, q.order_ref) = (p_store, p_order_number);
  if k.stop_wanted and not (c->>'look')::boolean then perform public.order_stopped(p_store, p_order_number); return '{"state":"no"}'; end if;
  return c || jsonb_build_object('stop', k.stop_wanted, 'event_id', o.event_id, 'box', k.box, 'source', o.source,
    -- A held order the owner released meanwhile goes as an ordinary one.
    'action', case when o.gate_action = 'allow' or v_decided = 'released' then 'allow' else 'hold' end,
    'quote', jsonb_build_object('items', o.items, 'subtotal_minor', o.subtotal_minor, 'saving_minor', o.saving_minor, 'delivery_minor', o.delivery_minor, 'total_minor', o.total_minor, 'free_delivery', coalesce(o.free_delivery, '')));
end $function$;
-- The owner stopped it and the order site does not have it: it was never placed. The trigger of 20270111090000 deletes the copy.
create function public.order_stopped(p_store text, p_order_number text) returns boolean language plpgsql security definer set search_path = '' as $function$
begin
  update public.store_orders o set status = 'refused', failure = 'stopped by the owner', sending_until = null
   where o.store_code = p_store and o.order_number = p_order_number and o.status in ('received', 'failed') and exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (p_store, p_order_number) and k.stop_wanted);
  return found;
end $function$;

-- The first sending is the order function's own; the first try after it comes one minute after the order.
select pg_temp.swap('public.order_begin_safe(text, text, uuid, text, text, text, text, jsonb, jsonb, jsonb)', $o$box, created_at, delete_after) values (p_store, r->>'order_number', p_copy, v_at, v_at + make_interval(days => c.keep_days))$o$,
  $n$box, created_at, delete_after, next_at) values (p_store, r->>'order_number', p_copy, v_at, v_at + make_interval(days => c.keep_days), public.order_send_next(v_at, now()))$n$);
-- Her order is taken from the moment we answer: her page shows it, and a press after a lost answer gives the same order back.
select pg_temp.swap('public.order_attempt_state(text, uuid, text)', $o$and o.status = 'sent'$o$,
  $n$and (o.status = 'sent' or (o.status <> 'refused' and exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (o.store_code, o.order_number))))$n$);
select pg_temp.swap('public.public_order_status(text, text, uuid)', $o$  if not found or v_order.status in ('refused', 'failed') then return null; end if;$o$,
  $n$  if not found or v_order.status = 'refused' then return null; end if;
  if v_order.status = 'failed' and not exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (v_order.store_code, v_order.order_number)) then return null; end if;$n$);
-- It will arrive, so the same basket again is a repeat.
select pg_temp.swap('public.order_risk(text, text, text, text, jsonb)', $o$(coalesce(o.status, 'sent') <> 'failed' or o.failure like 'unknown%')$o$,
  $n$(coalesce(o.status, 'sent') <> 'failed' or o.failure like 'unknown%' or exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (o.store_code, o.order_number)))$n$);
-- Its pieces stay kept while it waits, however long; an order that was stopped gives them back.
select pg_temp.swap('public.stock_follow(text, timestamptz)', $o$case when h.placed_at < p_now - make_interval(days => r.hold_days) then$o$, $n$case when h.placed_at < p_now - make_interval(days => r.hold_days) and k.order_number is null then$n$);
select pg_temp.swap('public.stock_follow(text, timestamptz)', $o$             or (o.status = 'failed' and coalesce$o$, $n$             or o.status = 'refused' or (o.status = 'failed' and k.order_number is null and coalesce$n$);
select pg_temp.swap('public.stock_follow(text, timestamptz)', $o$      left join public.order_quality_queue q on$o$, $n$      left join public.order_copies k on (k.store_code, k.order_number) = (o.store_code, o.order_number)
      left join public.order_quality_queue q on$n$);

-- The owner decides about a held order that is still on its way: "send" waits for it to arrive (it goes as an ordinary order), "cancel" stops it.
select pg_temp.swap('public.owner_order_move_note()', $o$on conflict do nothing;
$o$, $n$on conflict do nothing;
  if new.status = 'cancelled' then update public.order_copies k set stop_wanted = true, next_at = least(k.next_at, now()) where (k.store_code, k.order_number) = (new.store_code, new.order_ref); end if;
$n$);
select pg_temp.swap('public.owner_order_moves_take(timestamptz)', $o$and coalesce(y.lease_until, '-infinity') <= p_now order by$o$,
  $n$and coalesce(y.lease_until, '-infinity') <= p_now and not exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (y.store_code, y.order_number)) order by$n$);
select pg_temp.swap('public.owner_channel_tick(timestamptz)', $o$and coalesce(m.lease_until, '-infinity') <= p_now) then return 0;$o$,
  $n$and coalesce(m.lease_until, '-infinity') <= p_now and not exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (m.store_code, m.order_number))) then return 0;$n$);

-- Every minute, and only when something is due: the function that sends is called with the scheduler's own secret.
create function public.order_send_tick(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $function$
declare v_url text; v_secret text; n integer := jsonb_array_length(public.order_send_due(60, p_now));
begin
  if n = 0 then return 0; end if;
  begin
    select regexp_replace(decrypted_secret, '/[^/]+/?$', '/yawmiyati-order-send') into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  begin
    perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret), body := '{"action":"tick"}'::jsonb, timeout_milliseconds := 60000);
  exception when undefined_function or invalid_schema_name then return 0; end;
  return n;
end $function$;

revoke all on function public.order_send_next(timestamptz, timestamptz), public.order_send_due(integer, timestamptz), public.order_send_take(text, text), public.order_stopped(text, text), public.order_send_tick(timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.order_send_due(integer, timestamptz), public.order_send_take(text, text), public.order_stopped(text, text) to service_role;
select cron.schedule('yawmiyati-order-send', '* * * * *', 'select public.order_send_tick();');
notify pgrst, 'reload schema';
