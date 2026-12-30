-- The launch gate, the test window and the daily cap (session 33, docs/handoff/LAUNCH-GATE.md). A store starts to take orders only when every line is green,
-- and the database itself refuses it otherwise. Nothing is switched on here; every store stays closed.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times', p_fn, n; end if; execute replace(v, p_old, p_new); end $$;

-- ---- the lines, and what a line that turns red does while the store is open ----
create table public.launch_lines (
  line text primary key, place integer not null unique, for_test boolean not null default true,
  when_red text not null check (when_red in ('closes', 'pauses_ads', 'warns')),
  own_message boolean not null default true, -- another message of the list of problems says it already
  why text not null);
insert into public.launch_lines(line, place, when_red, own_message, why) values
  ('taager_file', 1, 'closes', true, 'Late: ads pause first. After 72 hours nobody knows what is in stock, so ordering closes by itself and opens again with the next good file.'),
  ('held_file', 2, 'warns', true, 'The last good prices stay on sale, so customers are safe while the file waits.'),
  ('stock_control', 3, 'closes', false, 'Without it the store could sell pieces that are not there. The database does not let it be switched off while the store is open.'),
  ('prices_offers', 4, 'pauses_ads', false, 'Every order is priced again when it is sent, so no customer pays a wrong price; but no money goes to ads until the prices are looked at.'),
  ('offers_confirmed', 5, 'warns', true, 'A kind of offer that Taager charges differently is switched off by itself in that store.'),
  ('night', 6, 'warns', true, 'Yesterday''s prices and offers still hold for a day.'),
  ('order_site', 7, 'pauses_ads', true, 'Orders are taken and kept safe with us, and go on when the site is back. Ads wait.'),
  ('order_search', 8, 'warns', true, 'Orders still arrive; only looking one up is slower.'),
  ('dry_order', 9, 'pauses_ads', true, 'If real orders fail too, nothing is lost by staying open; if only the test fails, closing would send good customers away.'),
  ('backup', 10, 'warns', false, 'An old copy hurts nobody today.'),
  ('telegram', 11, 'warns', true, 'Customers notice nothing; /admin shows the same list.'),
  ('order_protection', 12, 'warns', false, 'Orders still arrive; only the second safety net is missing.'),
  ('daily_cap', 13, 'warns', false, 'Without a cap nothing stops a rush.'),
  ('customer_pages', 14, 'warns', true, 'Customers can order, but the rules must be readable: repair the same day.'),
  ('problems', 15, 'pauses_ads', true, 'Each problem has its own message; ads wait until it is over.'),
  ('test_order', 16, 'warns', false, 'It is delivered once and stays delivered.');
update public.launch_lines set for_test = false where line = 'test_order';
-- How old a good answer may be.
create table public.launch_rules (one boolean primary key default true check (one), backup_open_hours integer not null default 24, backup_run_hours integer not null default 432, telegram_hours integer not null default 48, night_hours integer not null default 28, window_minutes integer not null default 120 check (window_minutes between 5 and 120));
insert into public.launch_rules default values;
-- The daily cap of each store. Its figure is written by the owner in /admin, never in a file of this public repository.
create table public.store_day_caps (store_code text primary key references public.stores(code), per_day integer check (per_day between 1 and 5000), changed_at timestamptz, changed_by uuid);
insert into public.store_day_caps(store_code) select s.code from public.stores s;
-- A test window: the store is open for a known person, for two hours at most.
create table public.launch_windows (id bigint generated always as identity primary key, store_code text not null references public.stores(code), opened_at timestamptz not null default now(), ends_at timestamptz not null, closed_at timestamptz, opened_by uuid, check (ends_at <= opened_at + interval '2 hours'));
create unique index launch_windows_one_open on public.launch_windows(store_code) where closed_at is null;
-- Written by the backup job itself after the copy is stored and compared.
create table public.backup_runs (id bigint generated always as identity primary key, kind text not null check (kind in ('full', 'orders')), at timestamptz not null default now(), mb numeric);
alter table public.launch_lines enable row level security; alter table public.launch_rules enable row level security; alter table public.store_day_caps enable row level security; alter table public.launch_windows enable row level security; alter table public.backup_runs enable row level security;
revoke all on public.launch_lines, public.launch_rules, public.store_day_caps, public.launch_windows, public.backup_runs from public, anon, authenticated;
grant select on public.launch_lines, public.launch_rules, public.store_day_caps, public.launch_windows, public.backup_runs to service_role;
create function public.backup_note(p_kind text, p_mb numeric) returns void language sql security definer set search_path to '' as $$
  insert into public.backup_runs(kind, mb) values (p_kind, p_mb); delete from public.backup_runs b where b.at < now() - interval '200 days' $$;

-- ---- the four pages a customer may ask for are looked at by the watcher ----
alter table public.watch_rules drop constraint watch_rules_kind_check, add constraint watch_rules_kind_check check (kind in ('dry_order', 'order_site', 'site_daily', 'errors', 'usage', 'pages', 'site_products'));
insert into public.watch_rules values ('pages', true, 360, 720, 2);
select pg_temp.swap('public.watch_due(timestamptz)', $o$r.kind in ('dry_order', 'order_site', 'site_daily') and (r.kind <> 'dry_order' or s.catalog_release_enabled)$o$, $n$r.kind in ('dry_order', 'order_site', 'site_daily', 'pages') and (r.kind not in ('dry_order', 'pages') or s.catalog_release_enabled)$n$);

-- ---- the gate ----
create function public.launch_window_over(p_store text, p_now timestamptz default now()) returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.launch_windows w where w.store_code = p_store and w.closed_at is null and w.ends_at <= p_now) $$;
/** One row for each line of the gate, as it is now. `why` is a short sign; the words are in _shared/watch/gate-words.ts. */
create function public.launch_lines_now(p_store text, p_test boolean default false, p_now timestamptz default now()) returns table(line text, ok boolean, why text) language plpgsql stable security definer set search_path to '' as $$
declare u public.launch_rules; h public.brain_health; f record; s record; w record; a record; v_kinds text; v_last timestamptz; v_flags integer; v_open boolean;
begin
  select * into u from public.launch_rules; select st.checkout_enabled into v_open from public.stores st where st.code = p_store; if not found then raise exception 'unknown_store' using errcode = '22023'; end if;
  -- 1, 2. Taager's file: the last one that arrived whole was judged and accepted, and it is not late.
  select b.verdict into f from public.taager_sync_batches b where b.market = p_store and b.completed_at is not null and b.source <> 'taager-stock' order by b.completed_at desc limit 1;
  line := 'taager_file'; why := case when public.store_sync_step(p_store, p_now) <> 'fresh' then 'late' when f.verdict is null then 'not_judged' when f.verdict not in ('passed', 'accepted') then 'not_accepted' end; ok := why is null; return next;
  line := 'held_file'; why := case when exists (select 1 from public.taager_sync_batches b where b.market = p_store and b.verdict = 'held') then 'held' end; ok := why is null; return next;
  line := 'stock_control'; ok := exists (select 1 from public.stock_rules r where r.store_code = p_store and r.enabled); why := case when not ok then 'off' end; return next;
  -- 4, 6. Last night. An old comparison with another shop is no wrong price.
  select * into h from public.brain_health x where x.store_code = p_store and x.trigger = 'schedule' and x.checked_at > p_now - make_interval(hours => u.night_hours) order by x.checked_at desc limit 1;
  select r.audited_at, coalesce((select sum(v::integer) from jsonb_each_text(coalesce(r.result->'counts', '{}')) e(k, v) where k <> 'stale_evidence'), 0) as n into a from public.price_audit_runs r where r.store_code = p_store order by r.audited_at desc limit 1;
  line := 'prices_offers'; why := case when h.id is null or a.audited_at is null or a.audited_at < p_now - make_interval(hours => u.night_hours) then 'old'
    when a.n > 0 then 'prices' when exists (select 1 from jsonb_array_elements(h.results) e where e->>'ok' = 'false' and e->>'name' in ('nightly price_audit', 'nightly standing_offers', 'nightly daily_offers', 'nightly amounts', 'nightly reprice', 'nightly reprice_rules')) then 'offers' end; ok := why is null; return next;
  -- 5. In a test window the test order itself is the check: every kind is watched from the first order.
  select string_agg(t.offer_type, ', ' order by t.offer_type) into v_kinds from public.taager_offer_types_used(p_store) t left join public.taager_offer_trust g on (g.store_code, g.offer_type) = (p_store, t.offer_type) where coalesce(g.state, 'listed') = 'listed';
  line := 'offers_confirmed'; ok := p_test or v_kinds is null; why := case when not ok then v_kinds end; return next;
  line := 'night'; ok := coalesce(h.ok, false); why := case when h.id is null then 'missing' when not h.ok then 'failed' end; return next;
  -- 7, 8. The order site: our own look with the real key, and Taager's listening hook.
  select x.at, x.ok, x.why into s from public.watch_state x where x.kind = 'order_site' and x.store_code = p_store;
  select x.refused, x.hooks->>'ok' = 'true' as listens into w from public.woo_site_checks x where x.store_code = p_store;
  line := 'order_site'; why := case when not exists (select 1 from public.woo_connections c where c.store_code = p_store) then 'not_linked' when s.at is null or s.at < p_now - interval '75 minutes' then 'not_looked'
    when not s.ok and s.why not in ('search', 'file_old') then s.why when w.refused is distinct from false then 'key_refused' when w.listens is distinct from true then 'taager_not_listening' end; ok := why is null; return next;
  line := 'order_search'; why := case when s.at is null or s.at < p_now - interval '75 minutes' then 'not_looked' when not s.ok then s.why end; ok := why is null; return next;
  select x.at, x.ok, x.why into s from public.watch_state x where x.kind = 'dry_order' and x.store_code = p_store;
  line := 'dry_order'; why := case when s.at is null or s.at < p_now - case when v_open then interval '45 minutes' else interval '8 hours' end then 'not_looked' when not s.ok then s.why end; ok := why is null; return next;
  -- 10 to 14.
  select max(b.at) into v_last from public.backup_runs b where b.kind = 'full';
  line := 'backup'; ok := coalesce(v_last > p_now - make_interval(hours => case when v_open then u.backup_run_hours else u.backup_open_hours end), false); why := case when not ok then 'old' end; return next;
  line := 'telegram'; why := case when not exists (select 1 from public.owner_channel c where c.tg_user is not null) then 'not_connected'
    when exists (select 1 from public.owner_channel_outbox o where o.via = 'telegram' and o.sent_at is null and o.tries >= 3) then 'stuck'
    when not v_open and not exists (select 1 from public.owner_channel_outbox o where o.kind = 'launch_test' and o.sent_at > p_now - make_interval(hours => u.telegram_hours)) then 'no_test' end; ok := why is null; return next;
  line := 'order_protection'; why := case when not coalesce((select c.enabled from public.order_copy_rule c), false) then 'copy_off' when not coalesce((select x.robot_orders from public.order_safety x), false) then 'robot_off' end; ok := why is null; return next;
  line := 'daily_cap'; ok := exists (select 1 from public.store_day_caps c where c.store_code = p_store and c.per_day is not null); why := case when not ok then 'none' end; return next;
  select x.at, x.ok, x.why into s from public.watch_state x where x.kind = 'pages' and x.store_code = p_store;
  line := 'customer_pages'; why := case when s.at is null or s.at < p_now - interval '26 hours' then 'not_looked' when not s.ok then s.why end; ok := why is null; return next;
  -- 15. Only problems that touch orders; the ones with a line of their own are not said twice.
  select string_agg(distinct p.kind, ', ') into v_kinds from public.owner_channel_problems p where p.opened_at is not null and p.closed_at is null and (p.store_code is null or p.store_code = p_store)
    and (p.kind in ('store_down', 'store_hidden', 'ordering_down', 'orders_unsent', 'store_errors') or (p.kind = 'function_errors' and p.detail->>'why' in ('order', 'order_send', 'scheduler')));
  line := 'problems'; ok := v_kinds is null; why := v_kinds; return next;
  if not p_test then
    -- A real order, taken in a test window of this store, that Taager delivered.
    line := 'test_order'; ok := exists (select 1 from public.order_tracking t join public.store_orders o on (o.store_code, o.connector_order_id) = (t.store_code, t.woo_order_id) join public.launch_windows x on x.store_code = o.store_code and o.created_at between x.opened_at and x.ends_at
      where t.store_code = p_store and t.status = 'delivered'); why := case when not ok then 'none' end; return next;
  end if;
end $$;
create function public.launch_gate(p_store text, p_test boolean default false, p_now timestamptz default now()) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('store', p_store, 'for', case when p_test then 'test' else 'customers' end, 'ready', bool_and(n.ok), 'red', count(*) filter (where not n.ok),
    'lines', jsonb_agg(jsonb_build_object('line', n.line, 'ok', n.ok, 'why', n.why, 'when_red', l.when_red, 'because', l.why) order by l.place)) from public.launch_lines_now(p_store, p_test, p_now) n join public.launch_lines l on l.line = n.line
$$;

-- The lock. Whatever writes "ordering on", by hand or by a page, meets it. A window that is open asks for one line less.
create function public.launch_gate_guard() returns trigger language plpgsql security definer set search_path to '' as $$
declare v text; v_test boolean := exists (select 1 from public.launch_windows w where w.store_code = new.code and w.closed_at is null and w.ends_at > now());
begin
  if not new.catalog_release_enabled then raise exception 'launch_gate: store_hidden' using errcode = '22023'; end if;
  select string_agg(n.line, ', ' order by l.place) into v from public.launch_lines_now(new.code, v_test) n join public.launch_lines l on l.line = n.line where not n.ok;
  if v is not null then raise exception 'launch_gate: %', v using errcode = '22023', hint = 'select public.launch_gate(store) says why.'; end if;
  return new;
end $$;
-- After the two older locks (their names come later in the alphabet run later), so their own words stay the first ones heard.
create trigger zz_launch_gate_guard before update of checkout_enabled on public.stores for each row when (new.checkout_enabled and not old.checkout_enabled) execute function public.launch_gate_guard();
create trigger zz_launch_gate_guard_new before insert on public.stores for each row when (new.checkout_enabled) execute function public.launch_gate_guard();
-- Closed by whoever: the window is over too.
create function public.launch_window_end() returns trigger language plpgsql security definer set search_path to '' as $$
begin update public.launch_windows set closed_at = now() where store_code = new.code and closed_at is null; return null; end $$;
create trigger launch_window_end after update of checkout_enabled on public.stores for each row when (old.checkout_enabled and not new.checkout_enabled) execute function public.launch_window_end();

-- ---- the test window ----
-- Called by the owner in /admin, or by a session in the SQL workflow after the owner's yes.
create function public.launch_window_open(p_store text, p_minutes integer default 120) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_ends timestamptz;
begin
  if not (public.brain_is_member(p_store) or (auth.uid() is null and session_user in ('postgres', 'supabase_admin'))) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_minutes is null or p_minutes not between 5 and (select r.window_minutes from public.launch_rules r) then raise exception 'invalid_minutes' using errcode = '22023'; end if;
  if (select s.checkout_enabled from public.stores s where s.code = p_store) then raise exception 'already_open' using errcode = '22023'; end if;
  update public.launch_windows set closed_at = now() where store_code = p_store and closed_at is null;
  insert into public.launch_windows(store_code, ends_at, opened_by) values (p_store, now() + make_interval(mins => p_minutes), auth.uid()) returning ends_at into v_ends;
  -- Every kind of offer the store uses: its first five orders are compared with what Taager charges.
  perform public.taager_offer_watch(p_store, u.offer_type, 'Test window: the first five orders are compared') from public.taager_offer_types_used(p_store) u left join public.taager_offer_trust t on (t.store_code, t.offer_type) = (p_store, u.offer_type) where coalesce(t.state, 'listed') = 'listed';
  update public.stores set checkout_enabled = true where code = p_store;
  if auth.uid() is not null then insert into public.ordering_switch_log(store_code, enabled, changed_by) values (p_store, true, auth.uid()); end if;
  return jsonb_build_object('store', p_store, 'ends_at', v_ends);
end $$;
-- A window is for one known person: it never slides into a real opening.
select pg_temp.swap('public.brain_set_checkout(text, boolean)', $o$  if p_enabled then
    if not (select$o$, $n$  if p_enabled and exists (select 1 from public.launch_windows w where w.store_code = p_store and w.closed_at is null) then raise exception 'test_window_open' using errcode = '22023'; end if;
  if p_enabled then
    if not (select$n$);
-- The hour it ends it is over, also when the clock's job is late.
select pg_temp.swap('public.order_checkout_state(text)', $o$select s.checkout_enabled and s.catalog_release_enabled from$o$, $n$select s.checkout_enabled and s.catalog_release_enabled and not public.launch_window_over(s.code) from$n$);
select pg_temp.swap('public.order_begin(text, uuid, text, text, text, text, jsonb, jsonb, jsonb)', $o$(s.checkout_enabled or current_setting$o$, $n$((s.checkout_enabled and not public.launch_window_over(s.code)) or current_setting$n$);

-- ---- the daily cap ----
/** The day begins at midnight in the store's country. An order that waits for the owner counts only once it is let through. */
create function public.store_day_start(p_store text, p_now timestamptz default now()) returns timestamptz language sql stable set search_path to '' as $$
  select date_trunc('day', p_now at time zone z) at time zone z from (select case p_store when 'ae' then 'Asia/Dubai' when 'om' then 'Asia/Muscat' when 'eg' then 'Africa/Cairo' when 'iq' then 'Asia/Baghdad' else 'Asia/Riyadh' end as z) x $$;
create function public.store_day_orders(p_store text, p_now timestamptz default now()) returns integer language sql stable security definer set search_path to '' as $$
  select count(*)::integer from public.store_orders o where o.store_code = p_store and o.created_at >= public.store_day_start(p_store, p_now) and o.created_at <= p_now and o.status <> 'refused'
    and not exists (select 1 from public.order_quality_queue q where (q.store_code, q.order_ref) = (o.store_code, o.order_number) and q.status <> 'released') $$;
create function public.store_day_full(p_store text) returns boolean language plpgsql volatile security definer set search_path to '' as $$
declare v_cap integer := (select c.per_day from public.store_day_caps c where c.store_code = p_store);
begin
  -- A dry order is no order: it is not counted and not stopped.
  if v_cap is null or current_setting('yawmiyati.dry_order', true) = 'on' then return false; end if;
  -- Orders are counted one after the other, so that a rush cannot pass the cap together. Only far below a large cap nobody waits.
  if public.store_day_orders(p_store) * 100 >= v_cap * 60 or v_cap <= 200 then perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('order_day:' || p_store, 0)); end if;
  return public.store_day_orders(p_store, clock_timestamp()) >= v_cap;
end $$;
select pg_temp.swap('public.order_gate(text, text, text, text, text, text, jsonb, jsonb)', $o$  v_reasons := array(select jsonb_array_elements_text(v->'reasons'));$o$, $n$  -- Over the day's cap an honest order is taken and waits for the owner, like any held one.
  if v->>'action' = 'allow' and public.store_day_full(p_store) then v := v || jsonb_build_object('action', 'hold', 'reasons', v->'reasons' || '["day_cap"]'::jsonb); end if;
  v_reasons := array(select jsonb_array_elements_text(v->'reasons'));$n$);
create function public.owner_day_cap_set(p_store text, p_per_day integer) returns integer language plpgsql security definer set search_path to '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_per_day is null or p_per_day not between 1 and 5000 then raise exception 'invalid' using errcode = '22023'; end if;
  update public.store_day_caps set per_day = p_per_day, changed_at = now(), changed_by = auth.uid() where store_code = p_store; return p_per_day;
end $$;

-- ---- while a store is open ----
create function public.launch_tick(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path to '' as $$
declare r record; n integer := 0; v_cap integer; v_today integer; v_rows jsonb := '[]';
begin
  -- A window whose time is over.
  for r in select w.* from public.launch_windows w where w.closed_at is null and w.ends_at <= p_now loop
    update public.stores set checkout_enabled = false where code = r.store_code and checkout_enabled;
    update public.launch_windows set closed_at = p_now where id = r.id and closed_at is null;
    if r.opened_by is not null then insert into public.ordering_switch_log(store_code, enabled, changed_by) values (r.store_code, false, r.opened_by); end if;
    perform public.owner_channel_put(p_now, 'window_closed', r.store_code, 'window:' || r.id, jsonb_build_object('store', r.store_code, 'orders', (select count(*) from public.store_orders o where o.store_code = r.store_code and o.created_at between r.opened_at and r.ends_at))); n := n + 1;
  end loop;
  -- 80% of the day's cap, and the cap itself: one message each a day.
  for r in select s.code from public.stores s where s.checkout_enabled loop
    select c.per_day into v_cap from public.store_day_caps c where c.store_code = r.code; continue when v_cap is null;
    v_today := public.store_day_orders(r.code, p_now);
    if v_today * 100 >= v_cap * 80 then
      perform public.owner_channel_put(p_now, 'day_cap', r.code, 'cap:' || r.code || ':' || public.store_day_start(r.code, p_now)::text, jsonb_build_object('store', r.code, 'orders', v_today, 'cap', v_cap), true)
       where not exists (select 1 from public.owner_channel_outbox o where o.dedupe = 'cap:' || r.code || ':' || public.store_day_start(r.code, p_now)::text); end if;
  end loop;
  if extract(minute from p_now)::integer % 5 <> 0 then return n; end if;
  -- Red lines of an open store that nothing else tells. Twice in a row, five minutes apart: one bad reading is no alarm. Not for a window: it is watched by a person.
  for r in select s.code, l.line, l.when_red, x.ok, x.why from public.stores s cross join lateral public.launch_lines_now(s.code, true, p_now) x join public.launch_lines l on l.line = x.line and not l.own_message
            where s.checkout_enabled and not exists (select 1 from public.launch_windows w where w.store_code = s.code and w.closed_at is null) loop
    if public.owner_channel_problem(p_now, 'launch:' || r.line || ':' || r.code, 'launch', r.code, not r.ok, jsonb_build_object('why', r.line, 'ads', r.when_red <> 'warns'), 2) then v_rows := v_rows || jsonb_build_object('store', r.code, 'why', r.line); end if;
    if r.line = 'stock_control' and not r.ok and exists (select 1 from public.owner_channel_problems p where p.key = 'launch:stock_control:' || r.code and p.opened_at is not null and p.closed_at is null) then update public.stores set checkout_enabled = false where code = r.code; end if;
  end loop;
  for r in select p.key, p.store_code from public.owner_channel_problems p join public.stores s on s.code = p.store_code where p.kind = 'launch' and p.opened_at is not null and p.closed_at is null and not s.checkout_enabled loop
    perform public.owner_channel_problem(p_now, r.key, 'launch', r.store_code, false, '{}'); end loop;
  perform public.watch_tell(p_now, 'launch', v_rows, false);
  return n + jsonb_array_length(v_rows);
end $$;
-- Ads wait while a line that says so is red.
select pg_temp.swap('public.ads_blocker_settings(ad_campaigns, timestamptz)', $o$q.kind in ('store_down', 'ordering_down') and$o$, $n$(q.kind in ('store_down', 'ordering_down', 'dry_order', 'order_site', 'orders_unsent') or (q.kind = 'function_errors' and q.detail->>'why' in ('order', 'order_send')) or (q.kind = 'launch' and q.detail->>'ads' = 'true')) and$n$);

-- ---- the owner's page ----
create function public.owner_launch() returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not exists (select 1 from public.stores x where public.brain_is_member(x.code)) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_agg(public.launch_gate(s.code) || jsonb_build_object('open', s.checkout_enabled, 'window_ends', (select w.ends_at from public.launch_windows w where w.store_code = s.code and w.closed_at is null and w.ends_at > now()),
     'cap', (select c.per_day from public.store_day_caps c where c.store_code = s.code), 'today', public.store_day_orders(s.code)) order by array_position(array['sa', 'ae', 'om', 'eg', 'iq'], s.code)) from public.stores s where public.brain_is_member(s.code));
end $$;
/** The test message the gate asks for, and a dry order and a look at the order site as soon as the watcher's clock comes by. */
create function public.launch_check_now(p_store text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not (public.brain_is_member(p_store) or (auth.uid() is null and session_user in ('postgres', 'supabase_admin'))) then raise exception 'forbidden' using errcode = '42501'; end if;
  -- At most one test message in ten minutes.
  if not exists (select 1 from public.owner_channel_outbox o where o.kind = 'launch_test' and o.created_at > now() - interval '10 minutes') then
    perform public.owner_channel_put(now(), 'launch_test', null, 'launch_test:' || extract(epoch from now())::bigint, '{}', true); end if;
  update public.watch_state set taken_at = null where store_code = p_store and kind in ('dry_order', 'order_site', 'pages') and coalesce(at, '-infinity') < now() - interval '5 minutes';
  return public.launch_gate(p_store);
end $$;

do $$ declare f text; begin
  foreach f in array array['backup_note(text, numeric)', 'launch_window_over(text, timestamptz)', 'launch_lines_now(text, boolean, timestamptz)', 'launch_gate(text, boolean, timestamptz)', 'launch_gate_guard()', 'launch_window_end()', 'launch_window_open(text, integer)', 'store_day_start(text, timestamptz)',
      'store_day_orders(text, timestamptz)', 'store_day_full(text)', 'owner_day_cap_set(text, integer)', 'launch_tick(timestamptz)', 'owner_launch()', 'launch_check_now(text)'] loop execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; end loop;
  foreach f in array array['launch_window_open(text, integer)', 'owner_day_cap_set(text, integer)', 'owner_launch()', 'launch_check_now(text)'] loop execute 'grant execute on function public.' || f || ' to authenticated'; end loop;
end $$;
select cron.schedule('yawmiyati-launch', '* * * * *', 'select public.launch_tick();');
