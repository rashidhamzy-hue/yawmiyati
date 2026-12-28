-- The daily comparison: the purchases each platform says it received, against our own orders, per platform and day
-- (docs/handoff/TRACKING.md). Our orders are the truth. Only an order whose customer accepted the consent prompt is ever sent
-- to a platform, so only those are expected there. Off as installed: the clock does nothing until the switch is on.
create table public.tracking_reconcile (
  platform text not null check (platform in ('snapchat', 'meta', 'tiktok', 'ga4')),
  day date not null,
  orders integer not null check (orders >= 0),
  expected integer not null check (expected >= 0 and expected <= orders),
  received integer check (received >= 0),
  -- read = the platform's own answer; typed = the owner read it on the platform's page.
  via text not null default 'read' check (via in ('read', 'typed')),
  why_empty text check (length(why_empty) <= 200),
  checked_at timestamptz not null default now(),
  told_at timestamptz,
  primary key (platform, day),
  check ((received is null) = (why_empty is not null))
);
alter table public.tracking_reconcile enable row level security;
revoke all on public.tracking_reconcile from public, anon, authenticated, service_role;

/* More than 10% apart, in either direction. Orders nobody expected there count as a gap too. */
create function public.tracking_gap(p_expected integer, p_received integer) returns boolean language sql immutable set search_path = '' as $$
  select p_received is not null and abs(p_received - p_expected) > 0.1 * p_expected $$;

create function public.tracking_orders(p_day date) returns table(orders integer, expected integer, numbers text[]) language sql stable security definer set search_path = '' as $$
  select count(*)::integer, count(*) filter (where o.source->>'consent' = 'granted')::integer, coalesce(array_agg(o.order_number order by o.order_number) filter (where o.source->>'consent' = 'granted'), '{}')
    from public.store_orders o where o.status <> 'refused' and o.created_at >= p_day::timestamp at time zone 'Asia/Riyadh' and o.created_at < (p_day + 1)::timestamp at time zone 'Asia/Riyadh' $$;

/* The days to ask about: the last three full days since the comparison (and the platform's own switch) was switched on. Google needs a day longer. */
create function public.tracking_reconcile_days(p_now timestamptz default now()) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when not public.tracking_on('reconcile') or not public.tracking_on('order_source') then '[]'::jsonb else coalesce((
    select jsonb_agg(jsonb_build_object('platform', p.platform, 'day', d.day, 'from', d.day::timestamp at time zone 'Asia/Riyadh', 'to', (d.day + 1)::timestamp at time zone 'Asia/Riyadh',
             'orders', o.orders, 'expected', o.expected, 'numbers', to_jsonb(o.numbers)) order by d.day, p.platform)
      from (values ('snapchat', null, 1), ('meta', null, 1), ('tiktok', 'tiktok', 1), ('ga4', 'ga4', 2)) p(platform, switch, wait)
      cross join lateral (select public.ads_day(p_now) - n as day from generate_series(p.wait, p.wait + 2) n) d
      cross join lateral public.tracking_orders(d.day) o
     where (p.switch is null or public.tracking_on(p.switch))
       and d.day > (select max(public.ads_day(s.changed_at)) from public.tracking_switches s where s.key in ('reconcile', 'order_source') or s.key = p.switch)), '[]'::jsonb) end $$;

create function public.tracking_reconcile_tell(p_platform text, p_day date, p_now timestamptz) returns boolean language plpgsql security definer set search_path = '' as $$
declare r public.tracking_reconcile;
begin
  select * into r from public.tracking_reconcile t where t.platform = p_platform and t.day = p_day for update;
  if r.told_at is not null or not public.tracking_gap(r.expected, r.received) then return false; end if;
  -- Without a linked Telegram there is nobody to tell; it is told once there is, while the day is still compared.
  if not coalesce((select o.tg_user is not null from public.owner_channel o), false) then return false; end if;
  -- One line, once for a platform and day.
  perform public.ads_note(p_now, null, 'reconcile:' || p_platform || ':' || p_day,
    format('%s counted %s purchases on %s, we sent it %s', case p_platform when 'ga4' then 'Google Analytics' when 'meta' then 'Meta' when 'tiktok' then 'TikTok' else 'Snapchat' end, r.received, to_char(p_day, 'FMDD FMMonth'), r.expected), '{}'::text[], false);
  update public.tracking_reconcile t set told_at = p_now where t.platform = p_platform and t.day = p_day;
  return true;
end $$;

/* The answers of one run. A platform that did not answer keeps the figure it gave before; the reason stands where there is none. */
create function public.tracking_reconcile_save(p_rows jsonb, p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
declare x record; n integer := 0;
begin
  if not public.tracking_on('reconcile') then return 0; end if;
  for x in select r.platform, r.day, r.received, left(r.why, 200) as why, o.orders, o.expected
             from jsonb_to_recordset(p_rows) r(platform text, day date, received integer, why text) cross join lateral public.tracking_orders(r.day) o loop
    insert into public.tracking_reconcile as t(platform, day, orders, expected, received, why_empty, checked_at)
      values (x.platform, x.day, x.orders, x.expected, x.received, case when x.received is null then coalesce(x.why, 'It did not answer.') end, p_now)
      on conflict (platform, day) do update set orders = excluded.orders, expected = excluded.expected, checked_at = excluded.checked_at,
        received = coalesce(excluded.received, t.received), via = case when excluded.received is null then t.via else 'read' end,
        why_empty = case when coalesce(excluded.received, t.received) is null then excluded.why_empty end;
    if public.tracking_reconcile_tell(x.platform, x.day, p_now) then n := n + 1; end if;
  end loop;
  return n;
end $$;

create function public.owner_reconcile(p_days integer default 14) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object('on', public.tracking_on('reconcile'), 'sources_on', public.tracking_on('order_source'), 'rows', coalesce((select jsonb_agg(jsonb_build_object('platform', t.platform, 'day', t.day, 'orders', t.orders, 'expected', t.expected,
      'received', t.received, 'via', t.via, 'why_empty', t.why_empty, 'gap', public.tracking_gap(t.expected, t.received)) order by t.day desc, t.platform)
    from public.tracking_reconcile t where t.day > public.ads_day(now()) - least(greatest(coalesce(p_days, 14), 1), 92)), '[]'::jsonb));
end $$;
/* For a platform that gives a program no count: the owner types the figure its own page shows. */
create function public.owner_reconcile_type(p_platform text, p_day date, p_received integer) returns boolean language plpgsql security definer set search_path = '' as $$
declare o record;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not public.tracking_on('reconcile') then raise exception 'switched_off' using errcode = '22023'; end if;
  if p_received is null or p_received not between 0 and 100000 or p_day is null or p_day >= public.ads_day(now()) or p_day < public.ads_day(now()) - 92 then raise exception 'invalid' using errcode = '22023'; end if;
  select * into o from public.tracking_orders(p_day);
  insert into public.tracking_reconcile as t(platform, day, orders, expected, received, via) values (p_platform, p_day, o.orders, o.expected, p_received, 'typed')
    on conflict (platform, day) do update set orders = excluded.orders, expected = excluded.expected, received = excluded.received, via = 'typed', why_empty = null, checked_at = now();
  perform public.tracking_reconcile_tell(p_platform, p_day, now());
  return true;
end $$;

/* Once a day, after the night's work. Asks the ads function, which holds the platforms' keys. */
create function public.tracking_tick() returns integer language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  if public.tracking_reconcile_days(now()) = '[]'::jsonb then return 0; end if;
  begin
    select regexp_replace(decrypted_secret, '/[^/]+/?$', '/yawmiyati-ads') into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  begin
    perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret), body := '{"action":"reconcile"}'::jsonb, timeout_milliseconds := 60000);
  exception when undefined_function or invalid_schema_name then return 0; end;
  return 1;
end $$;
select cron.schedule('yawmiyati-reconcile', '38 6 * * *', 'select public.tracking_tick()');

do $$ declare f text; begin
  foreach f in array array['tracking_gap(integer, integer)', 'tracking_orders(date)', 'tracking_reconcile_days(timestamptz)', 'tracking_reconcile_tell(text, date, timestamptz)', 'tracking_reconcile_save(jsonb, timestamptz)',
    'owner_reconcile(integer)', 'owner_reconcile_type(text, date, integer)', 'tracking_tick()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', f);
  end loop;
end $$;
grant execute on function public.tracking_reconcile_days(timestamptz), public.tracking_reconcile_save(jsonb, timestamptz) to service_role;
grant execute on function public.owner_reconcile(integer), public.owner_reconcile_type(text, date, integer) to authenticated;
