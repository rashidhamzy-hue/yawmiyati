-- The rhythm of the Taager sync (session M3, 1 Jan 2027; docs/handoff/SYNC-RHYTHM.md): one setting per store, changeable at any time, and one answer to
-- "what is due now". Nothing here reads Taager: the owner's own bookmark asks this answer and does only that.
-- Undo: docs/handoff/undo/sync-rhythm-undo.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

-- ---- 1. the setting, and every limit it works with
create table public.sync_rhythm (
  store_code text primary key references public.stores(code),
  rhythm text not null default 'off' check (rhythm in ('off', 'needed', 'daily', 'four_hours', 'hourly', 'auto')),
  auto_rhythm text not null default 'needed' check (auto_rhythm in ('needed', 'daily', 'four_hours', 'hourly')),
  auto_why text not null default 'The store takes no orders.',
  calm_since timestamptz,
  opening_at timestamptz,
  changed_at timestamptz not null default now(), changed_by uuid, changed_via text not null default 'start' check (changed_via in ('start', 'admin', 'telegram'))
);
-- How busy a store must be for a quicker rhythm is chosen here by chance and stands only in the database; the owner or an approved proposal changes it.
create table public.sync_limits (
  store_code text primary key references public.stores(code),
  open_hours integer not null default 48 check (open_hours between 6 and 72),
  opening_hours integer not null default 12 check (opening_hours between 1 and 72),
  order_minutes integer not null default 240 + floor(random() * 120)::integer check (order_minutes between 15 and 2880),
  full_days integer not null default 21 check (full_days between 3 and 90),
  calm_hours integer not null default 24 check (calm_hours between 1 and 168),
  daily_orders numeric not null default 2 + floor(random() * 3) check (daily_orders > 0),
  four_orders numeric not null default 15 + floor(random() * 10) check (four_orders > 0),
  hourly_orders numeric not null default 60 + floor(random() * 40) check (hourly_orders > 0),
  daily_visits integer not null default 200 + floor(random() * 200)::integer check (daily_visits > 0),
  hot_size integer not null default 40 check (hot_size between 5 and 100),
  few_pieces integer not null default 20 check (few_pieces between 1 and 500),
  check (daily_orders <= four_orders and four_orders <= hourly_orders)
);
insert into public.sync_rhythm(store_code) select s.code from public.stores s order by s.code;
-- Taager gives no quantities for Iraq, so its stock is trusted for one day only.
insert into public.sync_limits(store_code, open_hours) select s.code, public.store_sync_late_hours(s.code) from public.stores s order by s.code;
-- What was already told, so that nothing is told twice.
create table public.sync_told (store_code text not null references public.stores(code), key text not null, at timestamptz not null default now(), primary key (store_code, key));
-- Visits a day, without anything about the visitor (the storefront counts a sample; 20270131110000).
create table public.store_visits (store_code text not null references public.stores(code), day date not null, visits integer not null default 0 check (visits >= 0), primary key (store_code, day));
-- Days on which people buy more. Ramadan and the Eids come from the one calendar.
create table public.sale_days (name text not null, starts date not null, ends date not null check (ends >= starts), stores text[] not null default '{sa,ae,om,eg,iq}', primary key (name, starts));
insert into public.sale_days(name, starts, ends, stores) values ('11.11', '2027-11-08', '2027-11-12', '{sa,ae,om,eg,iq}'), ('White Friday', '2027-11-22', '2027-11-30', '{sa,ae,om,eg,iq}'), ('12.12', '2027-12-10', '2027-12-13', '{sa,ae,om,eg,iq}'),
  ('Founding Day', '2027-02-20', '2027-02-23', '{sa}'), ('Saudi National Day', '2027-09-20', '2027-09-25', '{sa}'), ('UAE National Day', '2027-11-30', '2027-12-04', '{ae}');
alter table public.sync_rhythm enable row level security; alter table public.sync_limits enable row level security; alter table public.sync_told enable row level security; alter table public.store_visits enable row level security; alter table public.sale_days enable row level security;
revoke all on public.sync_rhythm, public.sync_limits, public.sync_told, public.store_visits, public.sale_days from public, anon, authenticated;

create function public.sync_rhythm_name(p text) returns text language sql immutable set search_path = '' as $$
  select case p when 'off' then 'Off' when 'needed' then 'Only when needed' when 'daily' then 'Once a day' when 'four_hours' then 'Every 4 hours' when 'hourly' then 'Every hour' when 'auto' then 'Automatic' end $$;
create function public.sync_rhythm_rank(p text) returns integer language sql immutable set search_path = '' as $$ select array_position('{off,needed,daily,four_hours,hourly}'::text[], p) $$;
create function public.sync_store_name(p text) returns text language sql immutable set search_path = '' as $$
  select case p when 'sa' then 'Saudi Arabia' when 'ae' then 'UAE' when 'om' then 'Oman' when 'eg' then 'Egypt' when 'iq' then 'Iraq' else upper(p) end $$;

-- ---- 2. what the automatic rhythm looks at
create function public.sync_signals(p_store text, p_now timestamptz default now()) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('open', s.checkout_enabled,
    'ads', (select count(*) from public.ad_campaigns c where c.store_code = s.code and c.have = 'running'),
    -- The last 24 hours, or the average of the week when that is more: one quiet morning does not change the picture.
    'orders', greatest((select count(*) from public.store_orders o where o.store_code = s.code and o.status <> 'refused' and o.created_at > p_now - interval '24 hours' and o.created_at <= p_now),
                       round((select count(*) from public.store_orders o where o.store_code = s.code and o.status <> 'refused' and o.created_at > p_now - interval '7 days' and o.created_at <= p_now) / 7.0, 1)),
    'visits', coalesce((select max(v.visits) from public.store_visits v where v.store_code = s.code and v.day > (p_now at time zone 'UTC')::date - 2), 0),
    'sale_day', (select min(x.name) from (select d.name from public.sale_days d where s.code = any(d.stores) and (p_now at time zone 'Asia/Riyadh')::date between d.starts and d.ends
                 union all select c.name from public.calendar_dates c where c.key in ('ramadan', 'eid_al_fitr', 'eid_al_adha') and (p_now at time zone 'Asia/Riyadh')::date between c.starts and c.ends) x),
    'fast', (select count(*) from public.stock_speed(s.code, p_now) f where f.rush))
  from public.stores s where s.code = p_store $$;

-- The rule itself. Every 4 hours and every hour only with running ads or many orders: without them nobody has to keep a laptop open.
create function public.sync_auto_want(p_store text, p_now timestamptz default now(), out want text, out why text) language plpgsql stable security definer set search_path = '' as $$
declare j jsonb := public.sync_signals(p_store, p_now); l public.sync_limits; v_ads integer := (j->>'ads')::integer; v_orders numeric := (j->>'orders')::numeric; v_fast boolean := (j->>'fast')::integer > 0; a text; o text;
begin
  select * into l from public.sync_limits x where x.store_code = p_store;
  a := case v_ads when 1 then '1 ad is running' else v_ads || ' ads are running' end; o := 'about ' || round(v_orders) || ' orders a day';
  if not (j->>'open')::boolean then want := 'needed'; why := 'The store takes no orders.';
  elsif v_orders >= l.hourly_orders then want := 'hourly'; why := 'Many orders: ' || o || '.';
  elsif v_ads > 0 and v_fast then want := 'hourly'; why := upper(left(a, 1)) || substr(a, 2) || ' and a product is selling fast.';
  elsif v_ads > 0 then want := 'four_hours'; why := upper(left(a, 1)) || substr(a, 2) || '.';
  elsif v_orders >= l.four_orders then want := 'four_hours'; why := upper(left(o, 1)) || substr(o, 2) || '.';
  elsif v_orders >= l.daily_orders then want := 'daily'; why := upper(left(o, 1)) || substr(o, 2) || '.';
  elsif v_fast then want := 'daily'; why := 'A product is selling fast.';
  elsif j->>'sale_day' is not null then want := 'daily'; why := 'Sale days: ' || (j->>'sale_day') || '.';
  elsif (j->>'visits')::integer >= l.daily_visits then want := 'daily'; why := 'Many visits: about ' || (j->>'visits') || ' a day.';
  else want := 'needed'; why := 'It is calm: no ads and few orders.'; end if;
end $$;

-- Quicker at once; slower only after it stayed calm for the time in the limits.
create function public.sync_auto_step(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
declare r record; w record; l public.sync_limits; n integer := 0;
begin
  for r in select * from public.sync_rhythm x order by x.store_code for update loop
    select * into w from public.sync_auto_want(r.store_code, p_now); select * into l from public.sync_limits x where x.store_code = r.store_code;
    if w.want = r.auto_rhythm then
      update public.sync_rhythm x set auto_why = w.why, calm_since = null where x.store_code = r.store_code and (x.auto_why, x.calm_since is null) is distinct from (w.why, true);
    elsif public.sync_rhythm_rank(w.want) > public.sync_rhythm_rank(r.auto_rhythm) or r.rhythm <> 'auto' or r.calm_since <= p_now - make_interval(hours => l.calm_hours) or not (select s.checkout_enabled from public.stores s where s.code = r.store_code) then
      update public.sync_rhythm x set auto_rhythm = w.want, auto_why = w.why, calm_since = null where x.store_code = r.store_code; n := n + 1;
    elsif r.calm_since is null then
      update public.sync_rhythm x set calm_since = p_now, auto_why = 'It became calmer; the rhythm goes down when it stays so.' where x.store_code = r.store_code;
    end if;
  end loop;
  return n;
end $$;

-- ---- 3. the hot list: the products whose exact number matters now, the most urgent first
create function public.sync_hot_list(p_store text, p_now timestamptz default now(), p_most integer default null) returns table(sku text, product_id bigint, why text)
language sql stable security definer set search_path = '' as $$
  with l as (select coalesce(p_most, x.hot_size) as most, x.few_pieces from public.sync_limits x where x.store_code = p_store),
  want as (
    select n.part as sku, 1 as rank, 0::numeric as sort, 'waiting order' as why
      from public.order_quality_queue q join public.store_orders o on (o.store_code, o.order_number) = (q.store_code, q.order_ref) cross join lateral public.stock_need(p_store, o.items) n where q.store_code = p_store and q.status = 'waiting'
    union all select i.part, 2, 0, 'ad' from public.stock_inside(p_store, (select array_agg(b.sku) from public.ad_campaigns c join public.brain_listings b on (b.store_code, b.listing_id) = (c.store_code, c.listing_id) where c.store_code = p_store and c.have = 'running')) i
    union all select x.sku, 3, -x.n, 'much ordered' from (select n.part as sku, sum(n.quantity * n.n) as n from public.store_orders o cross join lateral public.stock_need(p_store, o.items) n
        where o.store_code = p_store and o.status <> 'refused' and o.created_at > p_now - interval '14 days' group by 1 order by 2 desc limit 15) x
    union all select t.sku, 4, extract(epoch from coalesce(t.detail_synced_at, '2026-01-01'::timestamptz)), 'few pieces' from public.brain_listings b join public.country_listings c on (c.store_code, c.id) = (b.store_code, b.listing_id) and c.status = 'published'
        join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) cross join l where b.store_code = p_store and b.paused is null and t.orderable and (public.taager_nearly_out(t) or t.stock_pieces <= l.few_pieces)),
  one as (select distinct on (w.sku) w.* from want w order by w.sku, w.rank, w.sort)
  select o.sku, t.product_id, o.why from one o join public.taager_catalog t on (t.market, t.sku) = (p_store, o.sku) where t.product_id is not null order by o.rank, o.sort, o.sku limit (select l.most from l) $$;

-- How long the last runs of this kind took, in minutes; before the first one, what the trials took.
create function public.sync_minutes(p_store text, p_what text, p_hot integer default 0) returns integer language sql stable security definer set search_path = '' as $$
  select case p_what when 'none' then 0 when 'hot' then greatest(1, ceil(p_hot * 2.2 / 60.0))::integer
    when 'stock' then greatest(1, ceil(coalesce((select percentile_cont(0.5) within group (order by extract(epoch from b.finished_at - b.started_at)) from (select * from public.taager_sync_batches x where x.market = p_store and x.source = 'taager-stock' and x.completed_at is not null and x.listing_count > 200
        order by x.completed_at desc limit 5) b), 70) / 60.0) + ceil(p_hot * 2.2 / 60.0))::integer
    when 'full' then greatest(10, ceil(2.2 * coalesce(nullif((select count(distinct t.product_id) from public.taager_catalog t where t.market = p_store and t.synced_at > now() - interval '60 days'), 0), 1000) / 60.0))::integer
    else greatest(2, ceil(coalesce((select percentile_cont(0.5) within group (order by extract(epoch from b.finished_at - b.started_at)) from (select * from public.taager_sync_batches x where x.market = p_store and x.source = 'taager-merchant-sync' and x.completed_at is not null and x.is_full
        and x.detail_count * 2 < x.listing_count order by x.completed_at desc limit 5) b), 900) / 60.0))::integer end $$;

-- ---- 4. what is due now: one answer for the bookmark, the owner's page and Telegram
create function public.sync_due(p_store text, p_now timestamptz default now()) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r public.sync_rhythm; l public.sync_limits; v_open boolean; v_eff text; v_last timestamptz := public.store_last_sync(p_store); v_quick timestamptz; v_detail timestamptz; v_wait timestamptz; v_orders integer;
  v_what text := 'none'; v_code text := ''; v_why text; v_key text; v_next timestamptz; v_hot integer := 0; v_every integer; v_hours integer := floor(extract(epoch from p_now - v_last) / 3600);
begin
  select * into r from public.sync_rhythm x where x.store_code = p_store; select * into l from public.sync_limits x where x.store_code = p_store; select s.checkout_enabled into v_open from public.stores s where s.code = p_store;
  if r.store_code is null then return null; end if;
  v_eff := case when r.rhythm = 'auto' then r.auto_rhythm else r.rhythm end; v_every := case v_eff when 'hourly' then 1 when 'four_hours' then 4 end;
  select max(coalesce(b.finished_at, b.completed_at)) into v_quick from public.taager_sync_batches b where b.market = p_store and b.source <> 'taager-stock' and b.completed_at is not null and b.is_full;
  v_quick := greatest(v_quick, case when v_quick is null then v_last end);
  select percentile_disc(0.5) within group (order by t.detail_synced_at nulls first) into v_detail from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) where b.store_code = p_store and b.paused is null;
  -- The oldest reading of a product that a waiting order holds.
  select min(t.synced_at), count(distinct q.id) into v_wait, v_orders from public.order_quality_queue q join public.store_orders o on (o.store_code, o.order_number) = (q.store_code, q.order_ref)
    cross join lateral public.stock_need(p_store, o.items) n join public.taager_catalog t on (t.market, t.sku) = (p_store, n.part) where q.store_code = p_store and q.status = 'waiting';
  if v_eff = 'off' then v_why := 'The rhythm is off: nothing is asked of you.';
  elsif v_last is null then v_what := 'full'; v_code := 'reading'; v_key := 'reading:never'; v_why := 'It was never read.';
  elsif r.opening_at is not null and p_now >= r.opening_at - make_interval(hours => l.opening_hours) and p_now < r.opening_at + interval '12 hours' and v_quick < r.opening_at - make_interval(hours => l.opening_hours) then
    v_what := 'quick'; v_code := 'opening'; v_key := 'opening:' || extract(epoch from r.opening_at)::bigint; v_why := 'You planned to open it on ' || to_char(r.opening_at at time zone 'Asia/Beirut', 'FMDD Mon, HH24:MI') || '.';
  elsif v_open and v_last <= p_now - make_interval(hours => l.open_hours) then
    v_what := 'quick'; v_code := 'reading'; v_why := 'It takes orders and the last sync is ' || v_hours || ' hours old.';
  elsif v_eff in ('daily', 'four_hours', 'hourly') and v_quick <= p_now - interval '23 hours' then
    v_what := 'quick'; v_code := 'reading'; v_why := 'Once a day: the last whole sync is ' || floor(extract(epoch from p_now - v_quick) / 3600) || ' hours old.';
  elsif v_every is not null and v_last <= p_now - make_interval(mins => v_every * 60 - 5) then
    v_what := 'stock'; v_code := 'interval'; v_why := public.sync_rhythm_name(v_eff) || ': prices and stock.' || case when r.rhythm = 'auto' then ' ' || r.auto_why else '' end;
  elsif v_wait <= p_now - make_interval(mins => l.order_minutes) then
    v_what := 'hot'; v_code := 'order'; v_why := case v_orders when 1 then 'An order waits' else v_orders || ' orders wait' end || ' and the reading of ' || case v_orders when 1 then 'its' else 'their' end || ' products is ' || floor(extract(epoch from p_now - v_wait) / 3600) || ' hours old.';
  end if;
  if v_what = 'quick' and (v_detail is null or v_detail < p_now - make_interval(days => l.full_days)) then v_what := 'full'; v_why := v_why || ' Most product pages were last read long ago, so every page is read.'; end if;
  if v_what <> 'none' and v_key is null then v_key := v_code || ':' || coalesce(extract(epoch from greatest(v_last, case when v_code = 'order' then (select max(b.completed_at) from public.taager_sync_batches b where b.market = p_store) end))::bigint::text, 'never'); end if;
  if v_what = 'none' and v_eff <> 'off' then
    v_next := least(case when v_open then v_last + make_interval(hours => l.open_hours) end, case when v_eff <> 'needed' then v_quick + interval '23 hours' end, case when v_every is not null then v_last + make_interval(mins => v_every * 60 - 5) end,
                    v_wait + make_interval(mins => l.order_minutes), case when r.opening_at > p_now and v_quick < r.opening_at - make_interval(hours => l.opening_hours) then r.opening_at - make_interval(hours => l.opening_hours) end);
    v_why := case when v_next is null then 'Nothing is due while the store takes no orders and no opening is planned.' else 'Nothing is due before ' || to_char(v_next at time zone 'Asia/Beirut', 'FMDD Mon, HH24:MI') || '.' end;
  end if;
  if v_what in ('hot', 'stock') then select count(*) into v_hot from public.sync_hot_list(p_store, p_now); end if;
  return jsonb_build_object('store', p_store, 'name', public.sync_store_name(p_store), 'rhythm', r.rhythm, 'now', v_eff, 'auto_why', r.auto_why, 'open', v_open, 'what', v_what, 'code', v_code, 'why', v_why, 'key', v_key, 'last_at', v_last, 'whole_at', v_quick, 'next_at', v_next,
    'opening_at', r.opening_at, 'hot', v_hot, 'minutes', public.sync_minutes(p_store, v_what, v_hot), 'full_minutes', public.sync_minutes(p_store, 'full'), 'repeat_minutes', v_every * 60);
end $$;

-- ---- 5. the owner's side
create function public.owner_sync_plan(p_lists boolean default false) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.stores s where public.brain_is_member(s.code)) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object('at', now(), 'paused', public.catalogue_paused(), 'stores', (select jsonb_agg(d.j || case when p_lists and d.j->>'what' in ('hot', 'stock')
      then jsonb_build_object('list', (select coalesce(jsonb_agg(jsonb_build_object('sku', h.sku, 'product_id', h.product_id) order by h.n), '[]') from (select x.*, row_number() over () as n from public.sync_hot_list(d.code) x) h)) else '{}' end
      order by array_position('{sa,ae,om,eg,iq}'::text[], d.code)) from (select s.code, public.sync_due(s.code) as j from public.stores s where public.brain_is_member(s.code)) d where d.j is not null));
end $$;

-- Every change goes through here: the owner's page, and a proposal the owner tapped.
create function public.sync_change(p_store text, p_change jsonb, p_via text, p_who uuid, p_now timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare k text; v text; v_at timestamptz;
begin
  if jsonb_typeof(p_change) is distinct from 'object' or p_change = '{}' or exists (select 1 from jsonb_object_keys(p_change) x where x not in ('rhythm', 'opening_at', 'limits')) then raise exception 'invalid_change' using errcode = '22023'; end if;
  if not exists (select 1 from public.sync_rhythm x where x.store_code = p_store) then raise exception 'unknown_store' using errcode = '22023'; end if;
  if p_change ? 'rhythm' then
    if coalesce(p_change->>'rhythm', '') not in ('off', 'needed', 'daily', 'four_hours', 'hourly', 'auto') then raise exception 'invalid_rhythm' using errcode = '22023'; end if;
    update public.sync_rhythm x set rhythm = p_change->>'rhythm', calm_since = null, changed_at = p_now, changed_by = p_who, changed_via = p_via where x.store_code = p_store;
  end if;
  if p_change ? 'opening_at' then
    v_at := (p_change->>'opening_at')::timestamptz;
    if v_at is not null and v_at not between p_now and p_now + interval '60 days' then raise exception 'invalid_opening' using errcode = '22023'; end if;
    update public.sync_rhythm x set opening_at = v_at, changed_at = p_now, changed_by = p_who, changed_via = p_via where x.store_code = p_store;
  end if;
  for k, v in select * from jsonb_each_text(coalesce(p_change->'limits', '{}')) loop
    if k not in ('open_hours', 'opening_hours', 'order_minutes', 'full_days', 'calm_hours', 'daily_orders', 'four_orders', 'hourly_orders', 'daily_visits', 'hot_size', 'few_pieces') or coalesce(v, '') !~ '^[0-9]{1,5}$' then raise exception 'invalid_limit: %', k using errcode = '22023'; end if;
  end loop;
  if p_change ? 'limits' then
    -- All at once: the three order figures are checked against each other.
    update public.sync_limits x set open_hours = n.open_hours, opening_hours = n.opening_hours, order_minutes = n.order_minutes, full_days = n.full_days, calm_hours = n.calm_hours, daily_orders = n.daily_orders, four_orders = n.four_orders, hourly_orders = n.hourly_orders,
      daily_visits = n.daily_visits, hot_size = n.hot_size, few_pieces = n.few_pieces from (select (jsonb_populate_record(y, p_change->'limits')).* from public.sync_limits y where y.store_code = p_store) n where x.store_code = p_store;
  end if;
  perform public.sync_auto_step(p_now);
end $$;
create function public.owner_sync_set(p_store text, p_change jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  perform public.sync_change(p_store, p_change, 'admin', auth.uid());
  return public.owner_sync_plan();
end $$;
create function public.owner_sync_limits(p_store text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select to_jsonb(l) - 'store_code' from public.sync_limits l where l.store_code = p_store);
end $$;
-- A proposal (also by the Master Agent, through the service key): nothing changes before the owner taps.
alter table public.owner_action_types drop constraint owner_action_types_handler_check, add constraint owner_action_types_handler_check check (handler in ('record', 'order_queue', 'customer_message', 'hide_product', 'ads', 'case', 'stop', 'mail', 'sync'));
insert into public.owner_action_types(type, title, choices, valid, handler) values ('sync_change', 'Change the Taager sync', '[{"key": "yes", "label": "Change it"}, {"key": "no", "label": "Leave it"}]', '3 days', 'sync');
create function public.sync_propose(p_store text, p_change jsonb, p_why text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_lines text[] := '{}'; k text; v text; v_old jsonb := (select to_jsonb(l) from public.sync_limits l where l.store_code = p_store);
begin
  if length(btrim(coalesce(p_why, ''))) not between 5 and 300 then raise exception 'say_why' using errcode = '22023'; end if;
  -- Tried and taken back at once: a change that cannot be made is never shown to the owner.
  begin perform public.sync_change(p_store, p_change, 'telegram', null); raise exception 'tried' using errcode = 'P0777'; exception when sqlstate 'P0777' then null; end;
  if p_change ? 'rhythm' then v_lines := v_lines || ('Rhythm: ' || public.sync_rhythm_name((select x.rhythm from public.sync_rhythm x where x.store_code = p_store)) || ' → ' || public.sync_rhythm_name(p_change->>'rhythm')); end if;
  if p_change ? 'opening_at' then v_lines := v_lines || ('Planned opening: ' || coalesce(to_char((p_change->>'opening_at')::timestamptz at time zone 'Asia/Beirut', 'FMDD Mon, HH24:MI'), 'none')); end if;
  for k, v in select * from jsonb_each_text(coalesce(p_change->'limits', '{}')) loop v_lines := v_lines || (replace(k, '_', ' ') || ': ' || (v_old->>k) || ' → ' || v); end loop;
  if cardinality(v_lines) > 9 then raise exception 'too_many_changes' using errcode = '22023'; end if;
  return public.owner_channel_ask('sync_change', p_store, 'Change the Taager sync?', v_lines || array['', 'Why: ' || btrim(p_why)], jsonb_build_object('change', p_change), 'sync:' || p_store || ':' || md5(p_change::text) || ':' || current_date);
end $$;
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$  elsif t.handler = 'ads' then$o$, $n$  elsif t.handler = 'sync' then
    if p_choice = 'yes' then perform public.sync_change(a.store_code, a.payload->'change', 'telegram', v_owner, p_now); end if;
  elsif t.handler = 'ads' then$n$);

-- ---- 6. one message for a sync that is due, in the day, never twice for the same reading
-- Nothing is said while no store takes orders and the store's rhythm is off.
create function public.sync_silent(p_store text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select r.rhythm = 'off' from public.sync_rhythm r where r.store_code = p_store), true) and not exists (select 1 from public.stores s where s.checkout_enabled) $$;
create function public.sync_remind(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
declare s record; d jsonb; v_lines text[] := '{}'; v_keys jsonb := '{}'; v_minutes integer := 0; n integer := 0; v_hour integer := extract(hour from p_now at time zone 'Asia/Beirut');
begin
  if v_hour < 8 or v_hour >= 23 then return 0; end if;
  for s in select r.store_code as code from public.sync_rhythm r join public.stores st on st.code = r.store_code and st.catalog_release_enabled where r.rhythm <> 'off' order by array_position('{sa,ae,om,eg,iq}'::text[], r.store_code) loop
    d := public.sync_due(s.code, p_now);
    continue when d->>'what' = 'none' or (public.catalogue_paused() and d->>'code' <> 'opening');
    -- A quick rhythm the owner chose by hand, without ads and with few orders, asks at most once a day.
    continue when d->>'code' = 'interval' and (d->>'last_at')::timestamptz > p_now - interval '23 hours' and public.sync_rhythm_rank((select w.want from public.sync_auto_want(s.code, p_now) w)) < public.sync_rhythm_rank('four_hours');
    continue when exists (select 1 from public.sync_told t where t.store_code = s.code and t.key = d->>'key');
    v_lines := v_lines || ((d->>'name') || ': ' || (d->>'why')); v_keys := v_keys || jsonb_build_object(s.code, d->>'key'); v_minutes := v_minutes + (d->>'minutes')::integer; n := n + 1;
  end loop;
  if n = 0 then return 0; end if;
  insert into public.sync_told(store_code, key, at) select k, v, p_now from jsonb_each_text(v_keys) as x(k, v) on conflict do nothing;
  perform public.owner_channel_put(p_now, 'ads_note', null, 'sync:due:' || md5(v_keys::text), jsonb_build_object('title', 'A Taager sync is due', 'lines', to_jsonb(v_lines
    || array['', 'Open Taager and press the sync bookmark. It reads only this, about ' || v_minutes || case v_minutes when 1 then ' minute' else ' minutes' end || ', and stops.'])));
  delete from public.sync_told t where t.at < p_now - interval '60 days';
  return n;
end $$;
-- The older message "sync is late": silent when everything is off and closed, and not a second message when the same reading was already told as due.
select pg_temp.swap('public.owner_sync_steps(timestamptz)', $o$v_step := case when s.catalog_release_enabled and exists$o$, $n$v_step := case when not public.sync_silent(s.code) and s.catalog_release_enabled and exists$n$);
select pg_temp.swap('public.owner_sync_steps(timestamptz)', $o$jsonb_build_object('hours', v_hours)) and v_step = 'late' then$o$, $n$jsonb_build_object('hours', v_hours)) and v_step = 'late' then
      -- Of its own, not in the condition above: there the database could skip the step that closes the problem again.
      if exists (select 1 from public.sync_told t where t.store_code = s.code and t.key = 'reading:' || extract(epoch from v_last)::bigint) then continue; end if;
      insert into public.sync_told(store_code, key, at) values (s.code, 'reading:' || extract(epoch from v_last)::bigint, p_now) on conflict do nothing;$n$);
-- The morning message asks for a sync only where one is due, or where the older steps say late.
select pg_temp.swap('public.owner_channel_read(bigint,text,jsonb,timestamptz)', $o$where not public.catalogue_paused()), 'catalogue_paused'$o$, $n$where not public.catalogue_paused() and not public.sync_silent(st.code) and (public.store_sync_step(st.code, p_now) <> 'fresh' or public.sync_due(st.code, p_now)->>'what' in ('quick', 'full'))), 'catalogue_paused'$n$);

create function public.sync_tick(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
begin
  -- A planned day that is over is forgotten.
  update public.sync_rhythm r set opening_at = null where r.opening_at < p_now - interval '24 hours';
  perform public.sync_auto_step(p_now);
  return public.sync_remind(p_now);
end $$;
revoke all on function public.sync_rhythm_name(text), public.sync_rhythm_rank(text), public.sync_store_name(text), public.sync_signals(text, timestamptz), public.sync_auto_want(text, timestamptz), public.sync_auto_step(timestamptz), public.sync_hot_list(text, timestamptz, integer),
  public.sync_minutes(text, text, integer), public.sync_due(text, timestamptz), public.owner_sync_plan(boolean), public.sync_change(text, jsonb, text, uuid, timestamptz), public.owner_sync_set(text, jsonb), public.owner_sync_limits(text), public.sync_propose(text, jsonb, text),
  public.sync_silent(text), public.sync_remind(timestamptz), public.sync_tick(timestamptz) from public, anon, authenticated;
grant execute on function public.owner_sync_plan(boolean), public.owner_sync_set(text, jsonb), public.owner_sync_limits(text) to authenticated;
grant execute on function public.sync_propose(text, jsonb, text), public.sync_due(text, timestamptz), public.sync_signals(text, timestamptz) to service_role;
select cron.schedule('yawmiyati-sync', '8-59/10 * * * *', 'select public.sync_tick()');
drop function pg_temp.swap(text, text, text);
