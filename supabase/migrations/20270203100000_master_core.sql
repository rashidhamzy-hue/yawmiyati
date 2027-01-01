-- The Master Agent, part A and B (owner, 1 Jan 2027, session M7; docs/handoff/MASTER-AGENT.md): the state of the business, one task list, one decision log,
-- and the 18 skills with what each may do alone, with a tap, or never.
--   THE WALL: every function of the Master runs as the database role `master_agent`. That role may read what is listed below, ask the owner through the bot he has,
--   and write only into its own tables (master_*). It has no right to change a store, a price, stock, an order, a cap, an ad limit, the gate, the pause or the big stop,
--   and no right to change its own freedom: that happens only in master_tap_done(), after the owner's tap. docs/master-core-test.sql tries each of them.
-- It starts no nightly work and sends nothing. Taken back by docs/handoff/undo/master-core-undo.sql.
do $$ begin if not exists (select 1 from pg_roles where rolname = 'master_agent') then create role master_agent nologin bypassrls; end if; end $$;
do $$ begin execute format('grant master_agent to %I', current_user); end $$;
grant usage on schema public to master_agent;

-- ---- its own tables: small, and old rows are emptied (master_tick) ----------------------------------------------------------
create table public.master_skills (
  skill text primary key check (skill ~ '^[a-z_]{3,20}$'), place smallint not null unique, name text not null, does text not null, reads text not null, test text not null,
  needs text check (needs in ('orders', 'ads')), enabled boolean not null default true, walled boolean not null default false
);
comment on column public.master_skills.needs is 'What it waits for: real orders or running ads. The state is worked out by master_skill_list(), never typed.';
create table public.master_actions (
  kind text primary key check (kind ~ '^[a-z_]{3,40}$'), skill text not null references public.master_skills(skill), what text not null,
  level text not null check (level in ('alone', 'tap', 'never')), done_by text not null check (done_by in ('master', 'night', 'button')),
  -- A wall: money, stock, orders, the gate and its own rules never get more freedom.
  may_rise boolean not null default false, undo text not null, back_until timestamptz, risen_at timestamptz,
  check (not may_rise or done_by = 'master'), check (level <> 'never' or not may_rise)
);
create table public.master_tasks (
  id bigint generated always as identity primary key, goal text not null check (length(goal) between 3 and 200), steps text[] not null default '{}',
  who text not null check (who in ('owner', 'master') or who ~ '^skill:[a-z_]{3,20}$'), skill text references public.master_skills(skill), store_code text references public.stores(code),
  due_at timestamptz, minutes smallint check (minutes between 1 and 240), result text check (length(result) <= 400), next_at timestamptz, place smallint not null default 100,
  state text not null default 'open' check (state in ('open', 'waiting', 'done', 'dropped')), ref text unique, made_at timestamptz not null default now(), done_at timestamptz
);
create table public.master_decisions (
  id bigint generated always as identity primary key, at timestamptz not null default now(), kind text not null references public.master_actions(kind), store_code text references public.stores(code),
  what text not null check (length(what) between 3 and 300), why text not null check (length(why) between 3 and 400), facts jsonb not null default '{}' check (length(facts::text) <= 4000),
  ref text, undone_at timestamptz, undone_why text check (undone_why in ('fault', 'other')), undone_note text check (length(undone_note) <= 300)
);
create index master_decisions_at on public.master_decisions(at);
create table public.master_outcomes (
  decision text not null, days smallint not null check (days in (7, 14)), at timestamptz not null default now(), before jsonb not null, after jsonb not null, words text not null, primary key (decision, days)
);
create table public.master_state (
  store_code text primary key check (store_code in ('sa', 'ae', 'om', 'eg', 'iq', 'all')), facts jsonb not null, print text not null, made_at timestamptz not null, changed_at timestamptz not null
);
create table public.master_clock (one boolean primary key default true check (one), ticked_at timestamptz, looked_at timestamptz, cleaned_on date, outcomes_on date, last_error text);
insert into public.master_clock default values;
do $$ declare t text; begin foreach t in array array['master_skills', 'master_actions', 'master_tasks', 'master_decisions', 'master_outcomes', 'master_state', 'master_clock'] loop
  execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from public, anon, authenticated, service_role', t); end loop; end $$;

-- ---- what the Master may read, and the few things it may call -----------------------------------------------------------------
grant select on public.stores, public.public_snapshot, public.brain_listings, public.brain_health, public.brain_runs, public.brain_autopilot_log, public.price_audit_runs, public.price_alignment, public.store_offers,
  public.reporting_rates, public.store_visits, public.product_scorecard_daily, public.source_scorecard_daily, public.search_gaps_daily, public.store_orders, public.order_tracking, public.order_quality_queue,
  public.customer_messages, public.support_cases, public.owner_actions, public.owner_action_types, public.owner_channel_log, public.owner_channel_problems, public.watch_usage, public.watch_state, public.sync_rhythm, public.sync_limits,
  public.stock_rules, public.ads_settings, public.ad_campaigns, public.ad_results, public.ad_changes, public.ordering_switch_log, public.taager_offer_trust_log, public.store_commerce_facts_log, public.catalog_release_log,
  public.taager_catalog, public.taager_changes, public.helper_asked, public.social_posts, public.calendar_dates, public.sale_days, public.launch_windows, public.store_opening, public.launch_lines, public.catalogue_pause,
  public.product_recalls, public.price_rules, public.similar_store_prices, public.market_price_evidence, public.master_skills, public.master_actions to master_agent;
grant select, insert, update, delete on public.master_tasks, public.master_decisions, public.master_outcomes, public.master_state, public.master_clock to master_agent;
grant execute on function public.catalogue_paused(), public.brain_ai_paused(), public.launch_gate(text, boolean, timestamptz), public.sync_due(text, timestamptz), public.store_last_sync(text), public.store_sync_step(text, timestamptz),
  public.brain_budget_state_core(), public.reporting_per_usd(text), public.owner_channel_ask(text, text, text, text[], jsonb, text, boolean), public.owner_channel_put(timestamptz, text, text, text, jsonb, boolean, uuid, uuid),
  public.sync_propose(text, jsonb, text), public.ads_pause(uuid, text, timestamptz) to master_agent;

-- ---- the 18 skills ------------------------------------------------------------------------------------------------------------
insert into public.master_skills(place, skill, name, does, reads, test, needs, walled) values
 (1, 'research', 'Product research', 'Finds new products in Taager''s list and brings them through the build to a page.', 'Taager''s list, prices of other shops, earlier builds', 'docs/brain-publish-test.sql', null, false),
 (2, 'catalogue', 'Catalogue', 'Keeps every product in its section with an honest page and an approved picture.', 'products, pages, pictures, the nightly store check', 'docs/store-check-test.sql', null, false),
 (3, 'ranking', 'Ranking', 'Puts the right products first in every list.', 'picture scores, stock, season, results', 'docs/right-products-first-test.sql', null, false),
 (4, 'pricing', 'Pricing and offers', 'Prices and offers inside the fixed rules, every night.', 'Taager''s prices, rules, comparisons', 'docs/smart-finished-test.sql', null, false),
 (5, 'stock', 'Taager and stock', 'Says which sync is due and hides what runs out.', 'the sync rhythm, stock, held files', 'docs/sync-rhythm-test.sql', null, false),
 (6, 'orders', 'Orders', 'Follows every order and brings the held ones to you.', 'orders, their state, the order sites', 'docs/order-safety-test.sql', 'orders', false),
 (7, 'support', 'Customer support', 'Answers customers and opens a case when a person is needed. Walled off: it sees store facts and that one customer''s order, nothing else, and starts no business action.', 'store facts, one customer''s own order', 'scripts/helper-exam.ts', null, true),
 (8, 'customers', 'Customers and risk', 'Normal, watch or blocked, from a phone''s own orders only.', 'the end of each order of that phone', 'docs/customer-standing-test.sql', 'orders', false),
 (9, 'finance', 'Finance', 'What was earned, what Taager still owes, which rate counts.', 'orders, payouts, rates', 'docs/owner-pages-test.sql', 'orders', false),
 (10, 'analytics', 'Analytics', 'Counts visits, looks, carts and orders, and says when there is too little to judge.', 'visits, product figures, searches, sources', 'docs/tracking-test.sql', null, false),
 (11, 'ads', 'Ads', 'Proposes ads inside your limits and stops the ones that lose.', 'ads, their cost, delivered orders', 'docs/ads-core-test.sql', 'ads', false),
 (12, 'social', 'Social content', 'Prepares posts for your tap.', 'products, offers, earlier posts', 'scripts/ads-month-sim.ts', 'ads', false),
 (13, 'video', 'Video and Reels', 'Judges the openings of our videos by delivered orders.', 'videos, tests, delivered orders', 'scripts/ads-month-sim.ts', 'ads', false),
 (14, 'search', 'SEO and AI assistants', 'Keeps pages readable for search engines and AI assistants.', 'pages, sitemap, searches without a result', 'scripts/search-check.mjs', null, false),
 (15, 'watch', 'Watch and faults', 'Looks at stores, order sites and free limits every few minutes.', 'the watcher, problems, limits', 'docs/watch-test.sql', null, false),
 (16, 'calendar', 'Calendar and seasons', 'Knows Ramadan, the two Eids, sale days and weekends.', 'the calendar, sale days', 'docs/calendar-test.sql', null, false),
 (17, 'planner', 'Owner planner', 'Writes your day: what, when, how long, which clicks.', 'the state, the task list, the timetable', 'docs/master-day-test.sql', null, false),
 (18, 'practice', 'Practice and proof', 'Plays made-up days on a practice copy before anything goes live.', 'the practice copy only, never the real store', 'scripts/master-day-sim.ts', null, false);
insert into public.master_actions(kind, skill, what, level, done_by, may_rise, undo) values
 ('night_price', 'pricing', 'Move a price inside its band at night', 'alone', 'night', false, '/admin → Products → the product → its price'),
 ('night_offer', 'pricing', 'Switch an offer of Taager on or off at night', 'alone', 'night', false, '/admin → Products: the next night puts it back if the rules still give it'),
 ('night_left', 'pricing', 'Leave a product as it is and note why', 'alone', 'night', false, 'nothing was changed'),
 ('night_rank', 'ranking', 'Work the order of the products out again', 'alone', 'night', false, '/admin → Products → "Show first" or "Never first"'),
 ('hide_sold_out', 'stock', 'Hide a product that is sold out', 'alone', 'night', false, 'it comes back by itself with the next sync that shows stock'),
 ('ad_stop', 'ads', 'Stop an ad that does harm', 'alone', 'master', false, '/admin → Ads → start it again (your tap)'),
 ('note_lesson', 'analytics', 'Write a lesson down', 'alone', 'master', false, 'mark it as wrong: it is not used again'),
 ('note_task', 'planner', 'Put a task on the list', 'alone', 'master', false, 'drop the task'),
 ('sync_rhythm', 'stock', 'Change how often the Taager sync is due', 'tap', 'master', false, '/admin → Settings → Taager sync'),
 ('ask_research', 'research', 'Ask you for a research', 'tap', 'master', true, 'close the research'),
 ('own_rule', 'planner', 'Change one of its own rules', 'tap', 'master', false, 'change it back: the old value is in the decision'),
 ('more_freedom', 'planner', 'Do a kind of action without asking', 'tap', 'master', false, 'take it back: it asks again for 30 days'),
 ('ad_start', 'ads', 'Start an ad', 'tap', 'button', false, '/admin → Ads → Stop'),
 ('ad_raise', 'ads', 'Give an ad more money', 'tap', 'button', false, '/admin → Ads → lower it'),
 ('post', 'social', 'Publish a post', 'tap', 'button', false, 'delete the post in the network'),
 ('order_release', 'orders', 'Send a held order to Taager, or cancel it', 'tap', 'button', false, 'a sent order is cancelled at Taager; a cancelled one cannot come back'),
 ('customer_unblock', 'customers', 'Let a blocked customer order again', 'tap', 'button', false, 'two new refused parcels block again'),
 ('hide_product', 'catalogue', 'Take a product off sale', 'tap', 'button', false, '/admin → Products → Show again'),
 ('case_step', 'support', 'The next step of a customer''s case', 'tap', 'button', false, 'open the case again in /admin → Orders'),
 ('lowest_price', 'pricing', 'Go under the lowest price, or change a limit of prices', 'never', 'button', false, 'not possible'),
 ('open_store', 'watch', 'Open a store, or pass the launch gate', 'never', 'button', false, 'not possible'),
 ('end_pause', 'watch', 'End the catalogue pause', 'never', 'button', false, 'not possible'),
 ('big_stop', 'watch', 'Press or lift the big stop', 'never', 'button', false, 'not possible'),
 ('day_cap', 'orders', 'Change the daily cap of orders', 'never', 'button', false, 'not possible'),
 ('ad_limit', 'ads', 'Change a limit of ad money', 'never', 'button', false, 'not possible'),
 ('stock_rule', 'stock', 'Change stock or the stock rules', 'never', 'button', false, 'not possible'),
 ('write_customer', 'support', 'Write to a customer by itself', 'never', 'button', false, 'not possible');

create function public.master_skill_list(p_now timestamptz default now()) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_agg(jsonb_build_object('skill', s.skill, 'name', s.name, 'does', s.does, 'reads', s.reads, 'test', s.test, 'walled', s.walled,
      'state', case when not s.enabled then 'off' when s.needs = 'orders' and not exists (select 1 from public.store_orders o where o.status <> 'refused') then 'waits_orders'
                    when s.needs = 'ads' and not exists (select 1 from public.ads_settings a where a.live) then 'waits_ads' else 'works' end,
      'alone', (select coalesce(jsonb_agg(a.what order by a.kind), '[]') from public.master_actions a where a.skill = s.skill and a.level = 'alone'),
      'tap', (select coalesce(jsonb_agg(a.what order by a.kind), '[]') from public.master_actions a where a.skill = s.skill and a.level = 'tap'),
      'never', (select coalesce(jsonb_agg(a.what order by a.kind), '[]') from public.master_actions a where a.skill = s.skill and a.level = 'never')) order by s.place) from public.master_skills s $$;

-- ---- A1. The state of the business: each fact with where it comes from and how old it is ------------------------------------------
create function public.master_fact(p_value anyelement, p_source text, p_at timestamptz) returns jsonb language sql immutable set search_path to '' as $$ select jsonb_build_object('v', to_jsonb(p_value), 'source', p_source, 'at', p_at) $$;

-- A few cheap figures that change when anything in the page changes. The same print: nothing is read again.
create function public.master_print(p_store text, p_now timestamptz default now()) returns text language sql stable security definer set search_path to '' as $$
  select md5(case when p_store = 'all' then concat_ws('|', (select string_agg(u.item || ':' || round(100 * u.used / nullif(u.free_limit, 0)), ',' order by u.item) from public.watch_usage u), round(pg_database_size(current_database()) / 5242880.0),
      public.brain_budget_state_core()->>'spent_microusd', public.brain_ai_paused(), public.catalogue_paused(), (select count(*) from public.owner_actions a where a.choice is null and a.expires_at > p_now),
      (select string_agg(p.key, ',' order by p.key) from public.owner_channel_problems p where p.store_code is null and p.opened_at is not null and p.closed_at is null), (p_now at time zone 'Asia/Beirut')::date)
    else (select concat_ws('|', s.checkout_enabled, s.catalog_release_enabled, (select x.version || ':' || x.products from public.public_snapshot x where x.store_code = s.code), public.catalogue_paused(),
      (select string_agg(l->>'line', ',') from jsonb_array_elements(public.launch_gate(s.code, false, p_now)->'lines') l where l->>'ok' <> 'true'), public.store_last_sync(s.code), public.store_sync_step(s.code, p_now),
      (select r.rhythm || r.changed_at from public.sync_rhythm r where r.store_code = s.code), (select count(*) || ':' || max(o.created_at) || ':' || count(*) filter (where o.status = 'failed') from public.store_orders o where o.store_code = s.code),
      (select max(t.updated_at) from public.order_tracking t where t.store_code = s.code), (select count(*) from public.order_quality_queue q where q.store_code = s.code and q.status = 'waiting'),
      (select count(*) from public.customer_messages m where m.store_code = s.code and m.done_at is null), (select count(*) || ':' || count(*) filter (where c.due_at <= p_now) from public.support_cases c where c.store_code = s.code and c.state <> 'closed'),
      (select string_agg(p.key, ',' order by p.key) from public.owner_channel_problems p where p.store_code = s.code and p.opened_at is not null and p.closed_at is null),
      (select max(h.id) from public.brain_health h where h.store_code = s.code), (select to_jsonb(a)::text from public.price_alignment a where a.store_code = s.code),
      (select string_agg(c.id || c.state, ',' order by c.id) from public.ad_campaigns c where c.store_code = s.code), (select w.visits from public.store_visits w where w.store_code = s.code and w.day = (p_now at time zone 'UTC')::date - 1),
      (select r.enabled || ':' || r.changed_at from public.stock_rules r where r.store_code = s.code), (select r.per_usd || ':' || r.as_of from public.reporting_rates r where r.store_code = s.code), (p_now at time zone 'Asia/Beirut')::date)
      from public.stores s where s.code = p_store) end) $$;

create function public.master_facts(p_store text, p_now timestamptz default now()) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare s public.stores; v jsonb := '{}'; v_gate jsonb; v_day timestamptz := ((p_now at time zone 'Asia/Riyadh')::date)::timestamp at time zone 'Asia/Riyadh'; h record; x jsonb; v_due jsonb; v_few integer;
begin
  if p_store = 'all' then
    return jsonb_build_object(
      'pause', public.master_fact((select c.since from public.catalogue_pause c), 'the catalogue pause', p_now),
      'limits', public.master_fact((select coalesce(jsonb_agg(jsonb_build_object('item', u.item, 'used', u.used, 'limit', u.free_limit, 'unit', u.unit, 'percent', round(100 * u.used / nullif(u.free_limit, 0)), 'how', u.how) order by u.item), '[]') from public.watch_usage u), 'the watcher', (select max(u.at) from public.watch_usage u)),
      'database_mb', public.master_fact(round(pg_database_size(current_database()) / 1048576.0), 'the database', p_now),
      'ai', public.master_fact((select jsonb_build_object('paused', public.brain_ai_paused(), 'month_usd', round((b->>'spent_microusd')::numeric / 1e6, 2), 'today_usd', round((b->>'today_microusd')::numeric / 1e6, 2), 'reached', b->'reached') from public.brain_budget_state_core() b), 'the AI cost list', p_now),
      'questions_open', public.master_fact((select count(*) from public.owner_actions a where a.choice is null and a.expires_at > p_now), 'Telegram buttons', p_now),
      'problems', public.master_fact((select coalesce(jsonb_agg(jsonb_build_object('kind', p.kind, 'since', p.opened_at) order by p.opened_at), '[]') from public.owner_channel_problems p where p.store_code is null and p.opened_at is not null and p.closed_at is null), 'the list of problems', p_now));
  end if;
  select * into s from public.stores t where t.code = p_store; if s.code is null then raise exception 'unknown_store' using errcode = '22023'; end if;
  v_gate := public.launch_gate(s.code, false, p_now); v_due := public.sync_due(s.code, p_now);
  v := v || jsonb_build_object('ordering', public.master_fact(jsonb_build_object('open', s.checkout_enabled, 'shown', s.catalog_release_enabled, 'test_window', (select w.ends_at from public.launch_windows w where w.store_code = s.code and w.closed_at is null and w.ends_at > p_now limit 1),
      'quiet', (select o.quiet from public.store_opening o where o.store_code = s.code)), 'the store''s switch', p_now),
    'gate', public.master_fact((select coalesce(jsonb_agg(jsonb_build_object('line', l->>'line', 'why', l->>'why')), '[]') from jsonb_array_elements(v_gate->'lines') l where l->>'ok' <> 'true'), 'the launch gate', p_now),
    'on_sale', coalesce((select public.master_fact(p.products, 'the shop''s own list', p.built_at) from public.public_snapshot p where p.store_code = s.code), public.master_fact(null::text, 'the shop''s own list', null)));
  v := v || jsonb_build_object(
    'orders_today', public.master_fact((select count(*) from public.store_orders o where o.store_code = s.code and o.status <> 'refused' and o.created_at >= v_day), 'orders', p_now),
    'orders_yesterday', public.master_fact((select count(*) from public.store_orders o where o.store_code = s.code and o.status <> 'refused' and o.created_at >= v_day - interval '1 day' and o.created_at < v_day), 'orders', p_now),
    'orders_30d', public.master_fact((select coalesce(jsonb_object_agg(z.st, z.n), '{}') from (select coalesce(nullif(t.status, 'placed'), case o.status when 'sent' then 'placed' else o.status end) as st, count(*) as n from public.store_orders o
        left join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id) where o.store_code = s.code and o.created_at > p_now - interval '30 days' group by 1) z), 'orders and their state at Taager', (select max(t.updated_at) from public.order_tracking t where t.store_code = s.code)),
    'held', public.master_fact((select jsonb_build_object('n', count(*), 'oldest', min(q.created_at)) from public.order_quality_queue q where q.store_code = s.code and q.status = 'waiting'), 'orders waiting for you', p_now),
    'not_sent', public.master_fact((select count(*) from public.store_orders o where o.store_code = s.code and o.status in ('received', 'failed') and o.created_at < p_now - interval '5 minutes' and not exists (select 1 from public.order_quality_queue q where (q.store_code, q.order_ref) = (o.store_code, o.order_number) and q.status = 'waiting')), 'orders not yet at the order site', p_now));
  select l.few_pieces into v_few from public.sync_limits l where l.store_code = s.code;
  v := v || jsonb_build_object(
    'stock', public.master_fact((select jsonb_build_object('control', coalesce((select r.enabled from public.stock_rules r where r.store_code = s.code), false), 'nearly_out', count(*) filter (where t.stock_pieces between 1 and v_few), 'sold_out', count(*) filter (where t.stock_pieces <= 0))
        from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) where b.store_code = s.code and b.paused is null), 'Taager''s last figures', public.store_last_sync(s.code)),
    'sync', public.master_fact(jsonb_build_object('last', public.store_last_sync(s.code), 'hours', round((extract(epoch from p_now - public.store_last_sync(s.code)) / 3600)::numeric, 1), 'step', public.store_sync_step(s.code, p_now), 'rhythm', v_due->>'rhythm', 'due', v_due->>'what', 'why', v_due->>'why'), 'the sync rhythm', p_now),
    'prices', coalesce((select public.master_fact(jsonb_build_object('flags', coalesce((select sum(e.v::integer) from jsonb_each_text(coalesce(a.result->'counts', '{}')) e(k, v) where e.k <> 'stale_evidence'), 0), 'products', a.products,
        'aligned_at', (select g.done_at from public.price_alignment g where g.store_code = s.code), 'armed', (select g.armed from public.price_alignment g where g.store_code = s.code)), 'the nightly price check', a.audited_at) from public.price_audit_runs a where a.store_code = s.code order by a.audited_at desc limit 1), public.master_fact(null::text, 'the nightly price check', null)),
    'offers', public.master_fact((select coalesce(jsonb_object_agg(z.kind, z.n), '{}') from (select o.kind, count(*) as n from public.store_offers o where o.store_code = s.code and o.status = 'approved' and (o.ends_at is null or o.ends_at > p_now) group by 1) z), 'offers', p_now),
    'rate', coalesce((select public.master_fact(r.per_usd, 'the rate of ' || r.as_of, r.set_at) from public.reporting_rates r where r.store_code = s.code), public.master_fact(null::text, 'the rate', null)),
    'ads', public.master_fact(jsonb_build_object('live', (select a.live from public.ads_settings a), 'running', (select count(*) from public.ad_campaigns c where c.store_code = s.code and c.state = 'on'),
        'spent_yesterday_usd', (select coalesce(sum(r.spent_usd), 0) from public.ad_results r join public.ad_campaigns c on c.id = r.campaign_id where c.store_code = s.code and r.day = (p_now at time zone 'UTC')::date - 1)), 'ads', p_now),
    'messages', public.master_fact((select count(*) from public.customer_messages m where m.store_code = s.code and m.done_at is null and m.case_id is null), 'customer messages', p_now),
    'cases', public.master_fact((select jsonb_build_object('open', count(*), 'late', count(*) filter (where c.due_at <= p_now)) from public.support_cases c where c.store_code = s.code and c.state <> 'closed'), 'customer cases', p_now),
    'problems', public.master_fact((select coalesce(jsonb_agg(jsonb_build_object('kind', p.kind, 'since', p.opened_at) order by p.opened_at), '[]') from public.owner_channel_problems p where p.store_code = s.code and p.opened_at is not null and p.closed_at is null), 'the list of problems', p_now),
    'visits_yesterday', public.master_fact((select w.visits from public.store_visits w where w.store_code = s.code and w.day = (p_now at time zone 'UTC')::date - 1), 'visits (a sample, counted up)', p_now));
  select b.checked_at, b.ok, (select coalesce(jsonb_agg(e->>'name'), '[]') from jsonb_array_elements(b.results) e where e->>'ok' = 'false') as failed into h from public.brain_health b where b.store_code = s.code and b.trigger = 'schedule' order by b.checked_at desc limit 1;
  if h.checked_at is not null then v := v || jsonb_build_object('night', public.master_fact(jsonb_build_object('ok', h.ok, 'failed', h.failed), 'the last night', h.checked_at)); end if;
  return v;
end $$;

-- Renewed only when its print changed; never more than once in five minutes.
create function public.master_state_renew(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path to '' as $$
declare r record; v_print text; n integer := 0;
begin
  for r in select c.code, m.print, m.made_at from (select s.code from public.stores s union all select 'all') c left join public.master_state m on m.store_code = c.code order by c.code loop
    continue when r.made_at > p_now - interval '4 minutes 30 seconds';
    v_print := public.master_print(r.code, p_now);
    continue when v_print is not distinct from r.print;
    insert into public.master_state(store_code, facts, print, made_at, changed_at) values (r.code, public.master_facts(r.code, p_now), v_print, p_now, p_now)
      on conflict (store_code) do update set facts = excluded.facts, print = excluded.print, made_at = excluded.made_at, changed_at = excluded.changed_at;
    n := n + 1;
  end loop;
  update public.master_clock c set looked_at = p_now where c.one;
  return n;
end $$;
create function public.business_state(p_store text default null) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('looked_at', (select c.looked_at from public.master_clock c), 'all', (select m.facts from public.master_state m where m.store_code = 'all'),
    'stores', (select coalesce(jsonb_object_agg(m.store_code, m.facts || jsonb_build_object('made_at', m.made_at)), '{}') from public.master_state m where m.store_code <> 'all' and (p_store is null or m.store_code = p_store))) $$;
comment on function public.business_state(text) is 'One short page of facts a store: each with its source (source) and its time (at). Kept ready in master_state; looked_at says when it was last compared with the live figures.';

-- ---- A2. One task list: its own tasks and the open ends of what exists. Nobody's task is left without somebody who does it. -------------
create function public.master_task_list(p_now timestamptz default now()) returns table(ref text, goal text, steps text[], who text, skill text, store text, due_at timestamptz, minutes integer, source text, state text, next_at timestamptz, result text, place integer)
language sql stable security definer set search_path to '' as $$
  select 'task:' || t.id, t.goal, t.steps, t.who, t.skill, t.store_code, t.due_at, t.minutes::integer, 'plan', t.state, t.next_at, t.result, t.place::integer from public.master_tasks t where t.state in ('open', 'waiting')
  union all select 'held:' || q.store_code, 'Decide ' || count(*) || case when count(*) = 1 then ' waiting order' else ' waiting orders' end, array['Telegram: type orders', 'Tap Send to Taager or Cancel under each'], 'owner', 'orders', q.store_code, min(q.created_at) + interval '6 hours', least(60, 1 + count(*))::integer, 'orders', 'open', null, null, 10
    from public.order_quality_queue q where q.status = 'waiting' group by q.store_code
  union all select 'messages:' || m.store_code, 'Answer ' || count(*) || case when count(*) = 1 then ' customer message' else ' customer messages' end, array['Telegram: type messages', 'Answer the customer, then tap Done'], 'owner', 'support', m.store_code, min(m.created_at) + interval '1 day', least(60, 3 * count(*))::integer, 'messages', 'open', null, null, 20
    from public.customer_messages m where m.done_at is null and m.case_id is null group by m.store_code
  union all select 'cases:' || c.store_code, 'Move ' || count(*) || case when count(*) = 1 then ' customer case' else ' customer cases' end || ' on', array['Telegram: type cases', 'Tap the next step under each'], 'owner', 'support', c.store_code, min(c.due_at), least(60, 4 * count(*))::integer, 'cases', 'open', null, null, 15
    from public.support_cases c where c.state <> 'closed' group by c.store_code
  union all select 'ask:' || a.id, 'Answer: ' || a.subject, array['Telegram: tap a button under the message'], 'owner', case when a.type ~ '^(ad_|order_check)' then 'ads' when a.type like 'social%' then 'social' when a.type = 'sync_change' then 'stock' else 'planner' end, a.store_code, a.expires_at, 1, 'owner_actions', 'open', null, null, 30
    from public.owner_actions a where a.choice is null and a.expires_at > p_now and a.type not in ('order_held', 'customer_message', 'hide_product', 'ordering_stop', 'mail_draft') and a.type not like 'case%'
  union all select 'problem:' || p.key, 'Problem: ' || replace(p.kind, '_', ' '), case when jsonb_typeof(p.detail->'steps') = 'array' then array(select jsonb_array_elements_text(p.detail->'steps')) else array['Open /admin, Home: it says what to do', 'Or tell Claude'] end, 'owner', 'watch', p.store_code, p.opened_at, 5, 'problems', 'open', null, null, 5
    from public.owner_channel_problems p where p.opened_at is not null and p.closed_at is null
  union all select 'build:' || r.id, 'Product build: ' || r.stage, case when r.status = 'awaiting_review' then array['/admin → Products: look at the new pages'] else '{}' end, case when r.status = 'awaiting_review' then 'owner' else 'skill:research' end, 'research', r.store_code, null, 15, 'builds', 'open', null, null, 60
    from public.brain_runs r where r.status in ('running', 'paused_budget', 'awaiting_review') $$;

-- ---- A3. One decision log: its own decisions, and the logs that exist, read in place ------------------------------------------------
create function public.master_decision_list(p_from timestamptz, p_to timestamptz default now(), p_store text default null)
returns table(id text, at timestamptz, by_whom text, skill text, kind text, store text, what text, why text, n integer, facts jsonb, undo text, undone_at timestamptz) language sql stable security definer set search_path to '' as $$
  select x.id, x.at, x.by_whom, x.skill, x.kind, x.store, x.what, x.why, x.n, x.facts, x.undo, x.undone_at from (
    select 'master:' || d.id as id, d.at, 'master' as by_whom, a.skill, d.kind, d.store_code as store, d.what, d.why, 1 as n, d.facts, a.undo, d.undone_at from public.master_decisions d join public.master_actions a on a.kind = d.kind
    union all select 'night:' || g.store_code || ':' || g.day || ':' || g.kind, g.at, 'night', 'pricing', k.kind, g.store_code,
        case g.kind when 'price_change' then g.n || ' prices moved' when 'offer' then g.n || ' offers switched on or off' else g.n || ' products left as they are' end, 'the nightly rules', g.n, jsonb_build_object('listings', g.refs), k.undo, null
      from (select l.store_code, l.day, l.kind, max(l.created_at) as at, count(*)::integer as n, case when l.kind = 'price_change' then to_jsonb((array_agg(distinct l.ref) filter (where l.ref ~ '^[0-9a-f-]{36}$'))[1:60]) end as refs
              from public.brain_autopilot_log l where l.day >= (p_from at time zone 'UTC')::date - 1 and l.created_at >= p_from and l.created_at < p_to and l.kind in ('price_change', 'offer', 'left_for_owner') group by 1, 2, 3) g
      join public.master_actions k on k.kind = case g.kind when 'price_change' then 'night_price' when 'offer' then 'night_offer' else 'night_left' end
    union all select 'owner:' || l.id, l.at, case when l.via = 'rule' then 'night' else 'owner' end, null, 'owner', l.store_code, l.what, case when l.via = 'rule' then 'your rule for waiting orders' else 'your press in ' || case l.via when 'admin' then '/admin' else 'Telegram' end end, 1, case when l.subject is null or l.what like 'Customer%' then '{}'::jsonb else jsonb_build_object('about', l.subject) end, 'the same place', null
      from public.owner_channel_log l where l.at >= p_from and l.at < p_to
    union all select 'ad:' || c.id, c.at, case when c.why is null then 'owner' else 'night' end, 'ads', case when c.kind in ('pause', 'stop') then 'ad_stop' else 'ad_raise' end, q.store_code, 'Ad: ' || replace(c.kind, '_', ' '), coalesce(c.why, 'your tap'), 1, jsonb_build_object('campaign', c.campaign_id, 'listings', jsonb_build_array(c.listing_id)), '/admin → Ads', null
      from public.ad_changes c left join public.ad_campaigns q on q.id = c.campaign_id where c.at >= p_from and c.at < p_to
    union all select 'switch:' || o.id, o.changed_at, 'owner', 'orders', 'open_store', o.store_code, case when o.enabled then 'Ordering switched on' else 'Ordering switched off' end, 'your press', 1, '{}', '/admin → Settings → Stores and ordering', null
      from public.ordering_switch_log o where o.changed_at >= p_from and o.changed_at < p_to
    union all select 'trust:' || t.id, t.at, 'night', 'pricing', 'night_offer', t.store_code, 'Offers of the kind "' || replace(t.offer_type, '_', ' ') || '": ' || coalesce(t.was, 'new') || ' → ' || t.now_is, coalesce(t.note, 'compared with what Taager charged'), 1, '{}', '/admin → Settings', null
      from public.taager_offer_trust_log t where t.at >= p_from and t.at < p_to
    union all select 'fact:' || f.id, f.changed_at, 'owner', 'finance', 'owner', f.store_code, 'Store fact changed: ' || replace(f.field, '_', ' '), 'your press', 1, '{}', '/admin → Settings', null
      from public.store_commerce_facts_log f where f.changed_at >= p_from and f.changed_at < p_to
    union all select 'shown:' || r.id, r.changed_at, 'owner', 'catalogue', 'owner', r.store_code, case when r.enabled then 'Store shown' else 'Store hidden' end, 'your press', 1, '{}', '/admin → Settings → Stores and ordering', null
      from public.catalog_release_log r where r.changed_at >= p_from and r.changed_at < p_to) x
  where p_store is null or x.store = p_store order by x.at desc $$;

-- What came of it: the same figures of as many days before and after. Under 200 views there is nothing to say.
create function public.master_results(p_store text, p_from date, p_to date, p_listings uuid[] default null) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('views', coalesce(sum(d.views), 0), 'carts', coalesce(sum(d.add_to_cart), 0), 'orders', coalesce(sum(d.orders), 0), 'delivered', coalesce(sum(d.delivered), 0), 'refused', coalesce(sum(d.refused), 0))
    from public.product_scorecard_daily d where d.store_code = p_store and d.day >= p_from and d.day < p_to and (p_listings is null or d.listing_id = any(p_listings)) $$;
create function public.master_outcomes_fill(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path to '' as $$
declare r record; d integer; v_day date; v_ids uuid[]; b jsonb; a jsonb; n integer := 0;
begin
  foreach d in array array[7, 14] loop
    for r in select x.* from public.master_decision_list(p_now - make_interval(days => d + 4), p_now - make_interval(days => d), null) x
              where x.store is not null and x.kind in ('night_price', 'night_offer', 'ad_stop', 'ad_raise', 'hide_sold_out', 'open_store', 'sync_rhythm') and not exists (select 1 from public.master_outcomes o where (o.decision, o.days) = (x.id, d)) loop
      v_day := (r.at at time zone 'UTC')::date;
      v_ids := case when jsonb_typeof(r.facts->'listings') = 'array' then (select array_agg(e::uuid) from jsonb_array_elements_text(r.facts->'listings') e where e ~ '^[0-9a-f-]{36}$') end;
      b := public.master_results(r.store, v_day - d, v_day, v_ids); a := public.master_results(r.store, v_day, v_day + d, v_ids);
      insert into public.master_outcomes(decision, days, at, before, after, words) values (r.id, d, p_now, b, a,
        case when (a->>'views')::integer < 200 or (b->>'views')::integer < 200 then format('Too early: %s views before, %s after.', b->>'views', a->>'views')
             else format('%s days before and after: views %s → %s, carts %s → %s, orders %s → %s, delivered %s → %s.', d, b->>'views', a->>'views', b->>'carts', a->>'carts', b->>'orders', a->>'orders', b->>'delivered', a->>'delivered') end) on conflict do nothing;
      n := n + 1;
    end loop;
  end loop;
  return n;
end $$;

-- Everything the Master does alone or proposes goes through these two: the level of the kind decides, and it is written down.
create function public.master_note(p_kind text, p_store text, p_what text, p_why text, p_facts jsonb default '{}', p_ref text default null, p_now timestamptz default now()) returns bigint language plpgsql security definer set search_path to '' as $$
declare v bigint;
begin
  if (select a.level from public.master_actions a where a.kind = p_kind and a.done_by = 'master') is distinct from 'alone' then raise exception 'not_alone: %', p_kind using errcode = '42501'; end if;
  insert into public.master_decisions(at, kind, store_code, what, why, facts, ref) values (p_now, p_kind, p_store, left(p_what, 300), left(p_why, 400), coalesce(p_facts, '{}'), p_ref) returning id into v; return v;
end $$;
create function public.master_stop_ad(p_campaign uuid, p_why text, p_now timestamptz default now()) returns boolean language plpgsql security definer set search_path to '' as $$
declare c record;
begin
  select a.store_code, a.listing_id, a.name into c from public.ad_campaigns a where a.id = p_campaign and a.state = 'on'; if not found then return false; end if;
  perform public.master_note('ad_stop', c.store_code, 'Ad stopped: ' || coalesce(c.name, 'no name'), p_why, jsonb_build_object('campaign', p_campaign, 'listings', jsonb_build_array(c.listing_id)), p_campaign::text, p_now);
  return public.ads_pause(p_campaign, left(p_why, 200), p_now);
end $$;
insert into public.owner_action_types(type, title, choices, valid, handler) values ('master_ask', 'The Master asks', '[{"key": "yes", "label": "Yes"}, {"key": "no", "label": "No"}]', interval '7 days', 'record');
create function public.master_propose(p_kind text, p_store text, p_subject text, p_lines text[], p_do jsonb, p_dedupe text) returns uuid language plpgsql security definer set search_path to '' as $$
begin
  if (select a.level from public.master_actions a where a.kind = p_kind and a.done_by = 'master') is distinct from 'tap' then raise exception 'not_a_proposal: %', p_kind using errcode = '42501'; end if;
  return public.owner_channel_ask('master_ask', p_store, p_subject, p_lines, jsonb_build_object('kind', p_kind, 'do', p_do), 'master:' || p_dedupe);
end $$;
create function public.master_task_put(p_ref text, p_goal text, p_steps text[], p_who text, p_skill text, p_store text, p_due timestamptz, p_minutes integer) returns bigint language sql security definer set search_path to '' as $$
  insert into public.master_tasks(ref, goal, steps, who, skill, store_code, due_at, minutes) values (p_ref, p_goal, p_steps, p_who, p_skill, p_store, p_due, p_minutes)
  on conflict (ref) do update set goal = excluded.goal, steps = excluded.steps, due_at = excluded.due_at, minutes = excluded.minutes returning id $$;

-- ---- the owner's answer: the only place where the Master gets more or less freedom. It belongs to the database owner, not to the Master. ------
create function public.master_tap_done() returns trigger language plpgsql security definer set search_path to '' as $$
declare d jsonb := new.payload->'do'; v_kind text := new.payload->>'kind';
begin
  if new.type <> 'master_ask' or new.choice is null or old.choice is not null then return new; end if;
  insert into public.master_decisions(at, kind, store_code, what, why, facts, ref) values (coalesce(new.decided_at, now()), v_kind, new.store_code, new.subject || ': ' || new.choice, 'your tap', jsonb_build_object('do', d), new.id::text);
  if new.choice = 'yes' and v_kind = 'more_freedom' then
    update public.master_actions a set level = 'alone', risen_at = now() where a.kind = d->>'kind' and a.may_rise and a.level = 'tap' and (a.back_until is null or a.back_until <= now()); end if;
  return new;
end $$;
create trigger master_tap_done after update of choice on public.owner_actions for each row execute function public.master_tap_done();
revoke all on function public.master_tap_done() from public, anon, authenticated, service_role;
-- After 30 accepted proposals in a row with none taken back it may ask for a kind of action; the tap above decides.
create function public.master_freedom_look(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path to '' as $$
declare r record; v integer := 0;
begin
  -- Counted from the owner's own answers, which the Master cannot write.
  for r in select a.kind, a.what, (select count(*) from public.owner_actions o where o.type = 'master_ask' and o.payload->>'kind' = a.kind and o.choice = 'yes' and o.decided_at > greatest(
               coalesce((select max(n.decided_at) from public.owner_actions n where n.type = 'master_ask' and n.payload->>'kind' = a.kind and n.choice = 'no'), '-infinity'),
               coalesce((select max(u.undone_at) from public.master_decisions u where u.kind = a.kind), '-infinity'))) as yes
             from public.master_actions a where a.may_rise and a.level = 'tap' and (a.back_until is null or a.back_until <= p_now) loop
    continue when r.yes < 30;
    perform public.master_propose('more_freedom', null, 'May I do this without asking?', array[r.what, '', r.yes || ' times you said yes, and nothing was taken back.', 'One fault and I ask again for 30 days.'], jsonb_build_object('kind', r.kind), 'freedom:' || r.kind || ':' || to_char(p_now, 'YYYY-MM')); v := v + 1;
  end loop; return v;
end $$;

-- ---- the clock: every five minutes, and with every store closed only every 30 (quiet mode) --------------------------------------------
create function public.master_tick(p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v jsonb := '{}'; v_day date := (p_now at time zone 'UTC')::date;
begin
  if (select c.ticked_at from public.master_clock c for update skip locked) > p_now - interval '4 minutes' then return '{"skipped": true}'; end if;
  update public.master_clock c set ticked_at = p_now, last_error = null where c.one;
  -- The night has the database for itself.
  if (p_now at time zone 'UTC')::time between time '03:12' and time '04:05' then return '{"night": true}'; end if;
  begin v := v || jsonb_build_object('renewed', public.master_state_renew(p_now)); exception when others then update public.master_clock c set last_error = left('state: ' || sqlerrm, 300) where c.one; end;
  if (select c.outcomes_on is distinct from v_day from public.master_clock c) and (p_now at time zone 'UTC')::time >= time '04:10' then
    update public.master_clock c set outcomes_on = v_day where c.one;
    begin v := v || jsonb_build_object('outcomes', public.master_outcomes_fill(p_now), 'freedom', public.master_freedom_look(p_now)); exception when others then update public.master_clock c set last_error = left('outcomes: ' || sqlerrm, 300) where c.one; end;
    delete from public.master_decisions d where d.at < p_now - interval '400 days'; delete from public.master_outcomes o where o.at < p_now - interval '400 days';
    delete from public.master_tasks t where t.state in ('done', 'dropped') and t.done_at < p_now - interval '90 days';
  end if;
  return v;
end $$;

-- ---- the owner's side: signed in, and he owns all stores -------------------------------------------------------------------------
create function public.owner_master(p_what text, p_args jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return case p_what when 'state' then public.business_state(p_args->>'store') when 'skills' then public.master_skill_list()
    when 'tasks' then (select coalesce(jsonb_agg(to_jsonb(t) order by t.place, t.due_at nulls last), '[]') from public.master_task_list() t)
    when 'decisions' then (select coalesce(jsonb_agg(to_jsonb(d) || jsonb_build_object('outcome', (select jsonb_object_agg(o.days, o.words) from public.master_outcomes o where o.decision = d.id)) order by d.at desc), '[]')
       from (select * from public.master_decision_list(now() - make_interval(days => least(90, greatest(1, coalesce((p_args->>'days')::integer, 7)))), now(), p_args->>'store') limit 200) d)
    else null end;
end $$;
create function public.owner_master_take_back(p_decision bigint, p_fault boolean, p_note text default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare d public.master_decisions;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.master_decisions x set undone_at = now(), undone_why = case when p_fault then 'fault' else 'other' end, undone_note = left(p_note, 300) where x.id = p_decision and x.undone_at is null returning * into d;
  if d.id is null then raise exception 'unknown_decision' using errcode = '22023'; end if;
  -- A fault sends the kind back to asking, for at least 30 days.
  if p_fault then update public.master_actions a set level = case when a.may_rise then 'tap' else a.level end, back_until = now() + interval '30 days' where a.kind = d.kind; end if;
  return jsonb_build_object('kind', d.kind, 'level', (select a.level from public.master_actions a where a.kind = d.kind), 'undo', (select a.undo from public.master_actions a where a.kind = d.kind));
end $$;
create function public.owner_master_task(p_task bigint, p_state text, p_result text default null, p_next timestamptz default null) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_state not in ('open', 'waiting', 'done', 'dropped') then raise exception 'bad_request' using errcode = '22023'; end if;
  update public.master_tasks t set state = p_state, result = coalesce(left(p_result, 400), t.result), next_at = p_next, done_at = case when p_state in ('done', 'dropped') then now() end where t.id = p_task; return found;
end $$;

-- ---- rights: closed to visitors; the Master's functions belong to the Master ------------------------------------------------------
grant create on schema public to master_agent;
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname as n from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'master\_%' or p.proname = 'business_state' or p.proname like 'owner\_master%') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.n like 'owner\_master%' then execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.n <> 'master_tap_done' then execute format('grant execute on function %s to service_role', f.sig); execute format('alter function %s owner to master_agent', f.sig); end if;
  end loop; end $$;
revoke create on schema public from master_agent;
select cron.schedule('yawmiyati-master', '*/5 * * * *', $$select public.master_tick() where not public.quiet_skip('master', 5);$$);
