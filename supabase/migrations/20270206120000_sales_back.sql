-- Sales sent back to the ad that brought them: confirmed by phone, delivered, refused (session M11, docs/handoff/ADS-READINESS.md, section 7).
-- Off as installed (switch "sales_back"). One order and one state is one event with one fixed number, sent once, only to the platform whose ad
-- brought the order, only when the shopper agreed. It carries that ad's click number, the order number, the amount and the currency: no name, no
-- phone, no address. The click number is wiped as soon as the event is through, and never kept longer than a week.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if; execute replace(v, p_old, p_new); end $$;

alter table public.tracking_switches drop constraint tracking_switches_key_check;
alter table public.tracking_switches add constraint tracking_switches_key_check check (key in ('tiktok', 'feed_snapchat', 'feed_tiktok', 'feed_google', 'order_source', 'reconcile', 'source_report', 'sales_back'));
insert into public.tracking_switches(key) values ('sales_back');

create table public.sales_back (
  event_id text primary key check (event_id ~ '^(confirmed|delivered|refused)\.[A-Z]{2}-[0-9A-Za-z-]{4,40}$'),
  store_code text not null references public.stores(code), order_number text not null, state text not null check (state in ('confirmed', 'delivered', 'refused')),
  channel text not null check (channel in ('snapchat', 'meta', 'tiktok')), campaign text, click_id text, clicked_at timestamptz,
  value_minor bigint not null, happened_at timestamptz not null, tries integer not null default 0, next_at timestamptz not null, sent_at timestamptz, gave_up_at timestamptz, answer text check (length(answer) <= 200),
  unique (store_code, order_number, state)
);
create index sales_back_due on public.sales_back(next_at) where sent_at is null and gave_up_at is null;
alter table public.sales_back enable row level security;
revoke all on public.sales_back from public, anon, authenticated, service_role;

/** Collects what happened since the last look. Meta takes events up to seven days old; six leave a day for a second try. */
create function public.sales_back_collect(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.sales_back b set click_id = null, gave_up_at = coalesce(b.gave_up_at, case when b.sent_at is null then p_now end) where b.click_id is not null and b.happened_at < p_now - interval '7 days';
  if not public.tracking_on('sales_back') or not public.tracking_on('order_source') then return 0; end if;
  insert into public.sales_back(event_id, store_code, order_number, state, channel, campaign, click_id, clicked_at, value_minor, happened_at, next_at)
  select e.state || '.' || o.order_number, o.store_code, o.order_number, e.state, c.channel, o.source->>'campaign', o.source->'click_ids'->>(o.source->>'paid_click'), o.created_at, o.total_minor, e.at, p_now
    from public.store_orders o join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id)
    cross join lateral (values ('confirmed', t.confirmed_at), ('delivered', case when t.status = 'delivered' then t.delivered_at end), ('refused', case when t.status = 'refused' then t.closed_at end)) e(state, at)
    join (values ('sccid', 'snapchat'), ('fbclid', 'meta'), ('ttclid', 'tiktok')) c(click, channel) on c.click = o.source->>'paid_click'
    join public.ad_platforms p on p.channel = c.channel and p.mode <> 'off'
   where o.source->>'consent' = 'granted' and o.order_number ~ '^[A-Z]{2}-[0-9A-Za-z-]{4,40}$' and o.source->'click_ids'->>(o.source->>'paid_click') is not null and e.at > p_now - interval '6 days' and e.at <= p_now
  on conflict do nothing;
  get diagnostics n = row_count; return n;
end $$;

/** What waits to be sent. Taken rows rest for ten minutes, so two clocks never send the same event. */
create function public.sales_back_take(p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  perform public.sales_back_collect(p_now); if not public.tracking_on('sales_back') then return '[]'; end if;
  with due as (select b.event_id from public.sales_back b where b.sent_at is null and b.gave_up_at is null and b.click_id is not null and b.next_at <= p_now order by b.happened_at, b.event_id limit 200 for update skip locked),
  took as (update public.sales_back b set tries = b.tries + 1, next_at = p_now + interval '10 minutes' from due where due.event_id = b.event_id returning b.*)
  select coalesce(jsonb_agg(jsonb_build_object('event_id', x.event_id, 'store', x.store_code, 'order', x.order_number, 'state', x.state, 'channel', x.channel, 'click', x.click_id, 'clicked_at', x.clicked_at, 'at', x.happened_at,
           'value', round(x.value_minor / power(10::numeric, s.minor_digits), s.minor_digits), 'currency', case x.store_code when 'sa' then 'SAR' when 'ae' then 'AED' when 'om' then 'OMR' when 'eg' then 'EGP' when 'iq' then 'IQD' end) order by x.happened_at, x.event_id), '[]') into v
    from took x join public.stores s on s.code = x.store_code;
  return v;
end $$;
create function public.sales_back_done(p_event text, p_ok boolean, p_answer text default null, p_now timestamptz default now()) returns void language sql security definer set search_path = '' as $$
  update public.sales_back b set sent_at = case when p_ok then p_now end, click_id = case when p_ok or b.tries >= 5 then null else b.click_id end, gave_up_at = case when not p_ok and b.tries >= 5 then p_now end,
         next_at = p_now + make_interval(hours => least(24, (2 ^ b.tries)::integer)), answer = left(p_answer, 200) where b.event_id = p_event and b.sent_at is null $$;

select pg_temp.swap('public.tracking_tick()', $a$if public.tracking_reconcile_days(now()) = '[]'::jsonb then return 0; end if;$a$,
  $b$if public.sales_back_collect(now()) = 0 and not exists (select 1 from public.sales_back b where b.sent_at is null and b.gave_up_at is null) and public.tracking_reconcile_days(now()) = '[]'::jsonb then return 0; end if;$b$);

do $$ declare f text; begin foreach f in array array['sales_back_collect(timestamptz)', 'sales_back_take(timestamptz)', 'sales_back_done(text, boolean, text, timestamptz)'] loop
  execute format('revoke all on function public.%s from public, anon, authenticated, service_role', f); execute format('grant execute on function public.%s to service_role', f); end loop; end $$;
drop function pg_temp.swap(text, text, text);
