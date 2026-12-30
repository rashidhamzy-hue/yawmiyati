-- The watcher (session 33, docs/handoff/WATCH.md): a dry order through every real step, the five order sites, the free limits and every error, all ending
-- in the one list of problems (owner_channel_problems) that Telegram and /admin read. Nothing here makes an order, keeps a piece or changes a price.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times', p_fn, n; end if; execute replace(v, p_old, p_new); end $$;

-- ---- how often, and after how many failures in a row the owner hears of it ----
create table public.watch_rules (
  kind text primary key check (kind in ('dry_order', 'order_site', 'site_daily', 'errors', 'usage')), enabled boolean not null default true,
  every_open integer not null check (every_open >= 5), every_closed integer not null check (every_closed >= 5), need integer not null default 1 check (need between 1 and 10));
insert into public.watch_rules values ('dry_order', true, 15, 360, 2), ('order_site', true, 30, 30, 2), ('site_daily', true, 1440, 1440, 1), ('errors', true, 10, 10, 3), ('usage', true, 360, 360, 1);
-- The last look at each thing.
create table public.watch_state (
  kind text not null references public.watch_rules, store_code text not null references public.stores(code), taken_at timestamptz, at timestamptz, ok boolean, why text, detail jsonb not null default '{}', fails integer not null default 0, ok_at timestamptz,
  primary key (kind, store_code));
-- Errors are counted, never kept: ten minutes, where, how many. No text of an error, nothing of a person.
create table public.error_counts (slot timestamptz not null, place text not null, store_code text not null default '', n integer not null default 1, primary key (slot, place, store_code));
-- What the free plans give and what is used. how: read = the service said it; estimate = worked out here; none = the service gives no figure.
create table public.watch_usage (
  item text primary key check (item ~ '^[a-z_]{3,40}$'), used numeric, free_limit numeric check (free_limit > 0), unit text not null, period text not null check (period in ('now', 'day', 'month')),
  how text not null check (how in ('read', 'estimate', 'none')), at timestamptz, note text);
insert into public.watch_usage(item, free_limit, unit, period, how) values
  ('database', 500, 'MB', 'now', 'read'), ('pictures', 1024, 'MB', 'now', 'read'), ('traffic', 5120, 'MB', 'month', 'estimate'), ('function_calls', 500000, 'calls', 'month', 'estimate'),
  ('site_requests', 100000, 'requests', 'day', 'none'), ('backup_space', 10240, 'MB', 'now', 'read'), ('emails', 3000, 'e-mails', 'month', 'read'), ('visitor_events', 1000000, 'events', 'month', 'none'),
  ('error_reports', 5000, 'errors', 'month', 'estimate'), ('robot_minutes', 2000, 'minutes', 'month', 'none');
update public.watch_usage set note = 'No limit while the repository is public. A private one gets this many minutes.' where item = 'robot_minutes';
-- What only a day's log can say is added up here, day by day, from the day the month of the plan begins (Supabase counts from the 29th).
create table public.watch_usage_days (item text not null references public.watch_usage, day date not null, used numeric not null, primary key (item, day));
alter table public.watch_rules enable row level security; alter table public.watch_state enable row level security; alter table public.error_counts enable row level security; alter table public.watch_usage enable row level security; alter table public.watch_usage_days enable row level security;
revoke all on public.watch_rules, public.watch_state, public.error_counts, public.watch_usage, public.watch_usage_days from public, anon, authenticated;
grant select on public.watch_rules, public.watch_state, public.error_counts, public.watch_usage, public.watch_usage_days to service_role;

-- ---- the dry order ----
-- It runs the real order_begin_safe, with the real locks, checks and stock, inside a step that always ends in an error: the database itself undoes all of it.
-- The sign "dry order" lives only inside that step. A closed store is tried as if it were open; a store closed for a late sync is not.
select pg_temp.swap('public.order_begin(text, uuid, text, text, text, text, jsonb, jsonb, jsonb)', $o$where s.code = p_store and s.checkout_enabled and s.catalog_release_enabled)$o$,
  $n$where s.code = p_store and s.catalog_release_enabled and (s.checkout_enabled or current_setting('yawmiyati.dry_order', true) = 'on'))$n$);
create function public.order_dry(p_copy text, p_store text, p_event_id uuid, p_phone_hash text, p_browser_hash text, p_basket_hash text, p_name_problem text, p_quote jsonb, p_source jsonb default '{}', p_facts jsonb default '{}')
returns jsonb language plpgsql security definer set search_path to '' as $$
declare r jsonb; v text;
begin
  begin
    perform set_config('yawmiyati.dry_order', 'on', true);
    r := public.order_begin_safe(p_copy, p_store, p_event_id, p_phone_hash, p_browser_hash, p_basket_hash, p_name_problem, p_quote, p_source, p_facts);
    raise exception 'dry_order' using errcode = 'YD001', detail = r::text;
  exception when sqlstate 'YD001' then get stacked diagnostics v = pg_exception_detail;
  end;
  if exists (select 1 from public.store_orders o where o.store_code = p_store and o.event_id = p_event_id) then raise exception 'dry_order_left_a_trace'; end if;
  return v::jsonb || '{"dry": true}';
end $$;

-- What is due now, taken so that nobody else runs it. A first failure is looked at again after 15 minutes, not after 6 hours.
create function public.watch_due(p_now timestamptz) returns table(kind text, store_code text) language sql stable security definer set search_path to '' as $$
  select r.kind, s.code from public.watch_rules r cross join public.stores s left join public.watch_state w on (w.kind, w.store_code) = (r.kind, s.code)
   where r.enabled and r.kind in ('dry_order', 'order_site', 'site_daily') and (r.kind <> 'dry_order' or s.catalog_release_enabled)
     -- The nightly work has the database for itself; an open store is still tried.
     and (s.checkout_enabled or (p_now at time zone 'UTC')::time not between time '03:10' and time '04:20')
     and coalesce(w.taken_at, '-infinity') < p_now - make_interval(mins => case when r.kind <> 'site_daily' and w.ok is false and w.fails < r.need then 15 when s.checkout_enabled then r.every_open else r.every_closed end) + interval '30 seconds'
$$;
create function public.watch_take(p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('watch_take', 0));
  with d as materialized (select * from public.watch_due(p_now)),
  t as (insert into public.watch_state as w (kind, store_code, taken_at) select d.kind, d.store_code, p_now from d on conflict on constraint watch_state_pkey do update set taken_at = excluded.taken_at returning w.kind, w.store_code)
  select coalesce(jsonb_agg(jsonb_build_object('kind', t.kind, 'store', t.store_code) || case when t.kind = 'dry_order' then jsonb_build_object(
      -- Three products as visitors see them now, so that one that has just sold out is not called a fault.
      'free_from', (select s.store_offers->'free_delivery'->'threshold_minor' from public.public_snapshot s where s.store_code = t.store_code),
      'products', (select jsonb_agg(x) from (select e->>'listing_id' as listing_id, e->>'slug' as slug, (e->>'price_minor')::bigint as price_minor,
           case when (e->>'sale_ends_at') is null or (e->>'sale_ends_at')::timestamptz > p_now + interval '5 minutes' then (e->>'sale_price_minor')::bigint end as sale_price_minor
         from public.public_snapshot s, jsonb_array_elements(s.catalog) e where s.store_code = t.store_code order by random() limit 3) x)) else '{}' end), '[]') into v from t;
  if exists (select 1 from public.watch_rules r where r.kind = 'usage' and r.enabled) and coalesce((select u.at from public.watch_usage u where u.item = 'site_requests'), '-infinity') < p_now - interval '55 minutes' then v := v || '[{"kind": "usage"}]'; end if;
  return v;
end $$;

-- ---- one list of problems ----
-- A thing that takes orders and breaks again after two hours is told again; the rest after twelve, as before.
select pg_temp.swap('public.owner_channel_problem(timestamptz, text, text, text, boolean, jsonb, integer)', $o$v.closed_at < p_now - interval '12 hours'$o$,
  $n$v.closed_at < p_now - case when p_kind in ('dry_order', 'order_site', 'function_errors') then interval '2 hours' else interval '12 hours' end$n$);
/** Several stores with the same new problem are one message. */
create function public.watch_tell(p_now timestamptz, p_what text, p_rows jsonb, p_urgent boolean default false) returns void language sql security definer set search_path to '' as $$
  select public.owner_channel_put(p_now, 'problem', case when jsonb_array_length(p_rows) = 1 then p_rows->0->>'store' end, 'problem:' || p_what || ':' || extract(epoch from p_now)::bigint, jsonb_build_object('what', p_what, 'rows', p_rows, 'open', (select coalesce(jsonb_agg(s.code), '[]') from public.stores s where s.checkout_enabled)), p_urgent)
   where jsonb_array_length(p_rows) > 0
$$;
create function public.watch_put(p_results jsonb, p_now timestamptz default now()) returns integer language plpgsql security definer set search_path to '' as $$
declare r record; v_told jsonb := '{}'; k text; v_open boolean; v_need integer; v_new boolean; n integer := 0; v jsonb;
begin
  if jsonb_typeof(p_results) <> 'array' or jsonb_array_length(p_results) > 40 then raise exception 'invalid_results' using errcode = '22023'; end if;
  for r in select x->>'kind' as kind, x->>'store' as store, (x->>'ok')::boolean as ok, left(x->>'why', 60) as why, coalesce(x->'detail', '{}') as detail from jsonb_array_elements(p_results) x loop
    select w.need into v_need from public.watch_rules w where w.kind = r.kind; if not found or r.ok is null then raise exception 'invalid_results' using errcode = '22023'; end if;
    insert into public.watch_state as w (kind, store_code, taken_at, at, ok, why, detail, fails, ok_at) values (r.kind, r.store, p_now, p_now, r.ok, case when not r.ok then r.why end, r.detail, (not r.ok)::integer, case when r.ok then p_now end)
      on conflict on constraint watch_state_pkey do update set at = p_now, ok = excluded.ok, why = excluded.why, detail = excluded.detail, fails = case when r.ok then 0 else w.fails + 1 end, ok_at = coalesce(excluded.ok_at, w.ok_at);
    if r.kind = 'site_daily' then
      -- A site that did not answer is the other look's business; what was known of it stays.
      continue when not r.ok;
      foreach k in array array['site_updates', 'site_certificate'] loop
        v := case when k = 'site_updates' then nullif(r.detail->'updates', '[]') else nullif(r.detail->'certificates', '[]') end;
        if public.owner_channel_problem(p_now, k || ':' || r.store, k, r.store, v is not null, jsonb_build_object('why', v), 1) then v_told := jsonb_set(v_told, array[k], coalesce(v_told->k, '[]') || jsonb_build_object('store', r.store, 'why', v)); end if;
      end loop;
    elsif public.owner_channel_problem(p_now, r.kind || ':' || r.store, r.kind, r.store, not r.ok and r.why is distinct from 'sync_closed', jsonb_build_object('why', r.why), v_need) then -- a late sync has its own message
      v_told := jsonb_set(v_told, array[r.kind], coalesce(v_told->r.kind, '[]') || jsonb_build_object('store', r.store, 'why', r.why));
    end if;
    n := n + 1;
  end loop;
  for k in select jsonb_object_keys(v_told) loop
    v_open := exists (select 1 from public.stores s, jsonb_array_elements(v_told->k) x where s.code = x->>'store' and s.checkout_enabled);
    perform public.watch_tell(p_now, k, v_told->k, v_open and k in ('dry_order', 'order_site'));
  end loop;
  return n;
end $$;

-- ---- errors ----
create function public.error_note(p_place text, p_store text default '') returns void language sql security definer set search_path to '' as $$
  insert into public.error_counts as e (slot, place, store_code) select date_bin('10 minutes', now(), timestamptz '2027-01-01'), p_place, coalesce(p_store, '') where p_place ~ '^[a-z_:-]{2,40}$' and (coalesce(p_store, '') = '' or exists (select 1 from public.stores s where s.code = p_store))
  on conflict (slot, place, store_code) do update set n = e.n + 1 where e.n < 500
$$;
-- A visitor's browser says only: in this store, a page broke. Five stores and one place, so a program cannot fill the table; at most 500 are counted in ten minutes.
create function public.public_error_note(p_store text) returns void language sql security definer set search_path to '' as $$ select public.error_note('page', p_store) where p_store in (select s.code from public.stores s where s.catalog_release_enabled) $$;
create function public.watch_errors(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path to '' as $$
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
end $$;

-- ---- the free limits ----
create function public.watch_usage_put(p_rows jsonb, p_now timestamptz default now()) returns integer language plpgsql security definer set search_path to '' as $$
declare r record; v_told jsonb := '[]'; v_share numeric; v_level integer; l integer; v_from date;
begin
  insert into public.watch_usage_days as d (item, day, used) select x.item, x.day, x.used from jsonb_to_recordset(p_rows) as x(item text, day date, used numeric) where x.day is not null and x.used >= 0 and exists (select 1 from public.watch_usage u where u.item = x.item)
    on conflict (item, day) do update set used = greatest(d.used, excluded.used);
  delete from public.watch_usage_days d where d.day < (p_now - interval '70 days')::date;
  v_from := date_trunc('month', (p_now at time zone 'UTC') - interval '28 days')::date + 28; -- the last 29th; in a short February the 1st of March
  update public.watch_usage u set used = case when x.day is null then x.used else (select sum(d.used) from public.watch_usage_days d where d.item = x.item and d.day >= v_from) end, how = coalesce(x.how, u.how), note = left(x.note, 200), at = p_now from jsonb_to_recordset(p_rows) as x(item text, used numeric, how text, note text, day date) where u.item = x.item and (x.used is null or x.used >= 0);
  for r in select u.* from public.watch_usage u where u.item in (select x->>'item' from jsonb_array_elements(p_rows) x) loop
    v_share := case when r.how <> 'none' then r.used * 100 / r.free_limit end; v_level := null;
    foreach l in array array[60, 80] loop
      if public.owner_channel_problem(p_now, 'limit_' || l || ':' || r.item, 'limit', null, coalesce(v_share >= l, false), jsonb_build_object('why', r.item, 'percent', round(v_share), 'level', l), 1) then v_level := l; end if;
    end loop;
    -- From nothing to over 80 in one step is one message, not two.
    if v_level is not null then v_told := v_told || jsonb_build_object('why', r.item, 'percent', round(v_share), 'level', v_level, 'how', r.how); end if;
  end loop;
  perform public.watch_tell(p_now, 'limit', v_told, exists (select 1 from jsonb_array_elements(v_told) x where (x->>'level')::integer = 80));
  return jsonb_array_length(v_told);
end $$;
-- What the database can count by itself.
create function public.watch_usage_own(p_now timestamptz default now()) returns void language plpgsql security definer set search_path to '' as $$
declare v_pictures numeric := 0;
begin
  begin execute 'select coalesce(sum((metadata->>''size'')::bigint), 0) / 1048576.0 from storage.objects' into v_pictures; exception when undefined_table or undefined_column or invalid_schema_name or insufficient_privilege then v_pictures := null; end;
  perform public.watch_usage_put(jsonb_build_array(
    jsonb_build_object('item', 'database', 'used', round(pg_database_size(current_database()) / 1048576.0)), jsonb_build_object('item', 'pictures', 'used', round(v_pictures)),
    jsonb_build_object('item', 'emails', 'used', (select count(*) from public.owner_channel_outbox o where o.via = 'email' and o.sent_at >= date_trunc('month', p_now))),
    jsonb_build_object('item', 'error_reports', 'used', (select coalesce(sum(e.n), 0) * 4 from public.error_counts e where e.slot > p_now - interval '7 days'), 'note', 'Four times the errors of the last 7 days.')), p_now);
end $$;

-- ---- the clock: every five minutes; the function is called only when something is due ----
create function public.watch_tick(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path to '' as $$
declare v_url text; v_secret text; n integer;
begin
  if extract(minute from p_now)::integer % 10 = 0 then perform public.watch_errors(p_now); end if;
  if exists (select 1 from public.watch_rules r where r.kind = 'usage' and r.enabled and coalesce((select u.at from public.watch_usage u where u.item = 'database'), '-infinity') < p_now - make_interval(mins => r.every_open)) then perform public.watch_usage_own(p_now); end if;
  select count(*) into n from public.watch_due(p_now); if n = 0 then return 0; end if;
  begin
    select regexp_replace(decrypted_secret, '/[^/]+/?$', '/yawmiyati-watch') into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  begin perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret), body := '{"action":"tick"}'::jsonb, timeout_milliseconds := 90000);
  exception when undefined_function or invalid_schema_name then return 0; end;
  return n;
end $$;

-- ---- the owner's page ----
create function public.owner_problems() returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not exists (select 1 from public.stores x where public.brain_is_member(x.code)) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object('open', (select coalesce(jsonb_agg(s.code), '[]') from public.stores s where s.checkout_enabled),
    'problems', (select coalesce(jsonb_agg(jsonb_build_object('kind', p.kind, 'store', p.store_code, 'detail', p.detail, 'since', p.opened_at) order by p.opened_at), '[]') from public.owner_channel_problems p
       where p.opened_at is not null and p.closed_at is null and (p.store_code is null or public.brain_is_member(p.store_code)) and not (p.key like 'limit_60:%' and exists (select 1 from public.owner_channel_problems q where q.key = replace(p.key, 'limit_60:', 'limit_80:') and q.opened_at is not null and q.closed_at is null))),
    'usage', (select jsonb_agg(to_jsonb(u) order by case when u.how <> 'none' then u.used / u.free_limit end desc nulls last, u.item) from public.watch_usage u),
    'looks', (select coalesce(jsonb_agg(jsonb_build_object('kind', w.kind, 'store', w.store_code, 'at', w.at, 'ok', w.ok, 'why', w.why) order by w.kind, w.store_code), '[]') from public.watch_state w where w.at is not null and public.brain_is_member(w.store_code)));
end $$;

do $$ declare f text; begin
  foreach f in array array['order_dry(text, text, uuid, text, text, text, text, jsonb, jsonb, jsonb)', 'watch_due(timestamptz)', 'watch_take(timestamptz)', 'watch_put(jsonb, timestamptz)', 'watch_tell(timestamptz, text, jsonb, boolean)', 'error_note(text, text)', 'watch_errors(timestamptz)',
      'watch_usage_put(jsonb, timestamptz)', 'watch_usage_own(timestamptz)', 'watch_tick(timestamptz)', 'owner_problems()', 'public_error_note(text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; end loop;
  foreach f in array array['order_dry(text, text, uuid, text, text, text, text, jsonb, jsonb, jsonb)', 'watch_take(timestamptz)', 'watch_put(jsonb, timestamptz)', 'error_note(text, text)', 'watch_usage_put(jsonb, timestamptz)'] loop
    execute 'grant execute on function public.' || f || ' to service_role'; end loop;
end $$;
grant execute on function public.owner_problems() to authenticated;
grant execute on function public.public_error_note(text) to anon, authenticated;
-- The clock's job is made by 20270113101000, after the function is deployed.
