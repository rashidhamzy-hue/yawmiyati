-- UNDO of supabase/migrations/20270111130000_held_no_stock.sql (docs/handoff/ORDER-NEVER-LOST.md). Not a migration: to use it, copy it to supabase/migrations/
-- under a new time and apply it with Staging SQL. Waiting orders reserve their pieces again when they come in. Tested by scripts/local-db/undo-test.sh.
create function pg_temp.swap(p_fn text, p_now text, p_back text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_now, ''))) / length(p_now);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_now, 90); end if;
  execute replace(d, p_now, p_back);
end $$;
select pg_temp.swap('public.order_unanswered(timestamptz)', $n$    continue when public.order_stock_take(q.store_code, q.order_ref) is not null;
    perform set_config('ym.owner_via', 'telegram', true); -- the trigger's own line would say "admin"
$n$, $o$    perform set_config('ym.owner_via', 'telegram', true); -- the trigger's own line would say "admin"
$o$);
select pg_temp.swap('public.order_unanswered(timestamptz)', $n$'invalid_name', 'too_many_orders_phone', 'too_many_pieces_phone']$n$, $o$'invalid_name', 'too_many_orders_phone']$o$);
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $n$v_res := public.brain_order_queue_decide(a.store_code, q.id, p_choice, a.payload ? 'short'); perform set_config('ym.owner_via', '', true);
    -- Too few pieces are left: asked once more, with the figures. The next "yes" sends it anyway.
    if v_res ? 'short' then
      update public.owner_actions x set payload = x.payload || jsonb_build_object('short', v_res->'short') where x.id = a.id; perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true);
      return v_info || jsonb_build_object('state', 'ask', 'choice', p_choice, 'label', 'Send it anyway', 'ask', format('Only %s of %s pieces are left for this order: %s. Taager may not be able to send it all. Send it anyway?', v_res->'short'->>'can', v_res->'short'->>'asked', v_res->'short'->>'title'));
    end if;$n$, $o$perform public.brain_order_queue_decide(a.store_code, q.id, p_choice); perform set_config('ym.owner_via', '', true);$o$);
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $n$q public.order_quality_queue; v_info jsonb; v_res jsonb;$n$, $o$q public.order_quality_queue; v_info jsonb;$o$);
select pg_temp.swap('public.order_risk(text,text,text,text,jsonb)', $n$'too_many_orders_phone', 'too_many_pieces_phone', 'connection_flood', 'trouble_connection', 'very_large_order'$n$, $o$'too_many_orders_phone', 'connection_flood', 'trouble_connection', 'very_large_order'$o$);
select pg_temp.swap('public.order_risk(text,text,text,text,jsonb)', $n$  -- Pieces this phone keeps from others: its reserved ones that Taager has not taken yet, and the ones of this order. Per phone only, never per connection.
  if coalesce((select k.enabled from public.stock_rules k where k.store_code = p_store), false) then
    select coalesce(sum(h.pieces), 0) into v_n from public.stock_holds h join public.store_orders o on (o.store_code, o.order_number) = (h.store_code, h.order_number)
     where o.phone_hash = p_phone_hash and h.released_at is null and h.taken_at is null;
    if v_n + coalesce((p_facts->>'pieces')::integer, 0) >= (r->>'phone_pieces')::integer then v_signs := v_signs || 'too_many_pieces_phone'::text; v_points := v_points + strong; end if;
  end if;
  if v_conn ~ '^[0-9a-f]{64}$' then
    select count(*) into v_n from public.order_attempts a where a.connection_hash$n$, $o$  if v_conn ~ '^[0-9a-f]{64}$' then
    select count(*) into v_n from public.order_attempts a where a.connection_hash$o$);
select pg_temp.swap('public.owner_stock_set(text,text,text)', $n$o.created_at > now() - interval '45 days' and not exists (select 1 from public.order_quality_queue q where (q.store_code, q.order_ref) = (o.store_code, o.order_number) and q.status <> 'released') group by$n$, $o$o.created_at > now() - interval '45 days' group by$o$);
select pg_temp.swap('public.order_attempt_open(text,uuid,text)', $n$     and (o.gate_action = 'hold' or exists (select 1 from public.stock_holds h where h.store_code = o.store_code and h.order_number = o.order_number and h.released_at is null))$n$, $o$     and exists (select 1 from public.stock_holds h where h.store_code = o.store_code and h.order_number = o.order_number and h.released_at is null)$o$);
select pg_temp.swap('public.order_begin(text,uuid,text,text,text,text,jsonb,jsonb,jsonb)', $n$    -- Doubtful: only looked whether the pieces are there. They stay free for others until the order is sent on (order_stock_take).
    v_short := case when v_action = 'hold' then public.stock_short_now(p_store, p_quote->'items') else public.stock_reserve(p_store, v_number, p_quote->'items') end;$n$, $o$    v_short := public.stock_reserve(p_store, v_number, p_quote->'items');$o$);
select pg_temp.swap('public.order_begin(text,uuid,text,text,text,text,jsonb,jsonb,jsonb)', $n$    -- An order that waits for the owner has no pieces, and pressing again gives it none.
    if v_stock and v_row.status in ('received', 'failed') and not exists (select 1 from public.order_quality_queue q where (q.store_code, q.order_ref) = (p_store, v_row.order_number) and q.status <> 'released') then$n$, $o$    if v_stock and v_row.status in ('received', 'failed') then$o$);
drop function public.brain_order_queue_decide(text, uuid, text, boolean);
create function public.brain_order_queue_decide(p_store text, p_id uuid, p_decision text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_ref text;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_decision not in ('released', 'cancelled') then raise exception 'invalid_decision' using errcode = '22023'; end if;
  update public.order_quality_queue set status = p_decision, decided_by = auth.uid(), decided_at = now()
   where store_code = p_store and id = p_id and status = 'waiting' returning order_ref into v_ref;
  if v_ref is null then raise exception 'unknown_or_decided' using errcode = '22023'; end if;
  return jsonb_build_object('order_ref', v_ref, 'status', p_decision);
end $$;
revoke all on function public.brain_order_queue_decide(text, uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.brain_order_queue_decide(text, uuid, text) to authenticated;
drop function public.order_stock_take(text, text, boolean);
drop function public.stock_short_now(text, jsonb);
delete from public.order_safety_rules where key = 'phone_pieces';
notify pgrst, 'reload schema';
