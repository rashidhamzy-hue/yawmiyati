-- Refuses while a newer migration has changed one of these functions: this file writes them back whole and would take that change away too.
do $$ declare r record; begin for r in select * from (values
  ('public.order_risk(text,text,text,text,jsonb)', 'd34144b0badbed53fe8ad8d5fa8c43de'),
  ('public.order_unanswered(timestamp with time zone)', '8fa54049feebecf6b326cb87bfcd7fe1')) v(fn, was) loop
  if to_regprocedure(r.fn) is null or (select md5(p.prosrc) from pg_proc p where p.oid = to_regprocedure(r.fn)) <> r.was then raise exception 'undo the newer migrations first: % was changed after this one', r.fn; end if; end loop; end $$;
-- UNDO of supabase/migrations/20270111120000_shared_connection.sql (docs/handoff/ORDER-NEVER-LOST.md). Not a migration: to use it, copy it to supabase/migrations/
-- under a new time and apply it with Staging SQL. The connection counts towards a refusal again, and the waiting rule cancels again. Tested by scripts/local-db/undo-test.sh.
create function pg_temp.swap(p_fn text, p_now text, p_back text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_now, ''))) / length(p_now);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_now, 90); end if;
  execute replace(d, p_now, p_back);
end $$;
select pg_temp.swap('public.order_risk(text,text,text,text,jsonb)', $n$  -- Nothing about the connection or the kind of phone is counted here: neighbours share both.
$n$, $o$  if v_flood then v_false := v_false + strong; end if;
$o$);
/* Reminded once. Then, only when the owner has said yes to the rule (order_safety.decide_unanswered): an order that is only
   unusual goes to Taager, whose call is the last check; one that looks false or repeated is cancelled. */
create or replace function public.order_unanswered(p_now timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = '' as $function$
declare s public.order_safety; q record; v_do text; v_linked boolean := (select c.tg_user is not null from public.owner_channel c); v_n integer; v_done jsonb := '[]';
begin
  select * into s from public.order_safety;
  for q in select x.*, o.status as sent from public.order_quality_queue x left join public.store_orders o on (o.store_code, o.order_number) = (x.store_code, x.order_ref)
            where s.decide_unanswered and x.status = 'waiting' and x.created_at <= p_now - make_interval(hours => s.decide_hours) order by x.created_at limit 200 for update of x skip locked loop
    -- Sent only when nothing about it looks false or repeated, and when it did reach the order site.
    v_do := case when coalesce(q.sent, '') = 'sent' and not q.reasons && array['duplicate_order', 'refused_before', 'cancelled_before', 'no_answer_before', 'unreal_name', 'unreal_phone', 'robot', 'robot_unproved', 'connection_flood', 'trouble_connection', 'invalid_name'] then 'released' else 'cancelled' end;
    perform set_config('ym.owner_via', 'telegram', true); -- the trigger's own line would say "admin"
    update public.order_quality_queue x set status = v_do, decided_by = null, decided_at = p_now where x.id = q.id and x.status = 'waiting';
    perform set_config('ym.owner_via', '', true);
    update public.owner_actions a set choice = v_do, decided_at = p_now where a.type = 'order_held' and a.payload->>'queue' = q.id::text and a.choice is null;
    insert into public.owner_channel_log(at, via, store_code, what, subject) values (p_now, 'rule', q.store_code, 'Held order: ' || case v_do when 'released' then 'Send to Taager' else 'Cancel' end, q.order_ref);
    v_done := v_done || jsonb_build_object('store', q.store_code, 'order', q.order_ref, 'done', v_do);
  end loop;
  if v_linked and jsonb_array_length(v_done) > 0 then
    perform public.owner_channel_put(p_now, 'held_decided', null, 'held_decided:' || extract(epoch from p_now)::bigint, jsonb_build_object('rows', (select jsonb_agg(x) from (select x from jsonb_array_elements(v_done) x limit 10) y), 'all', jsonb_array_length(v_done))); end if;
  if v_linked then
    with r as (update public.order_quality_queue x set reminded_at = p_now where x.status = 'waiting' and x.reminded_at is null and x.created_at <= p_now - make_interval(hours => s.remind_hours) returning 1) select count(*) into v_n from r;
    if v_n > 0 then perform public.owner_channel_put(p_now, 'held_reminder', null, 'held_reminder:' || extract(epoch from p_now)::bigint, jsonb_build_object('orders', (select count(*) from public.order_quality_queue x where x.status = 'waiting'),
      'hours', case when s.decide_unanswered then s.decide_hours - s.remind_hours end)); end if;
  end if;
  return v_done;
end $function$;
revoke all on function public.order_unanswered(timestamptz) from public, anon, authenticated, service_role;
notify pgrst, 'reload schema';
