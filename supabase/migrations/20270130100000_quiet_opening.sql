-- Quiet opening, a store without a receiver, and a clock that closes what was never rightly opened (session M1, 1 Jan 2027; docs/handoff/QUIET-OPENING.md).
-- 1. "Quiet opening", one owner switch per store, OFF: every order of a phone without an earlier delivered order in that store waits for the owner's tap,
--    with the reason first_order, here and not at the order site. Ads are impossible meanwhile. Only the owner switches it, on and off.
-- 2. "Nobody here can receive a test order", one owner switch per store, OFF, never for Saudi Arabia and the UAE. Then the gate's line "test order" is
--    green when every kind of offer is watched (taager_offer_watch), a daily cap is written and a real test order of another store was delivered.
-- 3. How a store was opened is written down by the lock itself. The clock closes a store that is open without a running test window and without having
--    passed the gate, also when the window's row was deleted by hand; from the same second no order is taken.
-- Nothing here opens a store. Undo: docs/handoff/undo/quiet-opening-undo.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

create table public.store_opening (
  store_code text primary key references public.stores(code),
  quiet boolean not null default false,
  no_receiver boolean not null default false check (not no_receiver or store_code not in ('sa', 'ae')),
  -- How the store was opened last: through the whole gate, or for a test window. Empty: closed, or opened past the lock.
  opened_as text check (opened_as in ('customers', 'window')),
  opened_at timestamptz, changed_at timestamptz, changed_by uuid);
alter table public.store_opening enable row level security;
revoke all on public.store_opening from public, anon, authenticated;
insert into public.store_opening(store_code) select s.code from public.stores s;

create function public.store_quiet(p_store text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select o.quiet from public.store_opening o where o.store_code = p_store), false) $$;

-- ---- the owner's two switches
create function public.owner_opening_set(p_store text, p_what text, p_on boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_type text;
begin
  if auth.uid() is null or not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_on is null or p_what not in ('quiet', 'no_receiver') then raise exception 'invalid' using errcode = '22023'; end if;
  if p_what = 'no_receiver' and p_on and p_store in ('sa', 'ae') then raise exception 'has_a_receiver' using errcode = '22023'; end if;
  insert into public.store_opening(store_code) values (p_store) on conflict do nothing;
  update public.store_opening o set quiet = case when p_what = 'quiet' then p_on else o.quiet end, no_receiver = case when p_what = 'no_receiver' then p_on else o.no_receiver end,
         changed_at = now(), changed_by = auth.uid() where o.store_code = p_store;
  -- Nobody can receive a test order here: the first five orders of each kind are the test.
  if p_what = 'no_receiver' and p_on then
    for v_type in select u.offer_type from public.taager_offer_types_used(p_store) u join public.taager_offer_trust t on (t.store_code, t.offer_type) = (p_store, u.offer_type) where t.state = 'listed' loop
      perform public.taager_offer_watch(p_store, v_type); end loop;
  end if;
  insert into public.owner_channel_log(who, via, store_code, what, subject) values (auth.uid(), 'admin', p_store, case p_what when 'quiet' then 'Quiet opening' else 'No receiver for a test order' end, case when p_on then 'on' else 'off' end);
  return (select jsonb_build_object('quiet', o.quiet, 'no_receiver', o.no_receiver) from public.store_opening o where o.store_code = p_store);
end $$;
revoke all on function public.store_quiet(text), public.owner_opening_set(text, text, boolean) from public, anon, authenticated;
grant execute on function public.store_quiet(text) to service_role;
grant execute on function public.owner_opening_set(text, text, boolean) to authenticated;

-- ---- 1. the first order of a phone waits
create function public.order_is_first(p_store text, p_phone_hash text) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.order_tracking t where t.store_code = p_store and t.phone_hash = p_phone_hash and t.status = 'delivered') $$;
-- Waits with us, not at the order site: its details lie sealed in the safe copy. A day before that copy ends the order goes to the order site as a held
-- one, so that waiting never loses it. Without a safe copy (it could not be sealed) it is a held order at the order site from the start, as before.
create function public.order_waits_here(p_store text, p_order text, p_now timestamptz default now()) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.order_quality_queue q join public.order_copies k on (k.store_code, k.order_number) = (q.store_code, q.order_ref)
    where q.store_code = p_store and q.order_ref = p_order and q.status = 'waiting' and 'first_order' = any(q.reasons) and not k.stop_wanted and k.delete_after > p_now + interval '1 day') $$;
revoke all on function public.order_is_first(text, text), public.order_waits_here(text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.order_is_first(text, text), public.order_waits_here(text, text, timestamptz) to service_role;

create or replace function public.order_gate_preview(p_store text, p_phone_hash text, p_browser_hash text, p_basket_hash text, p_name_problem text, p_facts jsonb default '{}'::jsonb)
returns jsonb language sql stable security definer set search_path = '' as $$
  -- Quiet opening: a phone without a delivered order here waits for the owner. A dry order is no customer.
  select case when r.v->>'action' <> 'refuse' and public.store_quiet(p_store) and coalesce(current_setting('yawmiyati.dry_order', true), '') <> 'on' and public.order_is_first(p_store, p_phone_hash)
    then r.v || jsonb_build_object('action', 'hold', 'reasons', r.v->'reasons' || '["first_order"]'::jsonb) else r.v end
  from (select public.order_risk(p_store, p_phone_hash, p_browser_hash, p_basket_hash, coalesce(p_facts, '{}') || case when p_name_problem is null then '{}'::jsonb else '{"name":"unreal"}'::jsonb end) as v) r
$$;
-- The cap is named beside it, so that the owner knows when he lets one through above his own limit.
select pg_temp.swap('public.order_gate(text,text,text,text,text,text,jsonb,jsonb)', $o$if v->>'action' = 'allow' and public.store_day_full$o$, $n$if (v->>'action' = 'allow' or v->'reasons' = '["first_order"]'::jsonb) and public.store_day_full$n$);
-- Nobody hands it over while it waits: not the customer's own request, not the resender.
select pg_temp.swap('public.order_send_claim(text,text)', $o$  if v.sending_until > now() then return '{"state":"busy"}'; end if;$o$, $n$  if v.sending_until > now() then return '{"state":"busy"}'; end if;
  if public.order_waits_here(p_store, p_order_number) then return '{"state":"waits"}'; end if;$n$);
select pg_temp.swap('public.order_send_due(integer,timestamptz)', $o$and coalesce(o.sending_until, '-infinity') <= p_now) x$o$, $n$and coalesce(o.sending_until, '-infinity') <= p_now and not public.order_waits_here(k.store_code, k.order_number, p_now)) x$n$);
-- Released: it leaves with the next minute, whatever its own time said.
select pg_temp.swap('public.owner_order_move_note()', $o$  if new.status = 'cancelled' then$o$, $n$  if new.status = 'released' then update public.order_copies k set next_at = least(k.next_at, now()) where (k.store_code, k.order_number) = (new.store_code, new.order_ref); end if;
  if new.status = 'cancelled' then$n$);
-- Waiting for the owner is no fault: not "not sent yet", not a problem. After his tap the two hours begin.
select pg_temp.swap('public.order_copies_tell(timestamptz)', $o$then c.told_at is null and c.created_at <= p_now - interval '2 hours'$o$, $n$then c.told_at is null and not public.order_waits_here(c.store_code, c.order_number, p_now)
          and greatest(c.created_at, (select q.decided_at from public.order_quality_queue q where (q.store_code, q.order_ref) = (c.store_code, c.order_number))) <= p_now - interval '2 hours'$n$);
select pg_temp.swap('public.watch_errors(timestamptz)', $o$o.status in ('received', 'failed') and o.created_at < p_now - interval '2 hours'$o$, $n$o.status in ('received', 'failed') and greatest(o.created_at, (select q.decided_at from public.order_quality_queue q where (q.store_code, q.order_ref) = (o.store_code, o.order_number))) < p_now - interval '2 hours'$n$);
select pg_temp.swap('public.owner_orders_waiting()', $o$and k.created_at < now() - interval '5 minutes'$o$, $n$and k.created_at < now() - interval '5 minutes' and not public.order_waits_here(k.store_code, k.order_number)$n$);
select pg_temp.swap('public.owner_order_boxes()', $o$and k.created_at < now() - interval '5 minutes'$o$, $n$and k.created_at < now() - interval '5 minutes' and not public.order_waits_here(k.store_code, k.order_number)$n$);
-- Only the owner's tap lets a first order go, whatever the rule about unanswered orders says.
select pg_temp.swap('public.order_unanswered(timestamptz)', $o$array['duplicate_order',$o$, $n$array['first_order', 'duplicate_order',$n$);
-- One message each, never a group, however many there are that day.
select pg_temp.swap('public.owner_channel_collect_orders(timestamptz)', $o$coalesce(q.reasons = '{day_cap}', false) as for_cap$o$, $n$coalesce(q.reasons = '{day_cap}', false) as for_cap, coalesce('first_order' = any(q.reasons), false) as first$n$);
select pg_temp.swap('public.owner_channel_collect_orders(timestamptz)', $o$continue when r.place >= 20 or r.for_cap;$o$, $n$continue when (r.place >= 20 or r.for_cap) and not r.first;$n$);
-- An order the owner stopped before it left never reached Taager, so nothing can be compared for it: the next one takes its place among the first five.
select pg_temp.swap('public.taager_offer_first_orders(text,text)', $o$and c.placed_at >= t.since$o$, $n$and c.placed_at >= t.since and not exists (select 1 from public.store_orders o where (o.store_code, o.order_number) = (c.store_code, c.order_number) and o.status = 'refused')$n$);

-- ---- ads: none while the opening is quiet
select pg_temp.swap('public.ads_blocker_settings(public.ad_campaigns,timestamptz)', $o$  if not st.checkout_enabled then return 'ordering_off'; end if;$o$, $n$  if not st.checkout_enabled then return 'ordering_off'; end if;
  if public.store_quiet(c.store_code) then return 'quiet_opening'; end if;$n$);

-- ---- 2. the gate's line "test order"
select pg_temp.swap('public.launch_lines_now(text,boolean,timestamptz)', $o$      where t.store_code = p_store and t.status = 'delivered'); why := case when not ok then 'none' end; return next;$o$, $n$      where t.store_code = p_store and t.status = 'delivered'); why := case when not ok then 'none' end;
    -- Nobody in this country can receive one: watch mode, the cap, and the proof of another store together stand in for it.
    if not ok and p_store not in ('sa', 'ae') and (select o.no_receiver from public.store_opening o where o.store_code = p_store) then
      why := case when exists (select 1 from public.taager_offer_types_used(p_store) k left join public.taager_offer_trust g on (g.store_code, g.offer_type) = (p_store, k.offer_type) where coalesce(g.state, 'listed') = 'listed') then 'not_watched'
        when not exists (select 1 from public.store_day_caps c where c.store_code = p_store and c.per_day is not null) then 'no_cap'
        when not exists (select 1 from public.order_tracking t join public.store_orders o on (o.store_code, o.connector_order_id) = (t.store_code, t.woo_order_id) join public.launch_windows x on x.store_code = o.store_code and o.created_at between x.opened_at and x.ends_at
          where t.store_code <> p_store and t.status = 'delivered') then 'no_other_store' end;
      ok := why is null;
    end if; return next;$n$);

-- ---- 3. how a store was opened
select pg_temp.swap('public.launch_gate_guard()', $o$  return new;$o$, $n$  insert into public.store_opening as o (store_code, opened_as, opened_at) values (new.code, case when v_test then 'window' else 'customers' end, now())
  on conflict (store_code) do update set opened_as = excluded.opened_as, opened_at = excluded.opened_at;
  return new;$n$);
select pg_temp.swap('public.launch_window_end()', $o$closed_at is null; return null;$o$, $n$closed_at is null; update public.store_opening set opened_as = null where store_code = new.code; return null;$n$);
-- Over: the window's time has ended, or the store was opened for a window that is not there any more.
create or replace function public.launch_window_over(p_store text, p_now timestamptz default now()) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.launch_windows w where w.store_code = p_store and w.closed_at is null and w.ends_at <= p_now)
      or exists (select 1 from public.store_opening o where o.store_code = p_store and o.opened_as = 'window' and not exists (select 1 from public.launch_windows w where w.store_code = p_store and w.closed_at is null and w.ends_at > p_now)) $$;
select pg_temp.swap('public.launch_tick(timestamptz)', $o$  -- 80% of the day's cap, and the cap itself: one message each a day.$o$, $n$  -- Open without a running window and without having passed the gate: closed at once, unless every line is green this moment. A store that did pass the
  -- gate is not closed here by a line that turns red later: what each red line does to an open store stands in launch_lines.
  for r in select s.code, o.opened_as from public.stores s left join public.store_opening o on o.store_code = s.code where s.checkout_enabled and o.opened_as is distinct from 'customers'
             and not exists (select 1 from public.launch_windows w where w.store_code = s.code and w.closed_at is null and w.ends_at > p_now) loop
    if r.opened_as is null and not exists (select 1 from public.launch_lines_now(r.code, false, p_now) x where not x.ok) then
      insert into public.store_opening as o (store_code, opened_as, opened_at) values (r.code, 'customers', p_now) on conflict (store_code) do update set opened_as = excluded.opened_as, opened_at = excluded.opened_at;
      continue;
    end if;
    update public.stores set checkout_enabled = false where code = r.code and checkout_enabled;
    perform public.owner_channel_put(p_now, 'closed_unproven', r.code, 'closed-unproven:' || r.code || ':' || extract(epoch from p_now)::bigint, jsonb_build_object('store', r.code), true); n := n + 1;
  end loop;
  -- 80% of the day's cap, and the cap itself: one message each a day.$n$);

-- ---- /admin: both switches beside the gate
select pg_temp.swap('public.owner_launch()', $o$'today', public.store_day_orders(s.code))$o$, $n$'today', public.store_day_orders(s.code), 'quiet', public.store_quiet(s.code), 'no_receiver', coalesce((select o.no_receiver from public.store_opening o where o.store_code = s.code), false))$n$);
drop function pg_temp.swap(text, text, text);
