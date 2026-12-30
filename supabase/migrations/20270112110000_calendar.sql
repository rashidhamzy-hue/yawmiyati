-- One list of dates (owner, 30 Dec 2026; docs/handoff/CALENDAR.md). It changes three things and nothing else: the delivery sentence on these days, when an order
-- counts as late, and which season products lead. The code starts from the same list (supabase/functions/_shared/calendar.ts; src/test/calendar.test.ts compares them).
create function pg_temp.swap(p_fn text, p_now text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_now, ''))) / length(p_now);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_now, 90); end if;
  execute replace(d, p_now, p_new);
end $$;

create table public.calendar_dates (
  key text primary key check (key in ('chinese_new_year', 'ramadan', 'eid_al_fitr', 'eid_al_adha')),
  name text not null, starts date not null, ends date not null,
  expected boolean not null,             -- depends on the moon: corrected when the day is announced
  closed boolean not null,               -- couriers rest: these days do not count when an order is judged late
  says boolean not null,                 -- the delivery facts say that it may take longer, on these days only
  set_by uuid, set_at timestamptz not null default now(),
  check (ends >= starts and ends - starts <= 40)
);
create table public.calendar_weekends (store_code text primary key references public.stores(code) on delete cascade, days smallint[] not null check (days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[] and cardinality(days) <= 2)); -- 0 = Sunday
alter table public.calendar_dates enable row level security; alter table public.calendar_weekends enable row level security;
revoke all on public.calendar_dates, public.calendar_weekends from public, anon, authenticated;
grant select, insert, update, delete on public.calendar_dates, public.calendar_weekends to service_role;
insert into public.calendar_dates(key, name, starts, ends, expected, closed, says) values
  ('chinese_new_year', 'Chinese New Year', '2027-02-06', '2027-02-12', false, false, false),
  ('ramadan', 'Ramadan', '2027-02-08', '2027-03-08', true, false, true),
  ('eid_al_fitr', 'Eid al-Fitr', '2027-03-09', '2027-03-11', true, true, true),
  ('eid_al_adha', 'Eid al-Adha', '2027-05-16', '2027-05-19', true, true, true);
insert into public.calendar_weekends(store_code, days) select v.store, v.days::smallint[] from (values ('sa', '{5,6}'), ('ae', '{6,0}'), ('om', '{5,6}'), ('eg', '{5,6}'), ('iq', '{5,6}')) v(store, days) join public.stores s on s.code = v.store;

create function public.calendar_list() returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('key', c.key, 'starts', c.starts, 'ends', c.ends, 'expected', c.expected, 'closed', c.closed, 'says', c.says) order by c.starts, c.key), '[]'::jsonb) from public.calendar_dates c
$$;
-- The day after which an order counts as late: the store's own number of days, plus the days on which couriers rest, and never a day of the weekend or a holiday.
create function public.order_late_at(p_store text, p_from timestamptz, p_days integer) returns timestamptz language plpgsql stable security definer set search_path to '' as $$
declare v_first date := public.store_day(p_store, p_from); v_day date := v_first; v_left integer := p_days; v_weekend smallint[] := coalesce((select w.days from public.calendar_weekends w where w.store_code = p_store), '{}');
begin
  while v_left > 0 loop
    v_day := v_day + 1;
    if not exists (select 1 from public.calendar_dates c where c.closed and v_day between c.starts and c.ends) then v_left := v_left - 1; end if;
  end loop;
  while v_day < v_first + 120 and (extract(dow from v_day)::smallint = any(v_weekend) or exists (select 1 from public.calendar_dates c where c.closed and v_day between c.starts and c.ends)) loop v_day := v_day + 1; end loop;
  return p_from + make_interval(days => v_day - v_first);
end $$;
select pg_temp.swap('public.support_watch(timestamptz)', $o$coalesce(t.confirmed_at, t.shipped_at, t.placed_at) < p_now - make_interval(days => s.late_days) then 'late'$o$,
  $n$public.order_late_at(o.store_code, coalesce(t.confirmed_at, t.shipped_at, t.placed_at), s.late_days) < p_now then 'late'$n$);

create function public.owner_calendar() returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_agg(jsonb_build_object('key', c.key, 'name', c.name, 'starts', c.starts, 'ends', c.ends, 'expected', c.expected) order by c.starts, c.key) from public.calendar_dates c);
end $$;
create function public.owner_calendar_set(p_key text, p_starts date, p_ends date, p_expected boolean) returns boolean language plpgsql security definer set search_path to '' as $$
declare v_was date;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  select c.starts into v_was from public.calendar_dates c where c.key = p_key for update;
  -- A correction, or next year's day: not a typing mistake of weeks.
  if v_was is null or p_starts is null or p_ends is null or p_ends < p_starts or p_ends - p_starts > 40
    or not (abs(p_starts - v_was) <= 14 or p_starts - v_was between 330 and 400) then raise exception 'invalid_date' using errcode = '22023'; end if;
  update public.calendar_dates c set starts = p_starts, ends = p_ends, expected = coalesce(p_expected, false), set_by = auth.uid(), set_at = now() where c.key = p_key;
  insert into public.public_snapshot_changes(soft, store_code) select true, s.code from public.stores s;
  insert into public.owner_channel_log(who, via, what, subject) values (auth.uid(), 'admin', 'Date', p_key || ': ' || p_starts || ' to ' || p_ends || case when p_expected then ' (expected)' else '' end);
  return true;
end $$;
revoke all on function public.calendar_list(), public.order_late_at(text, timestamptz, integer), public.owner_calendar(), public.owner_calendar_set(text, date, date, boolean) from public, anon, authenticated;
grant execute on function public.calendar_list(), public.order_late_at(text, timestamptz, integer) to service_role;
grant execute on function public.owner_calendar(), public.owner_calendar_set(text, date, date, boolean) to authenticated;

-- The pages read the list with the store's offers, which every page already reads.
select pg_temp.swap('public.public_store_offers_live(text)', $o$|| coalesce(public.stock_low_public(p_store), '{}'::jsonb)$o$, $n$|| coalesce(public.stock_low_public(p_store), '{}'::jsonb) || jsonb_build_object('calendar', public.calendar_list())$n$);
insert into public.public_snapshot_changes(soft, store_code) select true, s.code from public.stores s;
