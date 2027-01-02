-- Session M11, part B (docs/handoff/SESSION-M11.md): the coupon sentence and its plan, ads that stop after a fixed sum, the owner's steps, four cards for /admin.
-- No amount of money stands here: first budgets, stop sums and limits are written privately into ad_plan_rules, ad_rules and ad_limits. Empty = no plan, no ad.
create function pg_temp.swap(p_fn regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn); begin if position(p_old in d) = 0 then raise exception '% has no: %', p_fn, left(p_old, 80); end if; execute replace(d, p_old, p_new); end $$;

create table public.ad_plan_rules (
  one boolean primary key default true check (one),
  first_usd numeric(10,2) check (first_usd > 0),
  products_at_once integer not null default 3 check (products_at_once between 1 and 10),
  test_share_bps integer not null default 4000 check (test_share_bps between 500 and 10000),
  raise_bps integer not null default 3000 check (raise_bps between 0 and 3000),
  tiktok_ok boolean not null default false, tiktok_read date not null default '2027-01-02');
insert into public.ad_plan_rules default values;
create table public.ad_coupons (
  id uuid primary key default gen_random_uuid(),
  channel text check (channel in ('snapchat', 'meta', 'tiktok')), usd numeric(10,2) check (usd > 0), days integer check (days between 1 and 366), starts date, ends date,
  state text not null default 'draft' check (state in ('draft', 'asked', 'accepted', 'declined', 'dropped')),
  plan jsonb, created_at timestamptz not null default now(), answered_at timestamptz, check (ends > starts));
create unique index ad_coupons_one_draft on public.ad_coupons ((state)) where state = 'draft';
create table public.ad_forms (campaign_id uuid not null references public.ad_campaigns(id), day date not null, forms integer not null check (forms >= 0), read_at timestamptz not null, primary key (campaign_id, day));
-- The practice months, as the last run left them: made-up people, made-up orders. Filled privately.
create table public.ad_practice (key text primary key check (key ~ '^[a-z0-9-]{3,40}$'), title text not null check (length(title) between 3 and 120), says text not null check (length(says) between 3 and 600), at timestamptz not null default now());
-- What only the owner can do, step by step, from "the money is announced" to the first ad.
create table public.ad_steps (
  channel text not null check (channel in ('snapchat', 'meta')), n integer not null, before_days integer not null check (before_days between 0 and 30), at_time time not null, minutes integer not null check (minutes between 1 and 240),
  goal text not null check (length(goal) between 3 and 200), steps text[] not null check (cardinality(steps) between 1 and 6), primary key (channel, n));
do $$ declare t text; begin foreach t in array array['ad_plan_rules', 'ad_coupons', 'ad_forms', 'ad_practice', 'ad_steps'] loop execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from public, anon, authenticated', t); execute format('grant select, insert, update, delete on public.%I to service_role', t); end loop; end $$;

insert into public.ad_steps(channel, n, before_days, at_time, minutes, goal, steps) values
 ('snapchat', 1, 12, '10:00', 20, 'Open the Snapchat ad account, in US dollars', array['ads.snapchat.com: sign up with the store''s e-mail', 'Currency US dollars, time zone Riyadh: check both twice, they cannot be changed later', 'If it asks for a card: stop there and tell Claude. No card on Snapchat']),
 ('snapchat', 2, 11, '10:00', 10, 'Put the free credit into the Snapchat account', array['Ads Manager → Billing: enter the coupon', 'Compare the amount and the last day with the plan', 'If one differs: type the coupon sentence again with the right figures']),
 ('snapchat', 3, 10, '10:00', 15, 'Make the Snap Pixel', array['Ads Manager → Events Manager → new Pixel', 'Give its ID to Claude', 'Make the Conversions API token and put it only into the secret field Claude names, never into a chat']),
 ('snapchat', 4, 9, '10:00', 15, 'Connect Snapchat with the store', array['Tell Claude: connect Snapchat', 'Sign in on Snapchat''s own page and allow it', '/admin → Marketing → Ads: Snapchat shows that it is connected']),
 ('snapchat', 5, 8, '11:00', 30, 'Let the videos of the plan be made', array['Tell Claude: make the videos of the plan', 'Watch each one on your phone with sound', 'Say which ones may run']),
 ('snapchat', 6, 4, '10:00', 10, 'Look at the limits', array['/admin → Marketing → Ads: the limit for one day and for the month as in the plan', '/admin → Orders → Opening a store → the store: how many orders a day', 'Snapchat → Ad account: a spending cap of the same amount as the credit']),
 ('snapchat', 7, 3, '11:00', 20, 'One real test visit', array['Open the test link from Claude inside Snapchat and accept the cookies', 'Open the product and the order form, then leave. Send no order', 'Snapchat → Events Manager: each step stands there once', '/admin → Insights: your visit stands under Snapchat']),
 ('snapchat', 8, 2, '10:00', 5, 'End the quiet opening', array['Only when your first orders were right in Taager', '/admin → Orders → Opening a store → the store → Quiet opening off']),
 ('snapchat', 9, 0, '09:00', 10, 'Switch ads on and answer the first question', array['/admin → Marketing → Ads → Ads on, Snapchat on', 'Telegram: read the first test, then tap Start', 'Nothing runs before that tap']),
 ('meta', 1, 12, '10:00', 25, 'Open the Meta ad account, in US dollars', array['business.facebook.com: a business for the store, with its Facebook page and Instagram account', 'New ad account: currency US dollars, time zone Riyadh. Neither can be changed later', 'Switch on sign-in with a second step']),
 ('meta', 2, 11, '10:00', 15, 'Put the free credit into the Meta account and close the door behind it', array['Ads Manager → Billing: enter the credit', 'In the same place: an account spending limit of exactly the credit', 'If Meta wants a card before it takes the credit: set the spending limit first, and tell Claude']),
 ('meta', 3, 10, '10:00', 15, 'Make the Meta Pixel', array['Events Manager → new data source → Web', 'Give its ID to Claude', 'Make the Conversions API token and put it only into the secret field Claude names, never into a chat']),
 ('meta', 4, 9, '10:00', 15, 'Connect Meta with the store', array['Tell Claude: connect Meta', 'Sign in on Meta''s own page and allow it', '/admin → Marketing → Ads: Meta shows that it is connected']),
 ('meta', 5, 8, '11:00', 30, 'Let the videos of the plan be made', array['Tell Claude: make the videos of the plan', 'Watch each one on your phone with sound', 'Say which ones may run']),
 ('meta', 6, 4, '10:00', 10, 'Look at the limits', array['/admin → Marketing → Ads: the limit for one day and for the month as in the plan', '/admin → Orders → Opening a store → the store: how many orders a day', 'Meta → Billing: the account spending limit still stands']),
 ('meta', 7, 3, '11:00', 20, 'One real test visit', array['Open the test link from Claude inside Instagram and accept the cookies', 'Open the product and the order form, then leave. Send no order', 'Events Manager → Test events: each step stands there once', '/admin → Insights: your visit stands under Meta']),
 ('meta', 8, 2, '10:00', 5, 'End the quiet opening', array['Only when your first orders were right in Taager', '/admin → Orders → Opening a store → the store → Quiet opening off']),
 ('meta', 9, 0, '09:00', 10, 'Switch ads on and answer the first question', array['/admin → Marketing → Ads → Ads on, Meta on', 'Telegram: read the first test, then tap Start', 'Nothing runs before that tap']);

-- ================================================================ the plan, worked out from figures; it changes nothing
create function public.ad_plan_make(p_channel text, p_usd numeric, p_starts date, p_ends date, p_now timestamptz default now()) returns jsonb language plpgsql stable security definer set search_path to '' set jit to 'off' as $$
declare r public.ad_plan_rules; g public.ad_rules; k record; v_store text; v_days integer := p_ends - p_starts; v_at_once integer; v_products jsonb; v_n integer; v_weeks jsonb := '[]'; v_left numeric := p_usd; v_from date := p_starts; v_to date; v_week numeric; v_prev numeric := 0; w integer := 0; v_top numeric := 0; v_most integer; v_missing text[] := '{}'; v_worst numeric; v_day numeric; v_others text; v_name text;
begin
  select * into r from public.ad_plan_rules;
  select c.*, public.sync_store_name(s.code) as store_name into k from public.ad_countries() c join public.stores s on s.code = c.store_code where c.may order by c.points desc limit 1;
  select string_agg(public.sync_store_name(s.code) || ' (' || case c.why when 'orders_not_proven' then c.right_orders || ' of ' || c.needed || ' delivered orders right' when 'order_wrong' then 'an order was wrong in Taager' else (c.level_a + c.level_b) || ' products' end || ')', ', ' order by c.points desc) into v_others from public.ad_countries() c join public.stores s on s.code = c.store_code where not c.may;
  if k.store_code is null then return jsonb_build_object('state', 'no_country', 'others', v_others); end if;
  v_store := k.store_code; select * into g from public.ad_rules x where x.store_code = v_store;
  if r.first_usd is null or g.no_order_stop_usd is null or g.no_form_stop_usd is null then return jsonb_build_object('state', 'no_amounts'); end if;
  -- Three weeks of a small test must fit into the part of the money that tests may take.
  v_at_once := greatest(1, least(r.products_at_once, floor(p_usd * r.test_share_bps / 10000 / (r.first_usd * 21))::integer));
  v_most := greatest(v_at_once, least(v_at_once * ceil(v_days / 14.0)::integer, floor(p_usd * r.test_share_bps / 10000 / (2 * g.no_order_stop_usd))::integer));
  select coalesce(jsonb_agg(jsonb_build_object('listing', z.listing_id, 'title', z.title, 'level', z.level, 'pieces', z.pieces) order by z.n), '[]') into v_products from (
    select l.listing_id, left(c.title, 60) as title, l.level, row_number() over (order by l.level, l.earning_usd desc, l.listing_id) as n,
           (select min(o.quantity) from public.store_offers o where o.store_code = v_store and o.listing_id = l.listing_id and o.kind = 'quantity' and o.status = 'approved' and (o.starts_at is null or o.starts_at <= p_now) and (o.ends_at is null or o.ends_at > p_now)) as pieces
      from public.ad_levels l join public.country_listings c on (c.store_code, c.id) = (l.store_code, l.listing_id) join public.brain_listings b on (b.store_code, b.listing_id) = (l.store_code, l.listing_id) where l.store_code = v_store and l.level is not null and b.paused is null) z where z.n <= v_most;
  v_n := jsonb_array_length(v_products); v_at_once := least(v_at_once, v_n);
  while v_from < p_ends loop
    w := w + 1; v_to := least(v_from + 7, p_ends);
    v_week := case w when 1 then v_at_once * r.first_usd * (v_to - v_from) when 2 then v_at_once * r.first_usd * 2 * (v_to - v_from) else least(v_left * (v_to - v_from) / (p_ends - v_from), v_prev * 3 * (v_to - v_from) / 7.0) end;
    v_week := floor(least(v_week, v_left)); v_left := v_left - v_week; v_prev := v_week * 7.0 / (v_to - v_from); v_top := greatest(v_top, v_prev / 7);
    v_weeks := v_weeks || jsonb_build_object('n', w, 'from', v_from, 'to', v_to - 1, 'usd', v_week, 'what', case when w = 1 then 'test' when w = 2 then 'test_grow' when v_to >= p_ends then 'harvest' else 'grow' end); v_from := v_to;
  end loop;
  select p.worst_day into v_worst from public.ad_platforms p where p.channel = p_channel; v_day := ceil(v_top * v_worst);
  if not (select s.checkout_enabled from public.stores s where s.code = v_store) then v_missing := v_missing || (k.store_name || ' does not take orders yet'); elsif public.store_quiet(v_store) then v_missing := v_missing || 'the quiet opening still runs'::text; end if;
  if not exists (select 1 from public.ad_videos v where v.store_code = v_store and v.version = 'ad' and v.state = 'ready') then v_missing := v_missing || 'no video is ready'::text; end if;
  if (select p.mode = 'off' from public.ad_platforms p where p.channel = p_channel) then v_missing := v_missing || 'the ad account is not connected'::text; end if;
  return jsonb_build_object('state', 'ok', 'channel', p_channel, 'usd', p_usd, 'starts', p_starts, 'ends', p_ends, 'store', v_store, 'store_name', k.store_name, 'level_a', k.level_a, 'level_b', k.level_b, 'earning_usd', k.earning_usd, 'others', v_others, 'at_once', v_at_once, 'products', v_products, 'weeks', v_weeks, 'rest_usd', v_left,
    'videos', v_n * 2, 'form_stop_usd', g.no_form_stop_usd, 'order_stop_usd', g.no_order_stop_usd, 'day_usd', v_day, 'month_usd', p_usd, 'missing', to_jsonb(v_missing));
end $$;

create function public.ad_plan_lines(p jsonb) returns text[] language sql stable set search_path to '' as $$
  select array_remove(array[
    format('%s: $%s, from %s to %s. Only this free credit, never a card.', initcap(p->>'channel'), to_char((p->>'usd')::numeric, 'FM999,999,990'), to_char((p->>'starts')::date, 'FMDD FMMonth'), to_char((p->>'ends')::date - 1, 'FMDD FMMonth')),
    format('Country: %s. %s products may be advertised (%s at level A, %s at level B); the middle one leaves $%s for each delivered order.%s', p->>'store_name', (p->>'level_a')::integer + (p->>'level_b')::integer, p->>'level_a', p->>'level_b', p->>'earning_usd', coalesce(' Not yet: ' || (p->>'others') || '.', '')),
    format('Products, %s at a time: %s.', p->>'at_once', (select string_agg((e->>'title') || ' (' || (e->>'level') || ')', '; ') from jsonb_array_elements(p->'products') e)),
    (select string_agg(format('Week %s (from %s): at most $%s, %s', e->>'n', to_char((e->>'from')::date, 'FMDD FMMon'), to_char((e->>'usd')::numeric, 'FM999,999,990'), case e->>'what' when 'test' then 'small tests' when 'test_grow' then 'tests, the best up to double' when 'grow' then 'only what was delivered grows' else 'harvest: no new test' end), '. ') || '.' from jsonb_array_elements(p->'weeks') e),
    case when (p->>'rest_usd')::numeric >= 1 then format('$%s stay unused on purpose: without a winner more money only burns.', to_char((p->>'rest_usd')::numeric, 'FM999,999,990')) end,
    format('Videos: %s, two openings for each product. None is made before you say so.', p->>'videos'),
    case when exists (select 1 from jsonb_array_elements(p->'products') e where e->>'pieces' is not null) then 'The price for several pieces comes first in the ad where a product has one: one piece alone rarely pays for the click.' else 'None of them has a price for several pieces yet: one piece alone rarely pays for the click, so the tests stay small.' end,
    format('An ad stops by itself at $%s without an opened order form, at $%s without an order, and when stock, price or credit end.', (p->>'form_stop_usd')::numeric, (p->>'order_stop_usd')::numeric),
    'More money: at most 30% a day, each time with your tap; above double only after five delivered orders. Delivered orders decide, not views.',
    'Your part by hand comes into Today step by step, with day and minutes.',
    case when jsonb_array_length(p->'missing') > 0 then 'Still missing: ' || (select string_agg(e, '; ') from jsonb_array_elements_text(p->'missing') e) || '.' end,
    format('"Use this plan" writes the credit and its limits ($%s a day, $%s a month). It starts no ad: each ad asks you again.', to_char((p->>'day_usd')::numeric, 'FM999,999,990'), to_char((p->>'month_usd')::numeric, 'FM999,999,990'))], null) $$;

-- ================================================================ the sentence: {coupon, channel, usd, other_money, days, starts, ends}; what is missing is asked for, and the next message may bring only that
create function public.ad_coupon_said(p jsonb, p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.ad_coupons; v_day date := public.ads_day(p_now); v_need text[] := '{}'; v_plan jsonb; v_starts date; v_ends date; a uuid; v_other uuid;
begin
  perform pg_advisory_xact_lock(hashtext('ad_coupon'));
  update public.ad_coupons x set state = 'dropped' where x.state = 'draft' and (x.created_at < p_now - interval '1 day' or coalesce((p->>'coupon')::boolean, false));
  select * into c from public.ad_coupons x where x.state = 'draft';
  if c.id is null then
    if not coalesce((p->>'coupon')::boolean, false) then return '{"state":"none"}'; end if;
    insert into public.ad_coupons(created_at) values (p_now) returning * into c; end if;
  c.channel := coalesce(p->>'channel', c.channel); c.usd := coalesce((p->>'usd')::numeric, c.usd); c.days := coalesce((p->>'days')::integer, c.days); c.starts := coalesce((p->>'starts')::date, c.starts); c.ends := coalesce((p->>'ends')::date, c.ends);
  if c.channel = 'tiktok' and not (select r.tiktok_ok from public.ad_plan_rules r) then update public.ad_coupons x set state = 'dropped', channel = 'tiktok' where x.id = c.id; return jsonb_build_object('state', 'no_tiktok', 'read', (select r.tiktok_read from public.ad_plan_rules r)); end if;
  v_starts := c.starts; v_ends := coalesce(c.ends, c.starts + c.days);
  if c.ends is not null and v_starts is null then v_starts := case when c.days is null then v_day else c.ends - c.days end; end if;
  if v_ends <= greatest(v_day, v_starts) or v_ends > v_starts + 366 then v_ends := null; c.ends := null; c.days := null; c.starts := null; v_need := v_need || 'dates'::text;
  else
    if c.channel is null then v_need := v_need || 'channel'::text; end if;
    if c.usd is null then v_need := v_need || case when coalesce((p->>'other_money')::boolean, false) then 'dollars' else 'usd' end; end if;
    if v_ends is null then v_need := v_need || case when c.starts is null and c.days is not null then 'starts' when c.starts is not null then 'days' else 'dates' end; end if;
  end if;
  update public.ad_coupons x set channel = c.channel, usd = c.usd, days = c.days, starts = c.starts, ends = c.ends where x.id = c.id;
  if cardinality(v_need) > 0 then return jsonb_build_object('state', 'part', 'need', to_jsonb(v_need), 'have', jsonb_strip_nulls(jsonb_build_object('channel', c.channel, 'usd', c.usd, 'starts', v_starts, 'ends', v_ends))); end if;
  -- The days before today are gone: the plan is for what is left.
  v_plan := public.ad_plan_make(c.channel, c.usd, greatest(v_starts, v_day), v_ends, p_now);
  if v_plan->>'state' <> 'ok' then update public.ad_coupons x set state = 'dropped' where x.id = c.id; return v_plan; end if;
  for v_other in select x.id from public.ad_coupons x where x.state = 'asked' and x.channel = c.channel loop
    update public.ad_coupons x set state = 'dropped' where x.id = v_other; update public.owner_actions o set expires_at = p_now where o.type = 'ad_plan' and o.choice is null and o.payload->>'coupon' = v_other::text; end loop;
  update public.ad_coupons x set state = 'asked', starts = greatest(v_starts, v_day), ends = v_ends, plan = v_plan where x.id = c.id;
  a := public.owner_channel_ask('ad_plan', v_plan->>'store', format('Plan: $%s on %s', to_char(c.usd, 'FM999,999,990'), initcap(c.channel)), public.ad_plan_lines(v_plan), jsonb_build_object('coupon', c.id), 'ad_plan:' || c.id);
  return v_plan || jsonb_build_object('state', case when a is null then 'not_sent' else 'asked' end, 'action', a);
end $$;

-- The tap. It writes the credit, limits that are still empty or too high for it, and the owner's steps; every switch stays as it is.
create function public.ad_plan_answer(p_coupon uuid, p_choice text, p_now timestamptz) returns text language plpgsql security definer set search_path to '' as $$
declare c public.ad_coupons; s record; v_today date := (p_now at time zone 'Asia/Beirut')::date; v_day date;
begin
  perform pg_advisory_xact_lock(hashtext('ads_money'));
  select * into c from public.ad_coupons x where x.id = p_coupon for update;
  if c.id is null or c.state <> 'asked' then return 'plan_old'; end if;
  if p_choice <> 'yes' then update public.ad_coupons x set state = 'declined', answered_at = p_now where x.id = c.id; return 'no'; end if;
  if c.ends <= public.ads_day(p_now) then update public.ad_coupons x set state = 'dropped' where x.id = c.id; return 'plan_old'; end if;
  if exists (select 1 from public.ad_campaigns x where x.channel = c.channel and public.ads_open(x)) then update public.ad_coupons x set state = 'dropped' where x.id = c.id; return 'plan_ads_run'; end if;
  update public.ad_coupons x set state = 'accepted', answered_at = p_now where x.id = c.id;
  update public.ad_platforms p set money = 'credit', credit_usd = c.usd + coalesce((select sum(public.ads_most(x, null)) from public.ad_campaigns x where x.channel = c.channel and x.money = 'credit' and x.state <> 'declined'), 0), credit_from = c.starts, credit_ends = c.ends, credit_over = false, credit_seen_usd = null, credit_seen_at = null where p.channel = c.channel;
  -- The platform's own limits follow the plan. The limit over all platforms is only filled when it is empty: a limit of the owner never rises here.
  update public.ad_limits l set day_usd = least(coalesce(l.day_usd, 1e9), (c.plan->>'day_usd')::numeric), month_usd = least(coalesce(l.month_usd, 1e9), (c.plan->>'month_usd')::numeric) where l.scope = c.channel;
  update public.ad_limits l set day_usd = coalesce(l.day_usd, (c.plan->>'day_usd')::numeric), month_usd = coalesce(l.month_usd, (c.plan->>'month_usd')::numeric) where l.scope = 'total';
  for s in select * from public.ad_steps x where x.channel = c.channel order by x.n loop
    v_day := greatest(v_today + (s.n - 1) / 3, c.starts - s.before_days);
    insert into public.master_tasks(goal, steps, who, skill, store_code, due_at, next_at, minutes, place, ref) values (s.goal, s.steps, 'owner', 'ads', c.plan->>'store', (v_day + s.at_time) at time zone 'Asia/Beirut', (v_day + time '04:00') at time zone 'Asia/Beirut', s.minutes, 25, 'coupon:' || c.id || ':' || s.n) on conflict (ref) do nothing; end loop;
  insert into public.owner_channel_log(at, via, store_code, what, subject) values (p_now, 'telegram', c.plan->>'store', 'Ads and posts', format('plan used: %s $%s until %s', c.channel, c.usd, c.ends));
  return 'plan_on';
end $$;
insert into public.owner_action_types(type, title, choices, valid, handler) values ('ad_plan', 'Plan for ad money', '[{"key":"yes","label":"Use this plan","ask":"Write the credit and its limits and put your steps into Today? No ad starts."},{"key":"no","label":"Not now"}]', interval '14 days', 'ads');
select pg_temp.swap('public.ads_answer(text, jsonb, text, timestamptz)', $a$  if p_type = 'order_check' then$a$, $b$  if p_type = 'ad_plan' then return public.ad_plan_answer((p_payload->>'coupon')::uuid, p_choice, p_now); end if;
  if p_type = 'order_check' then$b$);
-- A credit that begins later pays for nothing before its first day.
select pg_temp.swap('public.ads_blocker_settings(ad_campaigns, timestamptz)', $a$then return 'credit_ended'; end if;$a$, $b$then return 'credit_ended'; end if;
  if c.money = 'credit' and p.credit_from > public.ads_day(p_now) then return 'credit_not_yet'; end if;$b$);

-- ================================================================ stops after a fixed sum
create function public.ads_forms_save(p_rows jsonb, p_now timestamptz default now()) returns integer language plpgsql security definer set search_path to '' as $$
declare n integer;
begin
  -- The reader answers for every day it was asked about; a running campaign without a line had no opened form that day.
  insert into public.ad_forms as t (campaign_id, day, forms, read_at)
  select c.id, d.day, coalesce((select sum((e->>'forms')::integer) from jsonb_array_elements(p_rows) e where e->>'campaign' = c.name and (e->>'day')::date = d.day), 0), p_now
    from public.ad_campaigns c cross join (select public.ads_day(p_now) - g as day from generate_series(0, 3) g) d where c.state in ('on', 'stopped') and c.started_at is not null and d.day >= public.ads_day(c.started_at) and c.started_at > p_now - interval '120 days'
  on conflict (campaign_id, day) do update set forms = greatest(t.forms, excluded.forms), read_at = excluded.read_at;
  get diagnostics n = row_count; return n;
end $$;
/** A platform that takes more in one day than its own published rules allow: found at the next reading, ten minutes apart, and stopped there. */
create function public.ads_overspent(c public.ad_campaigns, p_now timestamptz) returns text language sql stable security definer set search_path to '' as $$
select case when public.ads_spent(c.id, public.ads_day(p_now), public.ads_day(p_now)) > greatest(c.budget_usd, c.have_budget) * p.worst_day * 1.02 + 0.05 then 'overspent' end from public.ad_platforms p where p.channel = c.channel $$;
create function public.ads_sum_fault(c public.ad_campaigns, p_now timestamptz) returns text language plpgsql stable security definer set search_path to '' as $$
declare r public.ad_rules; v_spent numeric; v_forms bigint; v_read timestamptz;
begin
  if c.listing_id is null then return null; end if;
  select * into r from public.ad_rules x where x.store_code = c.store_code; v_spent := public.ads_spent(c.id);
  if v_spent < least(coalesce(r.no_form_stop_usd, 1e9), coalesce(r.no_order_stop_usd, 1e9)) then return null; end if;
  if (select o.orders from public.ads_orders(c.id) o) > 0 then return null; end if;
  if v_spent >= r.no_order_stop_usd then return 'no_orders'; end if;
  -- Nobody could read the opened forms lately: this stop does not guess, the other one still holds.
  select sum(f.forms), max(f.read_at) into v_forms, v_read from public.ad_forms f where f.campaign_id = c.id;
  if v_forms = 0 and v_read > p_now - interval '3 hours' and v_spent >= r.no_form_stop_usd then return 'no_forms'; end if;
  return null;
end $$;
select pg_temp.swap('public.ads_stops(timestamptz, boolean)', $a$v := public.ads_blocker_settings(c, p_now);$a$, $b$v := coalesce(public.ads_blocker_settings(c, p_now), public.ads_overspent(c, p_now), public.ads_sum_fault(c, p_now));$b$);
-- The function asks for the stops again right after it has read the platforms.
grant execute on function public.ads_stops(timestamptz, boolean) to service_role;
select pg_temp.swap('public.ads_facts(timestamptz)', $a$'targets', (select$a$, $b$'sums', (select coalesce(jsonb_object_agg(r.store_code, jsonb_build_object('form', r.no_form_stop_usd, 'order', r.no_order_stop_usd)), '{}') from public.ad_rules r), 'at_once', (select coalesce(jsonb_object_agg(x.channel, x.n), '{}') from (select distinct on (k.channel) k.channel, (k.plan->>'at_once')::integer as n from public.ad_coupons k where k.state = 'accepted' order by k.channel, k.answered_at desc) x), 'targets', (select$b$);

-- An ad may name the price for two or three pieces first; it is true only while that offer stands.
alter table public.ad_videos add column pieces integer check (pieces in (2, 3));
alter table public.ad_videos drop constraint ad_videos_offer_check;
alter table public.ad_videos add constraint ad_videos_offer_check check (offer in ('none', 'daily', 'free_delivery', 'quantity') and (offer = 'quantity') = (pieces is not null));
select pg_temp.swap('public.ads_video_fault(ad_videos)', $a$  v_price := public.ads_price_now(v.store_code, v.listing_id);$a$, $b$  if v.offer = 'quantity' then
    v_price := (select min(o.price_minor) from public.store_offers o where o.store_code = v.store_code and o.listing_id = v.listing_id and o.kind = 'quantity' and o.quantity = v.pieces and o.status = 'approved' and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now())); if v_price is null then return 'offer_ended'; end if;
  else v_price := public.ads_price_now(v.store_code, v.listing_id); end if;$b$);
select pg_temp.swap('public.ads_video_save(jsonb)', 'price_at_door, offer, caption, file_url, state)', 'price_at_door, offer, pieces, caption, file_url, state)');
select pg_temp.swap('public.ads_video_save(jsonb)', $a$coalesce(p->>'offer', 'none'), p->>'caption'$a$, $b$coalesce(p->>'offer', 'none'), (p->>'pieces')::integer, p->>'caption'$b$);
select pg_temp.swap('public.ads_video_save(jsonb)', 'offer = excluded.offer, caption', 'offer = excluded.offer, pieces = excluded.pieces, caption');

-- ================================================================ four cards in Marketing
create function public.owner_campaign(p_what text, p_args jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare c public.ad_coupons; v_rows jsonb; k record;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_what = 'plan' then
    select * into c from public.ad_coupons x where x.state in ('accepted', 'asked') and x.ends > public.ads_day(now()) order by (x.state = 'accepted') desc, x.created_at desc limit 1;
    if c.id is null then
      select string_agg(public.sync_store_name(s.code) || ': ' || (y.level_a + y.level_b) || case when y.may then ', may start' when y.why = 'orders_not_proven' then ', ' || y.right_orders || ' of ' || y.needed || ' orders right' when y.why = 'order_wrong' then ', an order was wrong' else ', too few' end, '. ' order by y.points desc, y.level_a + y.level_b desc) || '.' as t into k from public.ad_countries() y join public.stores s on s.code = y.store_code;
      return jsonb_build_object('says', 'No plan yet. When a platform gives you free money, type it in Telegram, for example: Snapchat coupon, $500, valid 30 days from 20 January.', 'rows', jsonb_build_array(jsonb_build_object('title', 'Products that may be advertised', 'says', k.t))); end if;
    select jsonb_agg(jsonb_build_object('title', 'Week ' || (e->>'n') || ': $' || to_char((e->>'usd')::numeric, 'FM999,999,990'), 'says', case e->>'what' when 'test' then 'Small tests.' when 'test_grow' then 'Tests; the best may grow to double.' when 'grow' then 'Only what was delivered grows.' else 'Harvest: no new test.' end, 'at', ((e->>'from')::date + time '09:00') at time zone 'Asia/Beirut')) into v_rows from jsonb_array_elements(c.plan->'weeks') e;
    return jsonb_build_object('says', format('%s, $%s until %s, %s. %s', initcap(c.channel), to_char(c.usd, 'FM999,999,990'), to_char(c.ends - 1, 'FMDD FMMonth'), c.plan->>'store_name', case c.state when 'asked' then 'It waits for your tap in Telegram.' else 'In use. Each ad still asks you.' end),
      'rows', v_rows || jsonb_build_object('title', 'Products', 'says', (select string_agg(e->>'title', '; ') from jsonb_array_elements(c.plan->'products') e)) || jsonb_build_object('title', 'Videos', 'says', (c.plan->>'videos') || ', made only after your word.'));
  elsif p_what = 'coupons' then
    return (select case when count(*) = 0 then '{}'::jsonb else jsonb_build_object('rows', jsonb_agg(jsonb_build_object('title', initcap(x.channel) || ', $' || to_char(x.usd, 'FM999,999,990'), 'says', to_char(x.starts, 'FMDD FMMonth') || ' to ' || to_char(x.ends - 1, 'FMDD FMMonth'), 'at', x.created_at, 'state', case when x.ends <= public.ads_day(now()) then 'over' when x.state = 'accepted' then 'in use' when x.state = 'asked' then 'waits for your tap' else 'not used' end) order by x.created_at desc)) end
      from (select * from public.ad_coupons y where y.state in ('asked', 'accepted', 'declined') order by y.created_at desc limit 20) x);
  elsif p_what = 'practice' then
    return (select case when count(*) = 0 then '{}'::jsonb else jsonb_build_object('says', 'Pretend months with made-up shoppers: nothing was bought.', 'rows', jsonb_agg(jsonb_build_object('title', x.title, 'says', x.says, 'at', x.at) order by x.key)) end from public.ad_practice x);
  elsif p_what = 'calendar' then
    return (select case when count(*) = 0 then '{}'::jsonb else jsonb_build_object('rows', jsonb_agg(jsonb_build_object('title', to_char(x.day, 'Dy FMDD FMMon') || ': ' || x.kind || ', ' || public.sync_store_name(s.code), 'says', left(split_part(x.text, E'\n', 1), 160), 'state', case x.state when 'asked' then 'waits for your tap' else x.state end) order by x.day, x.kind)) end
      from (select * from public.social_posts y where y.day between public.ads_day(now()) and public.ads_day(now()) + 6 and y.state in ('planned', 'asked', 'approved') order by y.day limit 30) x join public.stores s on s.code = x.store_code);
  end if;
  raise exception 'unknown' using errcode = '22023';
end $$;

-- ================================================================ one name for every page: Telegram and /admin say the same
do $$ declare f text; p text[]; d text; r text[][] := array[['/admin → Home → End the pause', '/admin → Today → End the pause'], ['/admin → Settings → Stores and ordering → Open a test window', '/admin → Orders → Opening a store → Open a test window'], ['/admin → Settings → Stores and ordering → Check now', '/admin → Orders → Opening a store → Check now'], ['/admin → Settings → Stores and ordering → the store', '/admin → Orders → Opening a store → the store'],
    ['/admin → Settings → Calendar', '/admin → Settings → Dates'], ['/admin → Ads', '/admin → Marketing → Ads'], ['Open /admin, Home: it', 'Open /admin, Today: it']]; i integer;
begin
  for i in 1..array_length(r, 1) loop
    update public.master_timetable t set clicks = (select array_agg(replace(x, r[i][1], r[i][2]) order by o) from unnest(t.clicks) with ordinality u(x, o)) where array_to_string(t.clicks, '|') like '%' || r[i][1] || '%';
    update public.master_actions a set undo = replace(a.undo, r[i][1], r[i][2]) where a.undo like '%' || r[i][1] || '%';
  end loop;
  foreach f in array array['public.master_task_list(timestamptz)', 'public.master_decision_list(timestamptz, timestamptz, text)'] loop
    if to_regprocedure(f) is null then raise exception 'no %', f; end if; d := pg_get_functiondef(f::regprocedure);
    for i in 1..array_length(r, 1) loop d := replace(d, r[i][1], r[i][2]); end loop; execute d; end loop;
end $$;

-- A ventilated seat cushion is a summer thing too (the same words in src/lib/store/season.ts).
select pg_temp.swap('public.season_fit(text, text, date)', '(مبرد هواء|', '(مبرد هواء|وساده تهويه|');

-- It is Taager that phones customers, never the store.
do $$ declare f record; begin for f in select p.oid, pg_get_functiondef(p.oid) as d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'master_learn' loop
  if position('never answered the call' in f.d) = 0 then raise exception 'master_learn has changed'; end if; execute replace(f.d, 'never answered the call', 'did not answer Taager''''s call'); end loop; end $$;
update public.master_knowledge k set says = replace(k.says, 'never answered the call', 'did not answer Taager''s call') where k.says like '%never answered the call%';

do $$ declare f text; begin foreach f in array array['ad_plan_make(text, numeric, date, date, timestamptz)', 'ad_plan_lines(jsonb)', 'ad_coupon_said(jsonb, timestamptz)', 'ad_plan_answer(uuid, text, timestamptz)', 'ads_forms_save(jsonb, timestamptz)', 'ads_sum_fault(ad_campaigns, timestamptz)', 'ads_overspent(ad_campaigns, timestamptz)'] loop
  execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to service_role'; end loop; end $$;
revoke all on function public.owner_campaign(text, jsonb) from public, anon; grant execute on function public.owner_campaign(text, jsonb) to authenticated, service_role;
