-- One internet connection is many people: a whole mobile network can share one address. It alone never refuses an order, and it never
-- tips a doubtful one into a refusal: the order is sent, or it waits for the owner. And nothing cancels a waiting order by itself any
-- more: the owner is reminded every day until it is decided. docs/handoff/ORDER-NEVER-LOST.md, section 6. Undo: docs/handoff/undo/shared-connection-undo.sql
set lock_timeout = '10s';
create function pg_temp.swap(p_fn regprocedure, p_old text, p_new text) returns void language plpgsql as $f$
declare d text := pg_get_functiondef(p_fn);
begin
  if (length(d) - length(replace(d, p_old, ''))) / length(p_old) <> 1 then raise exception 'not exactly once in %: %', p_fn, left(p_old, 80); end if;
  execute replace(d, p_old, p_new);
end $f$;

select pg_temp.swap('public.order_risk(text,text,text,text,jsonb)', $o$  if v_flood then v_false := v_false + strong; end if;
$o$, $n$  -- Nothing about the connection or the kind of phone is counted here: neighbours share both.
$n$);

/* A waiting order is reminded about after some hours and then every day, until it is decided. With the owner's rule on
   (order_safety.decide_unanswered) an order that is only unusual goes to Taager, whose call is the last check. No rule cancels one. */
create or replace function public.order_unanswered(p_now timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $function$
declare s public.order_safety; q record; v_linked boolean := (select c.tg_user is not null from public.owner_channel c); v_n integer; v_done jsonb := '[]';
begin
  select * into s from public.order_safety;
  for q in select x.* from public.order_quality_queue x join public.store_orders o on (o.store_code, o.order_number) = (x.store_code, x.order_ref)
            where s.decide_unanswered and x.status = 'waiting' and x.created_at <= p_now - make_interval(hours => s.decide_hours)
              -- Only when nothing about it looks false, repeated or crowded, and when it did reach the order site.
              and o.status = 'sent' and not x.reasons && array['duplicate_order', 'refused_before', 'cancelled_before', 'no_answer_before', 'unreal_name', 'unreal_phone', 'robot', 'robot_unproved', 'connection_flood', 'trouble_connection', 'invalid_name', 'too_many_orders_phone']
            order by x.created_at limit 200 for update of x skip locked loop
    perform set_config('ym.owner_via', 'telegram', true); -- the trigger's own line would say "admin"
    update public.order_quality_queue x set status = 'released', decided_by = null, decided_at = p_now where x.id = q.id and x.status = 'waiting';
    perform set_config('ym.owner_via', '', true);
    update public.owner_actions a set choice = 'released', decided_at = p_now where a.type = 'order_held' and a.payload->>'queue' = q.id::text and a.choice is null;
    insert into public.owner_channel_log(at, via, store_code, what, subject) values (p_now, 'rule', q.store_code, 'Held order: Send to Taager', q.order_ref);
    v_done := v_done || jsonb_build_object('store', q.store_code, 'order', q.order_ref, 'done', 'released');
  end loop;
  if v_linked and jsonb_array_length(v_done) > 0 then
    perform public.owner_channel_put(p_now, 'held_decided', null, 'held_decided:' || extract(epoch from p_now)::bigint, jsonb_build_object('rows', (select jsonb_agg(x) from (select x from jsonb_array_elements(v_done) x limit 10) y), 'all', jsonb_array_length(v_done))); end if;
  -- One message for all of them, once a day: an order that starts to wait too long brings the others with it.
  if v_linked and exists (select 1 from public.order_quality_queue x where x.status = 'waiting' and x.created_at <= p_now - make_interval(hours => s.remind_hours) and (x.reminded_at is null or x.reminded_at <= p_now - interval '24 hours'))
     and not exists (select 1 from public.order_quality_queue x where x.status = 'waiting' and x.reminded_at > p_now - make_interval(hours => s.remind_hours)) then
    update public.order_quality_queue x set reminded_at = p_now where x.status = 'waiting' and x.created_at <= p_now - make_interval(hours => s.remind_hours);
    select count(*) into v_n from public.order_quality_queue x where x.status = 'waiting';
    perform public.owner_channel_put(p_now, 'held_reminder', null, 'held_reminder:' || extract(epoch from p_now)::bigint, jsonb_build_object('orders', v_n,
      'oldest', (select min(x.created_at) from public.order_quality_queue x where x.status = 'waiting'), 'rule', s.decide_unanswered)); end if;
  return v_done;
end $function$;
revoke all on function public.order_unanswered(timestamptz) from public, anon, authenticated, service_role;
notify pgrst, 'reload schema';
