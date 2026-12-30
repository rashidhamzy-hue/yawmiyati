-- A doubtful order takes no pieces from other customers while it waits. When it is sent on, its pieces are checked and reserved then; too few left: the
-- order keeps waiting and the owner decides. Pieces one phone number can keep reserved have a limit of their own, never counted per connection: above it
-- an order waits. docs/handoff/ORDER-NEVER-LOST.md, section 7. Undo: docs/handoff/undo/held-no-stock-undo.sql
set lock_timeout = '10s';
create function pg_temp.swap(p_fn regprocedure, p_old text, p_new text) returns void language plpgsql as $f$
declare d text := pg_get_functiondef(p_fn);
begin
  if (length(d) - length(replace(d, p_old, ''))) / length(p_old) <> 1 then raise exception 'not exactly once in %: %', p_fn, left(p_old, 80); end if;
  execute replace(d, p_old, p_new);
end $f$;

-- The exact limit is drawn here, lives only in the database and is read only by the owner (order_safety_rules).
insert into public.order_safety_rules(key, what, low, high, value)
select k, w, l, h, l + floor(random() * (h - l + 1))::integer from (values ('phone_pieces', 'Pieces reserved for one phone number at a time that are too many', 40, 60)) x(k, w, l, h);

/* Would these pieces fit now? Null: yes, or the store does not count pieces. Else {"slug","can"} of the scarcest product. Nothing is reserved. */
create function public.stock_short_now(p_store text, p_items jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $function$
declare v_missing text[];
begin
  if not coalesce((select r.enabled from public.stock_rules r where r.store_code = p_store), false) then return null; end if;
  select array_agg(distinct x.part) into v_missing from public.stock_need(p_store, p_items) x where not exists (select 1 from public.stock_counts c where (c.store_code, c.sku) = (p_store, x.part));
  if v_missing is not null then perform public.stock_counts_refresh(p_store, v_missing); end if;
  return public.stock_short(p_store, p_items);
end $function$;

/* A waiting order is sent on: its pieces are reserved now. Null: done. Else what is missing, {"slug","title","can","asked"}, and nothing is reserved,
   except when the owner has seen that and says "anyway": then all its pieces are counted, and the product closes. */
create function public.order_stock_take(p_store text, p_order text, p_anyway boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $function$
declare o public.store_orders; v_short jsonb;
begin
  if not coalesce((select r.enabled from public.stock_rules r where r.store_code = p_store), false) then return null; end if;
  select * into o from public.store_orders x where (x.store_code, x.order_number) = (p_store, p_order);
  if o.order_number is null or exists (select 1 from public.stock_holds h where (h.store_code, h.order_number) = (p_store, p_order) and h.released_at is null) then return null; end if;
  if not exists (select 1 from public.stock_need(p_store, o.items)) then return null; end if;
  v_short := public.stock_reserve(p_store, p_order, o.items);
  if v_short is null then return null; end if;
  if p_anyway then
    insert into public.stock_holds as h (store_code, order_number, sku, pieces, placed_at) select p_store, p_order, x.part, sum(x.quantity * x.n), clock_timestamp() from public.stock_need(p_store, o.items) x group by x.part
    on conflict (store_code, order_number, sku) do update set pieces = excluded.pieces, placed_at = excluded.placed_at, taken_at = null, released_at = null;
    perform public.stock_steps_refresh(p_store, (select array_agg(distinct x.part) from public.stock_need(p_store, o.items) x));
    return null;
  end if;
  return v_short || jsonb_build_object('title', coalesce((select b.page->>'title' from public.country_listings l join public.brain_listings b on (b.store_code, b.listing_id) = (l.store_code, l.id) where l.store_code = p_store and l.slug = v_short->>'slug' limit 1), v_short->>'slug'),
    'asked', (select sum((i->>'quantity')::integer) from jsonb_array_elements(o.items) i where i->>'slug' = v_short->>'slug'));
end $function$;

-- ------------------------------------------------------------------ the order itself
select pg_temp.swap('public.order_begin(text,uuid,text,text,text,text,jsonb,jsonb,jsonb)', $o$    if v_stock and v_row.status in ('received', 'failed') then$o$,
$n$    -- An order that waits for the owner has no pieces, and pressing again gives it none.
    if v_stock and v_row.status in ('received', 'failed') and not exists (select 1 from public.order_quality_queue q where (q.store_code, q.order_ref) = (p_store, v_row.order_number) and q.status <> 'released') then$n$);
select pg_temp.swap('public.order_begin(text,uuid,text,text,text,text,jsonb,jsonb,jsonb)', $o$    v_short := public.stock_reserve(p_store, v_number, p_quote->'items');$o$,
$n$    -- Doubtful: only looked whether the pieces are there. They stay free for others until the order is sent on (order_stock_take).
    v_short := case when v_action = 'hold' then public.stock_short_now(p_store, p_quote->'items') else public.stock_reserve(p_store, v_number, p_quote->'items') end;$n$);
-- Her own waiting order is still hers when others took the last pieces: the second press answers with its number.
select pg_temp.swap('public.order_attempt_open(text,uuid,text)', $o$     and exists (select 1 from public.stock_holds h where h.store_code = o.store_code and h.order_number = o.order_number and h.released_at is null)$o$, $n$     and (o.gate_action = 'hold' or exists (select 1 from public.stock_holds h where h.store_code = o.store_code and h.order_number = o.order_number and h.released_at is null))$n$);
-- Switching stock control on counts the orders that are on their way, not the ones that wait.
select pg_temp.swap('public.owner_stock_set(text,text,text)', $o$o.created_at > now() - interval '45 days' group by$o$,
  $n$o.created_at > now() - interval '45 days' and not exists (select 1 from public.order_quality_queue q where (q.store_code, q.order_ref) = (o.store_code, o.order_number) and q.status <> 'released') group by$n$);

-- ------------------------------------------------------------------ the limit per phone
select pg_temp.swap('public.order_risk(text,text,text,text,jsonb)', $o$  if v_conn ~ '^[0-9a-f]{64}$' then
    select count(*) into v_n from public.order_attempts a where a.connection_hash$o$,
$n$  -- Pieces this phone keeps from others: its reserved ones that Taager has not taken yet, and the ones of this order. Per phone only, never per connection.
  if coalesce((select k.enabled from public.stock_rules k where k.store_code = p_store), false) then
    select coalesce(sum(h.pieces), 0) into v_n from public.stock_holds h join public.store_orders o on (o.store_code, o.order_number) = (h.store_code, h.order_number)
     where o.phone_hash = p_phone_hash and h.released_at is null and h.taken_at is null;
    if v_n + coalesce((p_facts->>'pieces')::integer, 0) >= (r->>'phone_pieces')::integer then v_signs := v_signs || 'too_many_pieces_phone'::text; v_points := v_points + strong; end if;
  end if;
  if v_conn ~ '^[0-9a-f]{64}$' then
    select count(*) into v_n from public.order_attempts a where a.connection_hash$n$);
select pg_temp.swap('public.order_risk(text,text,text,text,jsonb)', $o$'too_many_orders_phone', 'connection_flood', 'trouble_connection', 'very_large_order'$o$, $n$'too_many_orders_phone', 'too_many_pieces_phone', 'connection_flood', 'trouble_connection', 'very_large_order'$n$);

-- ------------------------------------------------------------------ the owner sends it on
drop function public.brain_order_queue_decide(text, uuid, text);
create function public.brain_order_queue_decide(p_store text, p_id uuid, p_decision text, p_anyway boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $function$
declare v_ref text; v_short jsonb;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_decision not in ('released', 'cancelled') then raise exception 'invalid_decision' using errcode = '22023'; end if;
  select q.order_ref into v_ref from public.order_quality_queue q where q.store_code = p_store and q.id = p_id and q.status = 'waiting' for update;
  if v_ref is null then raise exception 'unknown_or_decided' using errcode = '22023'; end if;
  if p_decision = 'released' then
    v_short := public.order_stock_take(p_store, v_ref, coalesce(p_anyway, false));
    -- Too little is left: nothing is decided yet, the owner chooses with this in view.
    if v_short is not null then return jsonb_build_object('order_ref', v_ref, 'status', 'waiting', 'short', v_short); end if;
  end if;
  update public.order_quality_queue set status = p_decision, decided_by = auth.uid(), decided_at = now() where store_code = p_store and id = p_id;
  return jsonb_build_object('order_ref', v_ref, 'status', p_decision);
end $function$;

select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$q public.order_quality_queue; v_info jsonb;$o$, $n$q public.order_quality_queue; v_info jsonb; v_res jsonb;$n$);
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$perform public.brain_order_queue_decide(a.store_code, q.id, p_choice); perform set_config('ym.owner_via', '', true);$o$,
$n$v_res := public.brain_order_queue_decide(a.store_code, q.id, p_choice, a.payload ? 'short'); perform set_config('ym.owner_via', '', true);
    -- Too few pieces are left: asked once more, with the figures. The next "yes" sends it anyway.
    if v_res ? 'short' then
      update public.owner_actions x set payload = x.payload || jsonb_build_object('short', v_res->'short') where x.id = a.id; perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true);
      return v_info || jsonb_build_object('state', 'ask', 'choice', p_choice, 'label', 'Send it anyway', 'ask', format('Only %s of %s pieces are left for this order: %s. Taager may not be able to send it all. Send it anyway?', v_res->'short'->>'can', v_res->'short'->>'asked', v_res->'short'->>'title'));
    end if;$n$);

-- The owner's rule for unusual orders never sends one that no longer fits: it waits, and the daily reminder counts it.
select pg_temp.swap('public.order_unanswered(timestamptz)', $o$'invalid_name', 'too_many_orders_phone']$o$, $n$'invalid_name', 'too_many_orders_phone', 'too_many_pieces_phone']$n$);
select pg_temp.swap('public.order_unanswered(timestamptz)', $o$    perform set_config('ym.owner_via', 'telegram', true); -- the trigger's own line would say "admin"
$o$, $n$    continue when public.order_stock_take(q.store_code, q.order_ref) is not null;
    perform set_config('ym.owner_via', 'telegram', true); -- the trigger's own line would say "admin"
$n$);

revoke all on function public.stock_short_now(text, jsonb), public.order_stock_take(text, text, boolean), public.brain_order_queue_decide(text, uuid, text, boolean) from public, anon, authenticated, service_role;
grant execute on function public.brain_order_queue_decide(text, uuid, text, boolean) to authenticated;
notify pgrst, 'reload schema';
