-- Takes back 20270130100000_quiet_opening.sql. Orders that wait as a first order go to the order site as ordinary held orders with the next minute.
-- It refuses while a store takes orders: nothing would know any more how that store was opened.
do $$ begin if exists (select 1 from public.stores s where s.checkout_enabled) then raise exception 'Close every store first.'; end if; end $$;
CREATE OR REPLACE FUNCTION public.ads_blocker_settings(c ad_campaigns, p_now timestamp with time zone)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s public.ads_settings; p public.ad_platforms; st public.stores; v_video text;
begin
  select * into s from public.ads_settings; select * into p from public.ad_platforms x where x.channel = c.channel; select * into st from public.stores x where x.code = c.store_code;
  if not s.live then return 'ads_off'; end if;
  if p.mode = 'off' then return 'platform_off'; end if;
  if c.money is distinct from p.money then return 'money_changed'; end if;
  if c.money = 'credit' and (p.credit_over or p.credit_usd is null or p.credit_ends is null or public.ads_day(p_now + interval '3 hours') >= p.credit_ends or coalesce(p.credit_seen_usd, 1) <= 0) then return 'credit_ended'; end if;
  if not st.catalog_release_enabled then return 'store_hidden'; end if;
  if not st.checkout_enabled then return 'ordering_off'; end if;
  if exists (select 1 from public.ad_store_gates g where g.store_code = c.store_code and g.state = 'stopped') then return 'order_wrong'; end if;
  -- Creatify reads only while a session is open. Two days without numbers: nobody knows what the ads do, so they stop.
  if p.mode = 'creatify' and c.have = 'running' and greatest(p.read_at, c.started_at) < p_now - interval '54 hours' then return 'no_numbers'; end if;
  if exists (select 1 from public.owner_channel_problems q where (q.kind in ('store_down', 'ordering_down', 'dry_order', 'order_site', 'orders_unsent') or (q.kind = 'function_errors' and q.detail->>'why' in ('order', 'order_send')) or (q.kind = 'launch' and q.detail->>'ads' = 'true')) and q.opened_at is not null and q.closed_at is null and (q.store_code is null or q.store_code = c.store_code)) then return 'page_down'; end if;
  if public.store_sync_step(c.store_code, p_now) <> 'fresh' then return 'sync_late'; end if;
  if c.listing_id is null then
    select x.state into v_video from public.ad_videos x where x.id = c.video_id;
    if p.visitors is null then return 'no_visitors_audience'; end if;
    if v_video in ('draft', 'retired') then return 'video_retired'; end if;
    if (public.order_ad_stops(c.store_code)->>'store')::boolean then return 'refused_orders'; end if;
    if c.state = 'on' and not public.ads_brand_ok(0) then return 'brand_share'; end if;
  end if;
  return null;
end $function$
;
CREATE OR REPLACE FUNCTION public.launch_gate_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v text; v_test boolean := exists (select 1 from public.launch_windows w where w.store_code = new.code and w.closed_at is null and w.ends_at > now());
begin
  if not new.catalog_release_enabled then raise exception 'launch_gate: store_hidden' using errcode = '22023'; end if;
  select string_agg(n.line, ', ' order by l.place) into v from public.launch_lines_now(new.code, v_test) n join public.launch_lines l on l.line = n.line where not n.ok;
  if v is not null then raise exception 'launch_gate: %', v using errcode = '22023', hint = 'select public.launch_gate(store) says why.'; end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.launch_lines_now(p_store text, p_test boolean DEFAULT false, p_now timestamp with time zone DEFAULT now())
 RETURNS TABLE(line text, ok boolean, why text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u public.launch_rules; h public.brain_health; f record; s record; w record; a record; v_kinds text; v_last timestamptz; v_flags integer; v_open boolean;
begin
  select * into u from public.launch_rules; select st.checkout_enabled into v_open from public.stores st where st.code = p_store; if not found then raise exception 'unknown_store' using errcode = '22023'; end if;
  -- 1, 2. Taager's file: the last one that arrived whole was judged and accepted, and it is not late.
  select b.verdict into f from public.taager_sync_batches b where b.market = p_store and b.completed_at is not null and b.source <> 'taager-stock' order by b.completed_at desc limit 1;
  line := 'taager_file'; why := case when public.catalogue_paused() then 'paused' when public.store_sync_step(p_store, p_now) <> 'fresh' then 'late' when f.verdict is null then 'not_judged' when f.verdict not in ('passed', 'accepted') then 'not_accepted' end; ok := why is null; return next;
  line := 'held_file'; why := case when exists (select 1 from public.taager_sync_batches b where b.market = p_store and b.verdict = 'held') then 'held' end; ok := why is null; return next;
  line := 'stock_control'; ok := exists (select 1 from public.stock_rules r where r.store_code = p_store and r.enabled); why := case when not ok then 'off' end; return next;
  -- 4, 6. Last night. An old comparison with another shop is no wrong price.
  select * into h from public.brain_health x where x.store_code = p_store and x.trigger = 'schedule' and x.checked_at > p_now - make_interval(hours => u.night_hours) order by x.checked_at desc limit 1;
  select r.audited_at, coalesce((select sum(v::integer) from jsonb_each_text(coalesce(r.result->'counts', '{}')) e(k, v) where k <> 'stale_evidence'), 0) as n into a from public.price_audit_runs r where r.store_code = p_store order by r.audited_at desc limit 1;
  line := 'prices_offers'; why := case when public.catalogue_paused() then 'paused' when h.id is null or a.audited_at is null or a.audited_at < p_now - make_interval(hours => u.night_hours) then 'old'
    when a.n > 0 then 'prices' when exists (select 1 from jsonb_array_elements(h.results) e where e->>'ok' = 'false' and e->>'name' in ('nightly price_audit', 'nightly standing_offers', 'nightly daily_offers', 'nightly amounts', 'nightly reprice', 'nightly reprice_rules')) then 'offers' end; ok := why is null; return next;
  -- 5. In a test window the test order itself is the check: every kind is watched from the first order.
  select string_agg(t.offer_type, ', ' order by t.offer_type) into v_kinds from public.taager_offer_types_used(p_store) t left join public.taager_offer_trust g on (g.store_code, g.offer_type) = (p_store, t.offer_type) where coalesce(g.state, 'listed') = 'listed';
  line := 'offers_confirmed'; ok := p_test or v_kinds is null; why := case when not ok then v_kinds end; return next;
  line := 'night'; why := case when public.catalogue_paused() then 'paused' when h.id is null or ((p_now at time zone 'UTC')::time >= time '04:15' and h.checked_at < ((p_now at time zone 'UTC')::date + time '03:00') at time zone 'UTC') then 'missing' when not h.ok then 'failed' end; ok := why is null; return next;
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
    and (p.kind in ('store_down', 'store_hidden', 'ordering_down', 'orders_unsent') or (p.kind = 'store_errors' and s.ok is not true) or (p.kind = 'function_errors' and p.detail->>'why' in ('order', 'order_send', 'scheduler')));
  line := 'problems'; ok := v_kinds is null; why := v_kinds; return next;
  if not p_test then
    -- A real order, taken in a test window of this store, that Taager delivered.
    line := 'test_order'; ok := exists (select 1 from public.order_tracking t join public.store_orders o on (o.store_code, o.connector_order_id) = (t.store_code, t.woo_order_id) join public.launch_windows x on x.store_code = o.store_code and o.created_at between x.opened_at and x.ends_at
      where t.store_code = p_store and t.status = 'delivered'); why := case when not ok then 'none' end; return next;
  end if;
end $function$
;
CREATE OR REPLACE FUNCTION public.launch_tick(p_now timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    if v_today >= v_cap then
      perform public.owner_channel_put(p_now, 'day_cap', r.code, 'cap-full:' || r.code || ':' || public.store_day_start(r.code, p_now)::text, jsonb_build_object('store', r.code, 'orders', v_today, 'cap', v_cap, 'full', true), true)
       where not exists (select 1 from public.owner_channel_outbox o where o.dedupe = 'cap-full:' || r.code || ':' || public.store_day_start(r.code, p_now)::text);
    elsif v_today * 100 >= v_cap * 80 then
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
end $function$
;
CREATE OR REPLACE FUNCTION public.launch_window_end()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin update public.launch_windows set closed_at = now() where store_code = new.code and closed_at is null; return null; end $function$
;
CREATE OR REPLACE FUNCTION public.launch_window_over(p_store text, p_now timestamp with time zone DEFAULT now())
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (select 1 from public.launch_windows w where w.store_code = p_store and w.closed_at is null and w.ends_at <= p_now) $function$
;
CREATE OR REPLACE FUNCTION public.order_copies_tell(p_now timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare k text; v jsonb; n integer := 0;
begin
  foreach k in array array['orders_waiting', 'orders_ending'] loop
    -- One message an hour at most; what comes up meanwhile is in the next one, once.
    continue when exists (select 1 from public.owner_channel_outbox b where b.kind = k and b.created_at > p_now - interval '1 hour');
    with t as (update public.order_copies c set told_at = case when k = 'orders_waiting' then p_now else c.told_at end, warned_at = case when k = 'orders_ending' then p_now else c.warned_at end
       from public.store_orders o where (o.store_code, o.order_number) = (c.store_code, c.order_number) and o.status in ('received', 'failed') and not c.stop_wanted
        and case k when 'orders_waiting' then c.told_at is null and c.created_at <= p_now - interval '2 hours' else c.warned_at is null and c.delete_after <= p_now + interval '1 day' end
      returning c.store_code, c.order_number, c.created_at, c.delete_after),
    r as (select t.*, row_number() over (order by t.created_at, t.order_number) as place from t)
    select jsonb_build_object('orders', count(*), 'rows', jsonb_agg(jsonb_build_object('store', r.store_code, 'order', r.order_number, 'at', r.created_at, 'ends_at', r.delete_after) order by r.place) filter (where r.place <= 10)) into v from r;
    continue when (v->>'orders')::integer = 0;
    perform public.owner_channel_put(p_now, k, null, k || ':' || extract(epoch from p_now)::bigint, v, k = 'orders_waiting'); n := n + (v->>'orders')::integer;
  end loop;
  return n;
end $function$
;
CREATE OR REPLACE FUNCTION public.order_gate(p_store text, p_phone_hash text, p_browser_hash text, p_basket_hash text, p_order_ref text, p_name_problem text, p_summary jsonb DEFAULT '{}'::jsonb, p_facts jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v jsonb; v_reasons text[];
begin
  -- One at a time per phone: orders sent in the same second are counted one after the other.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('order_phone:' || p_phone_hash, 0));
  v := public.order_gate_preview(p_store, p_phone_hash, p_browser_hash, p_basket_hash, p_name_problem, p_facts);
  -- Over the day's cap an honest order is taken and waits for the owner, like any held one.
  if v->>'action' = 'allow' and public.store_day_full(p_store) then v := v || jsonb_build_object('action', 'hold', 'reasons', v->'reasons' || '["day_cap"]'::jsonb); end if;
  v_reasons := array(select jsonb_array_elements_text(v->'reasons'));
  insert into public.order_attempts(store_code, phone_hash, browser_hash, basket_hash, decision, connection_hash, order_ref, robot)
  values (p_store, p_phone_hash, p_browser_hash, p_basket_hash, v->>'action', case when p_facts->>'connection' ~ '^[0-9a-f]{64}$' then p_facts->>'connection' end, left(p_order_ref, 120),
          case when p_facts->>'robot' in ('ok', 'failed', 'missing', 'unavailable') then p_facts->>'robot' end);
  if v->>'action' = 'hold' then
    insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, summary)
    values (p_store, left(p_order_ref, 120), p_phone_hash, v_reasons, coalesce(p_summary, '{}'::jsonb) - 'name' - 'phone' - 'address' - 'email')
    on conflict (store_code, order_ref) do update set reasons = excluded.reasons, summary = excluded.summary;
  end if;
  delete from public.order_attempts where created_at < now() - interval '7 days';
  return v;
end $function$
;
CREATE OR REPLACE FUNCTION public.order_gate_preview(p_store text, p_phone_hash text, p_browser_hash text, p_basket_hash text, p_name_problem text, p_facts jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select public.order_risk(p_store, p_phone_hash, p_browser_hash, p_basket_hash, coalesce(p_facts, '{}') || case when p_name_problem is null then '{}'::jsonb else '{"name":"unreal"}'::jsonb end)
$function$
;
CREATE OR REPLACE FUNCTION public.order_send_claim(p_store text, p_order_number text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v public.store_orders;
begin
  select * into v from public.store_orders o where o.store_code = p_store and o.order_number = p_order_number for update;
  if not found or v.status = 'refused' then return '{"state":"no"}'; end if;
  if v.status = 'sent' then return '{"state":"sent"}'; end if;
  if v.sending_until > now() then return '{"state":"busy"}'; end if;
  update public.store_orders o set sending_until = now() + interval '90 seconds', send_tries = o.send_tries + 1 where o.store_code = p_store and o.order_number = p_order_number;
  return jsonb_build_object('state', 'send', 'look', v.send_tries > 0, 'placed_at', v.created_at);
end $function$
;
CREATE OR REPLACE FUNCTION public.order_send_due(p_each integer DEFAULT 60, p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('store', x.store_code, 'order', x.order_number) order by x.next_at, x.order_number), '[]') from (
    select k.store_code, k.order_number, k.next_at, row_number() over (partition by k.store_code order by k.next_at, k.order_number) as place
      from public.order_copies k join public.store_orders o using (store_code, order_number)
     where k.next_at <= p_now and k.delete_after > p_now and o.status in ('received', 'failed') and coalesce(o.sending_until, '-infinity') <= p_now) x where x.place <= p_each $function$
;
CREATE OR REPLACE FUNCTION public.order_unanswered(p_now timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s public.order_safety; q record; v_linked boolean := (select c.tg_user is not null from public.owner_channel c); v_n integer; v_done jsonb := '[]';
begin
  select * into s from public.order_safety;
  for q in select x.* from public.order_quality_queue x join public.store_orders o on (o.store_code, o.order_number) = (x.store_code, x.order_ref)
            where s.decide_unanswered and x.status = 'waiting' and x.created_at <= p_now - make_interval(hours => s.decide_hours)
              -- Only when nothing about it looks false, repeated or crowded, and when it did reach the order site.
              and o.status = 'sent' and not x.reasons && array['duplicate_order', 'refused_before', 'cancelled_before', 'no_answer_before', 'unreal_name', 'unreal_phone', 'robot', 'robot_unproved', 'connection_flood', 'trouble_connection', 'invalid_name', 'too_many_orders_phone', 'too_many_pieces_phone']
            order by x.created_at limit 200 for update of x skip locked loop
    continue when public.order_stock_take(q.store_code, q.order_ref) is not null;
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
end $function$
;
CREATE OR REPLACE FUNCTION public.owner_channel_collect_orders(p_now timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_since timestamptz; r record; v_day timestamptz := (p_now at time zone 'Asia/Beirut')::date::timestamp at time zone 'Asia/Beirut'; v_hour timestamptz := date_trunc('hour', p_now);
  v_quiet boolean := public.owner_channel_send_at(p_now, false) > p_now; v_count jsonb; v_id bigint; k text; v_a uuid;
begin
  -- An order placed before the account was linked is old news, and nothing older than two days is announced.
  select greatest(c.linked_at, p_now - interval '2 days') into v_since from public.owner_channel c;
  insert into public.owner_channel_orders(store_code, order_number, kind, noted_at, total_minor)
  select o.store_code, o.order_number, 'new', p_now, o.total_minor from public.store_orders o where o.created_at > v_since and o.status = 'sent' and o.gate_action = 'allow'
  union all select o.store_code, o.order_number, 'failed', p_now, o.total_minor from public.store_orders o where o.created_at > v_since and (o.status = 'failed' or (o.status = 'received' and o.created_at < p_now - interval '15 minutes')) and not exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (o.store_code, o.order_number))
  union all select q.store_code, q.order_ref, 'held', p_now, null from public.order_quality_queue q where q.created_at > v_since and q.status = 'waiting'
  on conflict do nothing;
  perform public.order_copies_tell(p_now);
  -- Decided before its message went out: nothing is left to ask.
  delete from public.owner_channel_outbox b using public.owner_actions a, public.order_quality_queue q where b.kind = 'order_held' and b.sent_at is null and a.id = b.action_id and q.id = (a.payload->>'queue')::uuid and q.status <> 'waiting';
  select jsonb_object_agg(x.kind, x.c) into v_count from (select o.kind, count(*) filter (where exists (select 1 from public.owner_channel_outbox b where b.id = o.outbox_id and b.kind = 'order_' || o.kind)) as c from public.owner_channel_orders o where o.noted_at >= v_day group by o.kind) x;
  -- One message each while there are fewer than 20 of its kind that day. At night new orders wait for the morning's group; a held order keeps its own message (it has buttons), sent at 8:00.
  for r in select o.*, coalesce((v_count->>o.kind)::integer, 0) + row_number() over (partition by o.kind, coalesce(q.reasons = '{day_cap}', false) order by o.store_code, o.order_number) as place, q.id as queue_id, coalesce(q.reasons = '{day_cap}', false) as for_cap
             from public.owner_channel_orders o left join public.order_quality_queue q on o.kind = 'held' and (q.store_code, q.order_ref) = (o.store_code, o.order_number)
            where o.outbox_id is null and o.noted_at = p_now and (o.kind <> 'new' or not v_quiet) loop
    continue when r.place >= 20 or r.for_cap;
    v_a := null;
    if r.kind = 'held' then v_a := public.owner_action_new(p_now, 'order_held', r.store_code, r.order_number, jsonb_build_object('queue', r.queue_id)); end if;
    v_id := public.owner_channel_put(p_now, 'order_' || r.kind, r.store_code, 'order:' || r.kind || ':' || r.store_code || ':' || r.order_number,
              coalesce(public.owner_channel_order_card(r.store_code, r.order_number), jsonb_build_object('store', r.store_code, 'order', r.order_number)), r.kind = 'failed', v_a);
    update public.owner_channel_orders o set outbox_id = v_id where (o.store_code, o.order_number, o.kind) = (r.store_code, r.order_number, r.kind);
  end loop;
  -- The rest is grouped once the clock hour is over. Failed orders are grouped at once, then at most once an hour.
  foreach k in array array['failed', 'held', 'new'] loop
    continue when k <> 'failed' and v_quiet;
    continue when not exists (select 1 from public.owner_channel_orders o where o.kind = k and o.outbox_id is null and (k = 'failed' or o.noted_at < v_hour));
    continue when k = 'failed' and exists (select 1 from public.owner_channel_outbox b where b.kind = 'orders_failed' and b.created_at > p_now - interval '1 hour');
    v_id := public.owner_channel_put(p_now, 'orders_' || k, null, 'orders:' || k || ':' || extract(epoch from p_now)::bigint, (select jsonb_build_object('stores', jsonb_agg(jsonb_build_object('store', x.store_code, 'orders', x.c, 'usd', x.usd) order by x.store_code), 'orders', sum(x.c))
      from (select o.store_code, count(*) as c, public.owner_channel_order_money(o.store_code, sum(o.total_minor)::bigint) as usd from public.owner_channel_orders o where o.kind = k and o.outbox_id is null and (k = 'failed' or o.noted_at < v_hour) group by o.store_code) x), k = 'failed');
    update public.owner_channel_orders o set outbox_id = v_id where o.kind = k and o.outbox_id is null and (k = 'failed' or o.noted_at < v_hour);
  end loop;
end $function$
;
CREATE OR REPLACE FUNCTION public.owner_launch()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists (select 1 from public.stores x where public.brain_is_member(x.code)) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_agg(public.launch_gate(s.code) || jsonb_build_object('open', s.checkout_enabled, 'window_ends', (select w.ends_at from public.launch_windows w where w.store_code = s.code and w.closed_at is null and w.ends_at > now()),
     'cap', (select c.per_day from public.store_day_caps c where c.store_code = s.code), 'today', public.store_day_orders(s.code)) order by array_position(array['sa', 'ae', 'om', 'eg', 'iq'], s.code)) from public.stores s where public.brain_is_member(s.code));
end $function$
;
CREATE OR REPLACE FUNCTION public.owner_order_boxes()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v jsonb;
begin
  if auth.uid() is null or not exists (select 1 from public.stores s where public.brain_is_member(s.code)) then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('store', x.store_code, 'order', x.order_number, 'event_id', x.event_id, 'box', x.box)), '[]') into v from (select k.store_code, k.order_number, k.box, o.event_id from public.order_copies k join public.store_orders o using (store_code, order_number)
    where public.brain_is_member(k.store_code) and o.status in ('received', 'failed') and k.created_at < now() - interval '5 minutes' order by k.created_at limit 100) x;
  if jsonb_array_length(v) > 0 then insert into public.owner_channel_log(who, via, what, subject) values (auth.uid(), 'admin', 'Orders not sent yet: name and phone shown', jsonb_array_length(v) || case jsonb_array_length(v) when 1 then ' order' else ' orders' end); end if;
  return v;
end $function$
;
CREATE OR REPLACE FUNCTION public.owner_order_move_note()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.owner_order_moves(queue_id, store_code, order_number, wanted) values (new.id, new.store_code, new.order_ref, case new.status when 'released' then 'processing' else 'cancelled' end) on conflict do nothing;
  if new.status = 'cancelled' then update public.order_copies k set stop_wanted = true, next_at = least(k.next_at, now()) where (k.store_code, k.order_number) = (new.store_code, new.order_ref); end if;
  -- A press in Telegram writes its own line.
  if coalesce(current_setting('ym.owner_via', true), '') <> 'telegram' then
    insert into public.owner_channel_log(who, via, store_code, what, subject) values (new.decided_by, 'admin', new.store_code, 'Held order: ' || case new.status when 'released' then 'Send to Taager' else 'Cancel' end, new.order_ref);
  end if;
  return null;
end $function$
;
CREATE OR REPLACE FUNCTION public.owner_orders_waiting()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null or not exists (select 1 from public.stores s where public.brain_is_member(s.code)) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('store', x.store_code, 'order', x.order_number, 'at', x.created_at, 'ends_at', x.delete_after, 'next_at', x.next_at, 'tries', x.send_tries, 'why', x.failure, 'usd', x.usd, 'items', x.items, 'stopping', x.stop_wanted) order by x.created_at), '[]')
    from (select k.*, o.send_tries, o.failure, public.owner_channel_order_money(o.store_code, o.total_minor) as usd, public.owner_channel_order_card(o.store_code, o.order_number)->'items' as items from public.order_copies k join public.store_orders o using (store_code, order_number)
           where public.brain_is_member(k.store_code) and o.status in ('received', 'failed') and k.created_at < now() - interval '5 minutes' order by k.created_at limit 100) x);
end $function$
;
CREATE OR REPLACE FUNCTION public.taager_offer_first_orders(p_store text, p_type text)
 RETURNS TABLE(order_number text, matched boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select c.order_number, c.matched from public.taager_order_charges c join public.taager_offer_trust t on (t.store_code, t.offer_type) = (c.store_code, p_type)
   where c.store_code = p_store and p_type = any(c.types) and c.placed_at >= t.since order by c.placed_at, c.order_number limit 5
$function$
;
CREATE OR REPLACE FUNCTION public.watch_errors(p_now timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r record; v_need integer; v_told jsonb := '{}'; k text; v_calls integer := 0; n integer := 0;
begin
  select w.need into v_need from public.watch_rules w where w.kind = 'errors' and w.enabled; if not found then return 0; end if;
  delete from public.error_counts e where e.slot < p_now - interval '8 days';
  -- Calls of the scheduler that failed or never came back.
  begin execute 'select count(*) from net._http_response where created > $1 - interval ''30 minutes'' and created <= $1 and (timed_out or status_code >= 500 or status_code is null)' into v_calls using p_now;
  exception when undefined_table or invalid_schema_name or insufficient_privilege or undefined_column then v_calls := 0; end;
  for r in
    -- Many in half an hour opens it; a full hour without one closes it; in between nothing changes.
    with seen as (select e.place, e.store_code, coalesce(sum(e.n) filter (where e.slot > p_now - interval '40 minutes'), 0) as recent, coalesce(sum(e.n) filter (where e.slot > p_now - interval '70 minutes'), 0) as hour from public.error_counts e where e.slot > p_now - interval '1 day' group by 1, 2)
    select case when s.place = 'page' then 'store_errors' else 'function_errors' end as kind, case when s.place = 'page' then 'store_errors:' || s.store_code else 'function_errors:' || s.place end as key, nullif(s.store_code, '') as store, s.place, s.recent, s.hour, case when s.place = 'page' then v_need * 5 else v_need end as need from seen s
    union all select 'function_errors', 'function_errors:scheduler', null, 'scheduler', v_calls, v_calls, v_need
  loop
    if r.recent >= r.need or r.hour = 0 then
      if public.owner_channel_problem(p_now, r.key, r.kind, r.store, r.recent >= r.need, jsonb_build_object('why', r.place, 'n', r.recent), 1) then v_told := jsonb_set(v_told, array[r.kind], coalesce(v_told->r.kind, '[]') || jsonb_build_object('store', r.store, 'why', r.place, 'n', r.recent)); end if;
    end if;
  end loop;
  -- Counted out of the day entirely: over.
  for r in select p.key, p.kind, p.store_code from public.owner_channel_problems p where p.kind in ('store_errors', 'function_errors') and p.opened_at is not null and p.closed_at is null and p.seen_at < p_now - interval '1 day' loop
    perform public.owner_channel_problem(p_now, r.key, r.kind, r.store_code, false, '{}'); end loop;
  -- Told by their own messages already (order_copies_tell; and Telegram cannot say that Telegram is down): they stand in the list, without a second message.
  for r in select s.code, exists (select 1 from public.store_orders o where o.store_code = s.code and o.status in ('received', 'failed') and o.created_at < p_now - interval '2 hours' and o.created_at > p_now - interval '30 days'
      and not exists (select 1 from public.order_quality_queue q where (q.store_code, q.order_ref) = (o.store_code, o.order_number) and q.status <> 'released')) as bad from public.stores s loop
    perform public.owner_channel_problem(p_now, 'orders_unsent:' || r.code, 'orders_unsent', r.code, r.bad, '{}'); end loop;
  perform public.owner_channel_problem(p_now, 'messages_stuck', 'messages_stuck', null, exists (select 1 from public.owner_channel_outbox o where o.sent_at is null and o.tries >= 3 and o.created_at < p_now - interval '30 minutes'
    and coalesce(o.last_error, '') not in ('telegram_not_connected', 'email_not_connected') and exists (select 1 from public.owner_channel c where c.tg_user is not null)), '{}');
  for k in select jsonb_object_keys(v_told) loop perform public.watch_tell(p_now, k, v_told->k, k = 'function_errors'); n := n + 1; end loop;
  return n;
end $function$
;
drop function public.owner_opening_set(text, text, boolean);
drop function public.order_waits_here(text, text, timestamptz);
drop function public.order_is_first(text, text);
drop function public.store_quiet(text);
drop table public.store_opening;
