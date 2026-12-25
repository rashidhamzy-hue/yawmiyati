-- Order-status tracking (owner, 25 Dec 2026): placed → confirmed → shipped → delivered, or cancelled (before shipping),
-- refused (at the door) or returned (after delivery). Built on order_tracking, which the nightly read of each store's
-- order site already fills. ADDITIVE ONLY: two columns, three tables, one guard on order_tracking, new functions.
-- Nothing here switches ordering on, schedules a job, or changes a price, a product or an order that exists.
--
--   order_status_map       the status names the order site uses → our status. WooCommerce's own names are filled in;
--                          every other name is recorded the first time it is seen, with the guess the reader made, and
--                          stays "to confirm" until the owner sets it (after the G1 test order).
--   order_status_events    append-only history: every report, who or what made it, when, the raw name, and what the
--                          guard did with it. The same report twice adds nothing.
--   order_outcome_events   one row the first time an order becomes delivered, refused or returned, for the ad
--                          platforms' later use (docs/handoff/ORDER-STATUS.md). Nothing reads it yet.
--   The guard              a trigger on order_tracking: only allowed moves happen, whoever writes the row. A late
--                          "confirmed" after "shipped" changes nothing; a closed order is not reopened by a report.
-- Privacy: no name, phone or address is stored (order_tracking never held one). The public reads one order's steps
-- through public_order_status, with the order number AND the order's own event id, which only the browser that placed
-- the order holds; the answer carries steps and dates, never a person, an item, a cost or a profit.

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Columns
alter table public.order_tracking add column if not exists delivered_at timestamptz;
update public.order_tracking set delivered_at = closed_at where status = 'delivered' and delivered_at is null;
-- What one refused parcel costs us (the delivery we pay for a parcel nobody paid for). Not known: Taager has not
-- confirmed it. While it is null the owner's report shows refused parcels as a count, with no money.
alter table public.store_commerce_facts add column if not exists refused_parcel_cost_minor bigint check (refused_parcel_cost_minor >= 0);

-- ---------------------------------------------------------------------------------------------------------------
-- 2. The mapping table
create function public.order_status_key(p_raw text) returns text
language sql immutable set search_path = '' as $$
  select left(regexp_replace(lower(btrim(coalesce(p_raw, ''))), '^wc-', ''), 80)
$$;

create table public.order_status_map (
  raw_status text primary key check (raw_status = lower(raw_status) and length(raw_status) between 1 and 80),
  -- null = unknown, to confirm at G1.
  status text check (status in ('placed','confirmed','shipped','delivered','refused','returned','unreachable','cancelled')),
  -- What the reader guessed from the name the first time it saw it (keywords, woo-orders.ts). A guess is used until `status` is set.
  guess text check (guess in ('placed','confirmed','shipped','delivered','refused','returned','unreachable','cancelled','unknown')),
  -- woo_core: WooCommerce's own status. seen: read on an order site, not confirmed. owner: set by the owner.
  basis text not null check (basis in ('woo_core', 'seen', 'owner')),
  note text check (length(note) <= 300),
  first_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.order_status_map(raw_status, status, basis, note) values
  ('pending',    'placed',    'woo_core', 'WooCommerce: order received, not processed yet'),
  ('on-hold',    'placed',    'woo_core', 'WooCommerce: on hold. Our own orders wait here when the quality filter wants a look first'),
  ('processing', 'placed',    'woo_core', 'WooCommerce: the state our orders are created in. Whether Taager''s plugin keeps it until the call is confirmed at G1'),
  ('completed',  'delivered', 'woo_core', 'WooCommerce: completed. That Taager''s plugin writes it only on delivery is confirmed at G1'),
  ('cancelled',  'cancelled', 'woo_core', 'WooCommerce: cancelled'),
  ('failed',     'cancelled', 'woo_core', 'WooCommerce: failed (a payment state; not expected for cash on delivery)'),
  ('refunded',   'returned',  'woo_core', 'WooCommerce: refunded. Whether Taager''s plugin uses it for a return is confirmed at G1');
alter table public.order_status_map enable row level security;
revoke all on public.order_status_map from public, anon, authenticated;
grant select, insert, update on public.order_status_map to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. The history and the outcomes
create table public.order_status_events (
  id bigint generated always as identity primary key,
  store_code text not null references public.stores(code),
  woo_order_id bigint not null,
  -- What was reported (after the mapping table), and the raw name it came from.
  status text not null check (status in ('placed','confirmed','shipped','delivered','refused','returned','unreachable','cancelled','unknown')),
  raw_status text not null default '',
  from_status text,
  -- The order's status after this report.
  to_status text not null,
  applied boolean not null,
  -- first, forward: applied. as_refused: applied as "refused" (a cancellation or a return of a parcel that left and was
  -- never delivered). corrected: the owner, by hand. remapped: the owner changed what a status name means.
  -- late: an earlier step reported after a later one. covered: says nothing new about a closed order.
  -- conflict: tries to reopen a closed order; the owner decides. unknown: a name nobody has mapped.
  verdict text not null check (verdict in ('first','forward','as_refused','corrected','remapped','late','covered','conflict','unknown')),
  source text not null check (source ~ '^[a-z_]{2,30}$'),
  actor uuid,
  reason text check (length(reason) <= 300),
  -- When the source says it happened (the order site's own time), and when we wrote it down.
  at timestamptz not null,
  recorded_at timestamptz not null default now()
);
create unique index order_status_events_once on public.order_status_events(store_code, woo_order_id, status, source, at);
create index order_status_events_conflicts on public.order_status_events(store_code, recorded_at) where verdict = 'conflict';
alter table public.order_status_events enable row level security;
revoke all on public.order_status_events from public, anon, authenticated;
grant select, insert on public.order_status_events to service_role;
create function public.order_status_events_append_only() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'order_status_events is append-only' using errcode = '42501';
end $$;
create trigger order_status_events_append_only before update or delete on public.order_status_events
  for each row execute function public.order_status_events_append_only();

create table public.order_outcome_events (
  id bigint generated always as identity primary key,
  store_code text not null references public.stores(code),
  woo_order_id bigint not null,
  status text not null check (status in ('delivered', 'refused', 'returned')),
  at timestamptz not null,
  created_at timestamptz not null default now(),
  -- Which sender took it and when: {"meta": "2027-01-20T…"}. Empty until a sender exists.
  sent jsonb not null default '{}'::jsonb check (jsonb_typeof(sent) = 'object'),
  unique (store_code, woo_order_id, status)
);
alter table public.order_outcome_events enable row level security;
revoke all on public.order_outcome_events from public, anon, authenticated;
grant select, insert, update on public.order_outcome_events to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. The allowed moves (pure). `supabase/functions/_shared/order/order-status.ts` holds the same table for the unit tests.
create function public.order_status_next(p_from text, p_to text, out status text, out verdict text)
language plpgsql immutable set search_path = '' as $$
declare
  -- A new order, and one whose status name nobody knows, stand at "placed" for the guard.
  v_from text := case when p_from is null or p_from = 'unknown' then 'placed' else p_from end;
begin
  status := coalesce(p_from, 'placed');
  if p_to is null or p_to = 'unknown' then verdict := 'unknown'; return; end if;
  if p_to = p_from or (p_from is null and p_to = 'placed') then verdict := 'same'; return; end if;
  if p_from = 'unknown' and p_to = 'placed' then status := 'placed'; verdict := 'forward'; return; end if;
  verdict := case v_from
    -- Open, before shipping. A "returned" for a parcel never seen delivered is a parcel that came back unpaid.
    when 'placed' then case p_to when 'returned' then 'as_refused' else 'forward' end
    when 'unreachable' then case p_to when 'placed' then 'late' when 'returned' then 'as_refused' else 'forward' end
    when 'confirmed' then case when p_to in ('placed', 'unreachable') then 'late' when p_to = 'returned' then 'as_refused' else 'forward' end
    -- The parcel left: a cancellation or a return now is a parcel that comes back unpaid.
    when 'shipped' then case when p_to in ('delivered', 'refused') then 'forward' when p_to in ('cancelled', 'returned') then 'as_refused' else 'late' end
    -- Closed. Only a delivered order moves again, to "returned". An earlier step reported late changes nothing;
    -- anything that would reopen a closed order is a conflict for the owner.
    when 'delivered' then case when p_to = 'returned' then 'forward' when p_to in ('placed', 'confirmed', 'shipped', 'unreachable') then 'late' else 'conflict' end
    when 'refused' then case when p_to in ('returned', 'cancelled') then 'covered' when p_to = 'delivered' then 'conflict' else 'late' end
    when 'cancelled' then case when p_to in ('placed', 'confirmed', 'unreachable') then 'late' else 'conflict' end
    when 'returned' then case when p_to in ('refused', 'cancelled') then 'covered' else 'late' end
    else 'conflict' end;
  if verdict = 'forward' then status := p_to; elsif verdict = 'as_refused' then status := 'refused'; end if;
end $$;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. The guard: every write of an order's status passes here, whoever makes it.
create function public.order_tracking_status_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_source text := coalesce(nullif(current_setting('ym.order_status_source', true), ''), 'order_site');
  v_at timestamptz := coalesce(nullif(current_setting('ym.order_status_at', true), '')::timestamptz, new.modified_at);
  v_actor uuid := nullif(current_setting('ym.order_status_actor', true), '')::uuid;
  v_why text := nullif(current_setting('ym.order_status_reason', true), '');
  v_old text := case when tg_op = 'UPDATE' then old.status end;
  v_key text := public.order_status_key(new.raw_status);
  v_map public.order_status_map; v_reported text; v_status text; v_verdict text; v_applied boolean;
begin
  if tg_op = 'UPDATE' and new.status = old.status and new.raw_status = old.raw_status then return new; end if;
  if v_source in ('owner', 'mapping') then
    -- By hand: the owner's word stands (the function that set this source checked who is asking).
    v_reported := new.status; v_status := new.status; v_applied := true; v_verdict := case v_source when 'owner' then 'corrected' else 'remapped' end;
    -- A correction happens now; a new meaning of a status name keeps the time that name was read.
    if v_source = 'owner' then v_at := now(); end if;
  else
    if v_key <> '' then
      select * into v_map from public.order_status_map m where m.raw_status = v_key;
      if not found then
        insert into public.order_status_map(raw_status, status, guess, basis, note)
        values (v_key, null, new.status, 'seen', 'Seen on an order site. To confirm at G1') on conflict do nothing;
      elsif v_map.status is not null then new.status := v_map.status;
      end if;
    end if;
    v_reported := new.status;
    if tg_op = 'INSERT' and v_reported = 'unknown' then
      v_status := 'unknown'; v_verdict := 'unknown'; v_applied := true;
    else
      select n.status, n.verdict into v_status, v_verdict from public.order_status_next(v_old, v_reported) n;
      v_applied := v_verdict in ('forward', 'as_refused');
    end if;
  end if;

  if tg_op = 'INSERT' then
    insert into public.order_status_events(store_code, woo_order_id, status, raw_status, from_status, to_status, applied, verdict, source, at)
    values (new.store_code, new.woo_order_id, 'placed', '', null, 'placed', true, 'first', v_source, new.placed_at) on conflict do nothing;
  end if;
  if v_verdict <> 'same' then
    insert into public.order_status_events(store_code, woo_order_id, status, raw_status, from_status, to_status, applied, verdict, source, actor, reason, at)
    values (new.store_code, new.woo_order_id, v_reported, left(new.raw_status, 80), coalesce(v_old, 'placed'), v_status, v_applied, v_verdict, v_source, v_actor,
            left(v_why, 300), v_at) on conflict do nothing;
  end if;

  if tg_op = 'UPDATE' and not v_applied then
    -- Nothing moves: the order keeps its status, the name it came from, its reason and its closing time.
    new.status := old.status; new.raw_status := old.raw_status; new.reason := old.reason; new.reason_bucket := old.reason_bucket;
    new.confirmed_at := old.confirmed_at; new.shipped_at := old.shipped_at; new.closed_at := old.closed_at; new.delivered_at := old.delivered_at;
    return new;
  end if;
  new.status := v_status;
  if v_source in ('owner', 'mapping') then
    -- A correction can also step back: times of steps the order is no longer past are cleared.
    new.confirmed_at := case when v_status in ('confirmed','shipped','delivered','refused','returned') then coalesce(new.confirmed_at, v_at) end;
    new.shipped_at := case when v_status in ('shipped','delivered','refused','returned') then coalesce(new.shipped_at, v_at) end;
    new.delivered_at := case when v_status in ('delivered','returned') then coalesce(new.delivered_at, v_at) end;
  else
    new.confirmed_at := coalesce(new.confirmed_at, case when v_status in ('confirmed','shipped','delivered','refused','returned') then v_at end);
    new.shipped_at := coalesce(new.shipped_at, case when v_status in ('shipped','delivered','refused','returned') then v_at end);
    new.delivered_at := coalesce(new.delivered_at, case when v_status = 'delivered' then v_at end);
  end if;
  new.closed_at := case when v_status in ('delivered','refused','returned','unreachable','cancelled') then coalesce(case when tg_op = 'UPDATE' then old.closed_at end, new.closed_at, v_at) end;
  if v_status in ('delivered', 'refused', 'returned') then
    insert into public.order_outcome_events(store_code, woo_order_id, status, at) values (new.store_code, new.woo_order_id, v_status, v_at) on conflict do nothing;
  end if;
  return new;
end $$;
create trigger order_tracking_status_guard before insert or update on public.order_tracking
  for each row execute function public.order_tracking_status_guard();

-- The two pure helpers are for the functions here, not for visitors.
revoke all on function public.order_status_key(text), public.order_status_next(text, text) from public, anon, authenticated;
grant execute on function public.order_status_key(text), public.order_status_next(text, text) to service_role;

-- History for the orders that were read before this migration: placed, and where they stand now.
insert into public.order_status_events(store_code, woo_order_id, status, raw_status, from_status, to_status, applied, verdict, source, at)
select o.store_code, o.woo_order_id, 'placed', '', null, 'placed', true, 'first', 'backfill', o.placed_at from public.order_tracking o on conflict do nothing;
insert into public.order_status_events(store_code, woo_order_id, status, raw_status, from_status, to_status, applied, verdict, source, at)
select o.store_code, o.woo_order_id, o.status, o.raw_status, 'placed', o.status, true, 'forward', 'backfill', o.modified_at
  from public.order_tracking o where o.status <> 'placed' on conflict do nothing;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. The sync side reports one status (service role only). The order must already be known (the nightly read creates
--    it with its items and its profit snapshot). `p_guess` is the reader's keyword guess, used only for a name the
--    mapping table does not settle.
create function public.order_status_report(p_store text, p_woo_order_id bigint, p_raw_status text, p_at timestamptz, p_guess text default null,
                                           p_source text default 'order_site', p_reason text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_old public.order_tracking; v_new public.order_tracking; v_verdict text; v_guess text; v_before bigint;
begin
  if p_at is null or p_at > now() + interval '1 day' or coalesce(p_source, '') !~ '^[a-z_]{2,30}$' or p_source in ('owner', 'mapping', 'backfill') then
    raise exception 'invalid_report' using errcode = '22023';
  end if;
  v_guess := case when p_guess in ('placed','confirmed','shipped','delivered','refused','returned','unreachable','cancelled') then p_guess else 'unknown' end;
  select * into v_old from public.order_tracking o where o.store_code = p_store and o.woo_order_id = p_woo_order_id for update;
  if not found then return jsonb_build_object('known', false, 'applied', false, 'verdict', 'unknown_order'); end if;
  select coalesce(max(e.id), 0) into v_before from public.order_status_events e;
  perform set_config('ym.order_status_source', p_source, true), set_config('ym.order_status_at', p_at::text, true);
  update public.order_tracking o set status = v_guess, raw_status = left(coalesce(p_raw_status, ''), 80), reason = coalesce(left(p_reason, 300), o.reason),
         modified_at = greatest(o.modified_at, p_at), updated_at = now()
   where o.store_code = p_store and o.woo_order_id = p_woo_order_id returning * into v_new;
  perform set_config('ym.order_status_source', '', true), set_config('ym.order_status_at', '', true);
  -- What the guard wrote down for this report; nothing new means the same report was already counted.
  select e.verdict into v_verdict from public.order_status_events e
   where e.id > v_before and e.store_code = p_store and e.woo_order_id = p_woo_order_id order by e.id desc limit 1;
  return jsonb_build_object('known', true, 'applied', v_new.status is distinct from v_old.status, 'from', v_old.status, 'status', v_new.status, 'verdict', coalesce(v_verdict, 'same'));
end $$;
revoke all on function public.order_status_report(text, bigint, text, timestamptz, text, text, text) from public, anon, authenticated;
grant execute on function public.order_status_report(text, bigint, text, timestamptz, text, text, text) to service_role;

-- The mapping table as the reader needs it (service role): the names that are settled.
create function public.order_status_mapping() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(m.raw_status, m.status), '{}'::jsonb) from public.order_status_map m where m.status is not null
$$;
revoke all on function public.order_status_mapping() from public, anon, authenticated;
grant execute on function public.order_status_mapping() to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 7. The owner corrects one order by hand, with a reason. `p_order` is our order number (SA-1234567), the order
--    site's number, or its id.
create function public.brain_order_status_correct(p_store text, p_order text, p_status text, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_id bigint; v_old public.order_tracking; v_order text := btrim(coalesce(p_order, ''));
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('placed','confirmed','shipped','delivered','refused','returned','unreachable','cancelled') then raise exception 'invalid_status' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'reason_required' using errcode = '22023'; end if;
  select coalesce(
    (select s.connector_order_id from public.store_orders s where s.store_code = p_store and s.order_number = upper(v_order) and s.connector_order_id is not null),
    (select o.woo_order_id from public.order_tracking o where o.store_code = p_store and o.order_number = v_order order by o.placed_at desc limit 1),
    (select o.woo_order_id from public.order_tracking o where o.store_code = p_store and o.woo_order_id = case when v_order ~ '^[0-9]{1,15}$' then v_order::bigint end)) into v_id;
  select * into v_old from public.order_tracking o where o.store_code = p_store and o.woo_order_id = v_id for update;
  if not found then raise exception 'unknown_order' using errcode = '22023'; end if;
  if v_old.status = p_status then return jsonb_build_object('order', v_old.order_number, 'from', v_old.status, 'status', v_old.status, 'changed', false); end if;
  perform set_config('ym.order_status_source', 'owner', true), set_config('ym.order_status_actor', coalesce(auth.uid()::text, ''), true),
          set_config('ym.order_status_reason', left(btrim(p_reason), 300), true);
  update public.order_tracking o set status = p_status, updated_at = now() where o.store_code = p_store and o.woo_order_id = v_id;
  perform set_config('ym.order_status_source', '', true), set_config('ym.order_status_actor', '', true), set_config('ym.order_status_reason', '', true);
  return jsonb_build_object('order', v_old.order_number, 'from', v_old.status, 'status', p_status, 'changed', true);
end $$;
revoke all on function public.brain_order_status_correct(text, text, text, text) from public, anon;
grant execute on function public.brain_order_status_correct(text, text, text, text) to authenticated;

-- The owner says what a status name means (after G1). The orders that stand on that name follow, in the stores the
-- owner manages, unless he already corrected them by hand.
create function public.brain_order_status_map_set(p_raw_status text, p_status text, p_note text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_key text := public.order_status_key(p_raw_status); v_n integer;
begin
  if auth.uid() is null or not exists (select 1 from public.dashboard_members d where d.user_id = auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_key = '' or p_status is null or p_status not in ('placed','confirmed','shipped','delivered','refused','returned','unreachable','cancelled') then raise exception 'invalid_status' using errcode = '22023'; end if;
  insert into public.order_status_map as m (raw_status, status, basis, note, updated_by) values (v_key, p_status, 'owner', left(p_note, 300), auth.uid())
  on conflict (raw_status) do update set status = excluded.status, basis = 'owner', note = coalesce(excluded.note, m.note), updated_at = now(), updated_by = auth.uid();
  perform set_config('ym.order_status_source', 'mapping', true), set_config('ym.order_status_actor', auth.uid()::text, true),
          set_config('ym.order_status_reason', left('status name "' || v_key || '" now means ' || p_status, 300), true);
  update public.order_tracking o set status = p_status, updated_at = now()
   where public.order_status_key(o.raw_status) = v_key and o.status <> p_status
     and o.store_code in (select d.store_code from public.dashboard_members d where d.user_id = auth.uid())
     and coalesce((select e.verdict from public.order_status_events e where (e.store_code, e.woo_order_id) = (o.store_code, o.woo_order_id) and e.applied order by e.id desc limit 1), '') <> 'corrected';
  get diagnostics v_n = row_count;
  perform set_config('ym.order_status_source', '', true), set_config('ym.order_status_actor', '', true), set_config('ym.order_status_reason', '', true);
  return jsonb_build_object('raw_status', v_key, 'status', p_status, 'orders_changed', v_n);
end $$;
revoke all on function public.brain_order_status_map_set(text, text, text) from public, anon;
grant execute on function public.brain_order_status_map_set(text, text, text) to authenticated;

-- The owner records what one refused parcel costs (null = not known), once Taager confirms it.
create function public.brain_set_refused_parcel_cost(p_store text, p_cost_minor bigint) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_cost_minor < 0 then raise exception 'invalid_cost' using errcode = '22023'; end if;
  update public.store_commerce_facts set refused_parcel_cost_minor = p_cost_minor where store_code = p_store;
  if not found then raise exception 'unknown_store' using errcode = '22023'; end if;
  insert into public.store_commerce_facts_log(store_code, field, value, changed_by) values (p_store, 'refused_parcel_cost_minor', coalesce(p_cost_minor::text, 'null'), auth.uid());
  return p_cost_minor;
end $$;
revoke all on function public.brain_set_refused_parcel_cost(text, bigint) from public, anon;
grant execute on function public.brain_set_refused_parcel_cost(text, bigint) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 8. The customer's own order, for the order page. Two things must match: the order number and the order's event id
--    (a random UUID the browser made when it placed the order; no other visitor holds it). A wrong number and a wrong
--    id give the same empty answer. The answer: steps and dates. No person, no item, no amount, no cost.
create function public.public_order_status(p_store text, p_order_number text, p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_order public.store_orders; v_track public.order_tracking; v_steps jsonb; v_status text;
begin
  if p_event_id is null or coalesce(p_order_number, '') !~ '^[A-Z]{2}-[0-9]{7}$' then return null; end if;
  select * into v_order from public.store_orders s where s.store_code = p_store and s.event_id = p_event_id and s.order_number = p_order_number;
  -- An order the quality filter refused, or one that never reached the order site, was never placed.
  if not found or v_order.status in ('refused', 'failed') then return null; end if;
  if v_order.connector_order_id is not null then
    select * into v_track from public.order_tracking o where o.store_code = p_store and o.woo_order_id = v_order.connector_order_id;
  end if;
  if v_track.woo_order_id is null then
    return jsonb_build_object('order_number', v_order.order_number, 'status', 'placed', 'steps', jsonb_build_array(jsonb_build_object('status', 'placed', 'at', v_order.created_at)));
  end if;
  v_status := case when v_track.status = 'unknown' then 'placed' else v_track.status end;
  -- The steps on the way to where the order stands, each with the first time it was reported. A step nobody
  -- reported (the nightly read can miss one) is left out here; the page shows it as passed, without a date.
  select jsonb_agg(jsonb_build_object('status', x.to_status, 'at', x.at) order by x.at, x.id) into v_steps
    from (select e.to_status, min(e.at) as at, min(e.id) as id from public.order_status_events e
           where e.store_code = p_store and e.woo_order_id = v_track.woo_order_id and e.applied group by e.to_status) x
   where x.to_status = any(case v_status
           when 'confirmed' then array['confirmed'] when 'shipped' then array['confirmed', 'shipped'] when 'delivered' then array['confirmed', 'shipped', 'delivered']
           when 'returned' then array['confirmed', 'shipped', 'delivered', 'returned'] when 'refused' then array['confirmed', 'shipped', 'refused']
           when 'cancelled' then array['confirmed', 'cancelled'] when 'unreachable' then array['unreachable'] else array[]::text[] end);
  return jsonb_build_object('order_number', v_order.order_number, 'status', v_status,
    'steps', jsonb_build_array(jsonb_build_object('status', 'placed', 'at', v_order.created_at)) || coalesce(v_steps, '[]'::jsonb));
end $$;
revoke all on function public.public_order_status(text, text, uuid) from public;
grant execute on function public.public_order_status(text, text, uuid) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 9. The owner's report: per product, what became of its orders, and the rates between the steps. Owner only: it
--    holds profit. An order with two products counts once for each; the totals count each order once.
--    confirmed, shipped, delivered count every order that reached the step (also after it moved on);
--    refused, cancelled, returned count where the order stands now. Rates: confirmation = confirmed / placed;
--    delivery = delivered / shipped; refusal = refused / shipped; return = returned / delivered.
--    Revenue and profit: orders that stand at "delivered" (a returned order earns nothing). Profit is the snapshot
--    taken when the order was first read: items total - Taager's cost of every piece - Saudi VAT, before ads.
--    Refused parcels cost money only if store_commerce_facts.refused_parcel_cost_minor is set; else the count alone.
--    Sorted by the worst refusal rate among products with at least p_min_orders orders; the others follow.
create function public.brain_order_status_report(p_store text, p_days integer default 30, p_min_orders integer default 5) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_per_usd numeric; v_digits smallint; v_refused_cost bigint; v_unit numeric;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_days not between 1 and 365 or p_min_orders not between 1 and 1000 then raise exception 'invalid_period' using errcode = '22023'; end if;
  select f.per_usd, f.refused_parcel_cost_minor into v_per_usd, v_refused_cost from public.store_commerce_facts f where f.store_code = p_store;
  select s.minor_digits into v_digits from public.stores s where s.code = p_store;
  v_unit := power(10::numeric, v_digits) * v_per_usd;
  return (
    with o as (
      select * from public.order_tracking t where t.store_code = p_store and t.placed_at > now() - make_interval(days => p_days)
    ), lines as (
      select o.woo_order_id, o.status, o.confirmed_at, o.shipped_at, o.delivered_at, o.profit_minor, i.value->>'sku' as sku,
             coalesce((i.value->>'total_minor')::numeric, 0) as line_total,
             sum(coalesce((i.value->>'total_minor')::numeric, 0)) over (partition by o.woo_order_id) as order_total
        from o cross join lateral jsonb_array_elements(o.items) i
    ), per as (
      select l.sku, count(distinct woo_order_id) as placed,
             count(distinct woo_order_id) filter (where confirmed_at is not null) as confirmed,
             count(distinct woo_order_id) filter (where shipped_at is not null) as shipped,
             count(distinct woo_order_id) filter (where delivered_at is not null) as delivered,
             count(distinct woo_order_id) filter (where status = 'refused') as refused,
             count(distinct woo_order_id) filter (where status in ('cancelled', 'unreachable')) as cancelled,
             count(distinct woo_order_id) filter (where status = 'unreachable') as no_answer,
             count(distinct woo_order_id) filter (where status = 'returned') as returned,
             count(distinct woo_order_id) filter (where status in ('placed', 'confirmed', 'shipped', 'unknown')) as open,
             coalesce(sum(line_total) filter (where status = 'delivered'), 0) as revenue_minor,
             count(distinct woo_order_id) filter (where status = 'delivered' and profit_minor is null) as delivered_without_cost,
             sum(profit_minor * line_total / order_total) filter (where status = 'delivered' and profit_minor is not null and order_total > 0) as profit_minor
        from lines l where l.sku is not null group by l.sku
    ), rated as (
      select p.*, p.placed >= p_min_orders as enough,
             case when p.placed > 0 then round(p.confirmed::numeric / p.placed, 4) end as confirmation_rate,
             case when p.shipped > 0 then round(p.delivered::numeric / p.shipped, 4) end as delivery_rate,
             case when p.shipped > 0 then round(p.refused::numeric / p.shipped, 4) end as refusal_rate,
             case when p.delivered > 0 then round(p.returned::numeric / p.delivered, 4) end as return_rate
        from per p
    ), total as (
      select count(*) as placed, count(*) filter (where confirmed_at is not null) as confirmed, count(*) filter (where shipped_at is not null) as shipped,
             count(*) filter (where delivered_at is not null) as delivered, count(*) filter (where status = 'refused') as refused,
             count(*) filter (where status in ('cancelled', 'unreachable')) as cancelled, count(*) filter (where status = 'unreachable') as no_answer,
             count(*) filter (where status = 'returned') as returned, count(*) filter (where status in ('placed', 'confirmed', 'shipped', 'unknown')) as open,
             coalesce(sum(total_minor - delivery_minor) filter (where status = 'delivered'), 0) as revenue_minor,
             count(*) filter (where status = 'delivered' and profit_minor is null) as delivered_without_cost,
             sum(profit_minor) filter (where status = 'delivered') as profit_minor
        from o
    )
    select jsonb_build_object('store', p_store, 'days', p_days, 'min_orders', p_min_orders,
      'refused_parcel_cost_usd', case when v_refused_cost is not null and v_unit > 0 then round(v_refused_cost / v_unit, 2) end,
      'totals', (select jsonb_build_object('placed', t.placed, 'confirmed', t.confirmed, 'shipped', t.shipped, 'delivered', t.delivered, 'refused', t.refused,
          'cancelled', t.cancelled, 'no_answer', t.no_answer, 'returned', t.returned, 'open', t.open,
          'confirmation_rate', case when t.placed > 0 then round(t.confirmed::numeric / t.placed, 4) end,
          'delivery_rate', case when t.shipped > 0 then round(t.delivered::numeric / t.shipped, 4) end,
          'refusal_rate', case when t.shipped > 0 then round(t.refused::numeric / t.shipped, 4) end,
          'return_rate', case when t.delivered > 0 then round(t.returned::numeric / t.delivered, 4) end,
          'delivered_revenue_usd', case when v_unit > 0 then round(t.revenue_minor / v_unit, 2) end,
          'delivered_profit_usd', case when v_unit > 0 and t.profit_minor is not null then round(t.profit_minor / v_unit, 2) end,
          'delivered_without_cost', t.delivered_without_cost,
          'refused_cost_usd', case when v_refused_cost is not null and v_unit > 0 then round(t.refused * v_refused_cost / v_unit, 2) end) from total t),
      'products', coalesce((select jsonb_agg(jsonb_build_object('sku', r.sku, 'title', coalesce(b.page->>'title', r.sku), 'enough', r.enough,
          'placed', r.placed, 'confirmed', r.confirmed, 'shipped', r.shipped, 'delivered', r.delivered, 'refused', r.refused, 'cancelled', r.cancelled,
          'no_answer', r.no_answer, 'returned', r.returned, 'open', r.open,
          'confirmation_rate', r.confirmation_rate, 'delivery_rate', r.delivery_rate, 'refusal_rate', r.refusal_rate, 'return_rate', r.return_rate,
          'delivered_revenue_usd', case when v_unit > 0 then round(r.revenue_minor / v_unit, 2) end,
          'delivered_profit_usd', case when v_unit > 0 and r.profit_minor is not null then round(r.profit_minor / v_unit, 2) end,
          'delivered_without_cost', r.delivered_without_cost,
          'refused_cost_usd', case when v_refused_cost is not null and v_unit > 0 then round(r.refused * v_refused_cost / v_unit, 2) end)
          order by r.enough desc, r.refusal_rate desc nulls last, r.refused desc, r.placed desc, r.sku)
        from rated r left join lateral (select l.page from public.brain_listings l where l.store_code = p_store and l.sku = r.sku limit 1) b on true), '[]'::jsonb),
      -- The status names read on this store's orders in the window, and what each is taken to mean.
      'status_names', coalesce((select jsonb_agg(jsonb_build_object('raw_status', k.key, 'orders', k.n, 'status', m.status, 'guess', m.guess, 'basis', m.basis, 'note', m.note) order by (m.status is null) desc, k.n desc, k.key)
        from (select public.order_status_key(o.raw_status) as key, count(*) as n from o where o.raw_status <> '' group by 1) k
        left join public.order_status_map m on m.raw_status = k.key), '[]'::jsonb),
      -- Reports that tried to reopen a closed order: the guard left the order as it was; the owner decides.
      'conflicts', coalesce((select jsonb_agg(jsonb_build_object('order', t.order_number, 'stands', t.status, 'reported', e.status, 'raw_status', e.raw_status, 'at', e.at) order by e.at desc)
        from (select * from public.order_status_events e where e.store_code = p_store and e.verdict = 'conflict' and e.recorded_at > now() - make_interval(days => p_days) order by e.id desc limit 50) e
        join public.order_tracking t on (t.store_code, t.woo_order_id) = (e.store_code, e.woo_order_id)), '[]'::jsonb),
      'last_read', (select y.last_run_at from public.order_sync_state y where y.store_code = p_store),
      'last_error', (select y.last_error from public.order_sync_state y where y.store_code = p_store)));
end $$;
revoke all on function public.brain_order_status_report(text, integer, integer) from public, anon;
grant execute on function public.brain_order_status_report(text, integer, integer) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 10. For the ad platforms, later (nothing calls these yet). One row per order and outcome; a sender takes the rows
--     it has not sent, and marks them. Only orders placed through our storefront are offered (the ad event names the
--     same order number as the Purchase did). No phone is kept here: a sender reads it from the order site at that
--     moment, hashes it and forgets it.
create function public.order_outcomes_pending(p_store text, p_channel text, p_limit integer default 100) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.id), '[]'::jsonb) from (
    select e.id, e.store_code as market, s.order_number, e.status, e.at, e.woo_order_id, s.total_minor,
           (select coalesce(jsonb_agg(distinct i.value->>'slug'), '[]'::jsonb) from jsonb_array_elements(s.items) i where i.value->>'slug' is not null) as slugs,
           (select coalesce(sum((i.value->>'quantity')::integer), 0) from jsonb_array_elements(s.items) i) as pieces
      from public.order_outcome_events e
      join public.store_orders s on s.store_code = e.store_code and s.connector_order_id = e.woo_order_id
     where e.store_code = p_store and p_channel ~ '^[a-z_]{2,20}$' and not (e.sent ? p_channel)
     order by e.id limit least(greatest(coalesce(p_limit, 100), 1), 500)) x
$$;
create function public.order_outcomes_sent(p_ids bigint[], p_channel text) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare v_n integer;
begin
  if p_channel !~ '^[a-z_]{2,20}$' then raise exception 'invalid_channel' using errcode = '22023'; end if;
  update public.order_outcome_events e set sent = e.sent || jsonb_build_object(p_channel, now()) where e.id = any(p_ids) and not (e.sent ? p_channel);
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function public.order_outcomes_pending(text, text, integer), public.order_outcomes_sent(bigint[], text) from public, anon, authenticated;
grant execute on function public.order_outcomes_pending(text, text, integer), public.order_outcomes_sent(bigint[], text) to service_role;

-- The status reader's own place in each order site's list of changed orders (the nightly read keeps its own).
alter table public.order_sync_state add column if not exists status_synced_through timestamptz;

notify pgrst, 'reload schema';
