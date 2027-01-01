-- The Master Agent, part C (owner, 1 Jan 2027, session M7; docs/handoff/MASTER-AGENT.md): what it knows, what it learns every night, the research it asks for, and one honest sentence a week.
--   Knowledge is short and dated. An entry that was refuted or is too old is marked and never used.
--   A lesson carries its number of cases. Under 200 looks at a product or 30 orders of a store it says "too early" and nothing else.
--   Days of made-up traffic (master_not_real) and orders placed in a test window are never learned from.
--   A research file is information: it is checked against a fixed form, its texts are kept as texts, and nothing in it is carried out.
-- Taken back by docs/handoff/undo/master-learns-undo.sql.
create table public.master_rules (
  rule text primary key check (rule ~ '^[a-z_]{3,30}$'), what text not null, value integer not null, low integer not null, high integer not null, changed_at timestamptz not null default now(), check (value between low and high)
);
insert into public.master_rules(rule, what, value, low, high) values
 ('views_enough', 'Looks at a product before it says anything about it', 200, 200, 1000), ('orders_enough', 'Orders of a store before it says anything about them', 30, 30, 300),
 ('lesson_days', 'Days a lesson looks back, and holds', 30, 14, 90), ('searches_enough', 'The same search without a result before it counts', 3, 3, 30),
 ('answers_enough', 'Your answers of one kind before it learns from them', 10, 10, 50), ('today_most', 'Tasks it puts on one day', 6, 3, 10);
create table public.master_not_real (store_code text not null references public.stores(code), day date not null, why text not null, primary key (store_code, day));
insert into public.master_not_real(store_code, day, why) values ('sa', '2027-01-01', 'made-up visits of a rehearsal (SESSION-M9)'), ('om', '2027-01-01', 'made-up visits of a rehearsal (SESSION-M9)');
create table public.master_knowledge (
  id bigint generated always as identity primary key, key text not null check (length(key) <= 120), skill text not null references public.master_skills(skill), store_code text references public.stores(code), listing_id uuid,
  says text not null check (length(says) between 5 and 400), code text, cases integer check (cases >= 0), sure text not null check (sure in ('proven', 'likely', 'too_early')), source text not null check (length(source) between 2 and 200),
  seen_on date not null, holds_until date, state text not null default 'holds' check (state in ('holds', 'old', 'refuted')), lesson boolean not null default false, ended_at timestamptz
);
create unique index master_knowledge_one on public.master_knowledge(key) where state = 'holds';
create table public.master_research (
  id bigint generated always as identity primary key, kind text not null default 'form' check (kind in ('form', 'comparison')), skill text not null references public.master_skills(skill), question text not null check (length(question) between 10 and 300),
  why text not null check (length(why) between 5 and 300), look text not null check (length(look) between 3 and 300), prompt text not null check (length(prompt) between 20 and 4000),
  -- The form of the answer: [{"name": "price", "type": "number", "must": true}]. Types: text, number, date, link, yes_no.
  form jsonb not null default '[]' check (jsonb_typeof(form) = 'array' and jsonb_array_length(form) <= 12), needed_by date, opens_on date, task_ref text,
  state text not null default 'planned' check (state in ('planned', 'open', 'answered', 'closed')), slot smallint check (slot in (1, 2)), opened_at timestamptz, answered_at timestamptz, rows integer, answer jsonb check (length(answer::text) <= 400000), result jsonb,
  check ((state = 'open') = (slot is not null))
);
create unique index master_research_two on public.master_research(slot) where slot is not null;   -- never more than two open
create table public.master_questions (id bigint generated always as identity primary key, at timestamptz not null default now(), via text not null check (via in ('telegram', 'admin')), words text not null check (length(words) <= 160), topic text, known boolean not null);
create table public.master_week (week date primary key, says text not null, wants text, made_at timestamptz not null default now());
alter table public.master_clock add column learned_on date;
do $$ declare t text; begin foreach t in array array['master_rules', 'master_not_real', 'master_knowledge', 'master_research', 'master_questions', 'master_week'] loop
  execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from public, anon, authenticated, service_role', t); end loop; end $$;
grant select on public.master_rules, public.master_not_real, public.product_rank to master_agent;
grant select, insert, update, delete on public.master_knowledge, public.master_research, public.master_questions, public.master_week to master_agent;

-- What the handoff documents have really proven. No figure of Taager's, no limit.
insert into public.master_knowledge(key, skill, store_code, says, sure, source, seen_on, holds_until) values
 ('taager:no_api', 'stock', null, 'Taager has no API. Its catalogue reaches us only through your Chrome bookmarks.', 'proven', 'CLAUDE.md, section 1', '2026-12-10', null),
 ('taager:rewrites', 'catalogue', null, 'Taager rewrites products under the same number: new text, new photos, sometimes a newer model. After a sync, pages whose photos all changed must be read again.', 'proven', 'PAGE-FIGURES.md', '2026-12-30', null),
 ('taager:bookmark15', 'stock', null, 'The sync bookmark of version 15 has never met the real Taager. Its first run is the proof.', 'proven', 'SESSION-M3.md, section 5', '2027-01-01', null),
 ('taager:offers', 'pricing', null, 'Only offers that Taager itself lists are shown, plus our free delivery. Nobody has yet seen Taager charge one of them: the first test orders prove it.', 'proven', 'TAAGER-ONLY-OFFERS-2027-01-02.md', '2026-12-29', null),
 ('taager:second_phone', 'orders', null, 'Whether Taager shows the second phone number of an order is not known. The first real test order must look at it.', 'likely', 'G1-RUN-SHEET-UAE.md', '2026-12-30', null),
 ('build:one_store', 'research', null, 'Bulk work goes one store at a time. Five at once timed the database out.', 'proven', 'CLAUDE.md, section 3', '2026-12-10', null),
 ('night:alone', 'watch', null, 'Nothing heavy runs beside the nightly work: every read then takes twice as long.', 'proven', 'SESSION-38.md', '2026-12-31', null),
 ('limits:cloudflare', 'watch', null, 'The free Cloudflare plan ends at 100,000 requests a day, which is about 1,300 to 1,500 visitors with five pages each.', 'proven', 'SESSION-K.md', '2027-01-01', null),
 ('limits:backup', 'watch', null, 'A whole backup uses about 230 MB of the 5 GB a month. One a day at most.', 'proven', 'SESSION-K.md', '2027-01-01', null),
 ('orders:call', 'orders', null, 'Taager calls every customer before it ships. An order is money only when it is delivered.', 'proven', 'CLAUDE.md, section 1', '2026-12-10', null),
 ('orders:connection', 'customers', null, 'Many honest people share one internet connection. A shared connection alone never refuses an order.', 'proven', 'ORDER-SAFETY-2026-12-27.md', '2026-12-30', null),
 ('prices:comparison', 'pricing', null, 'A comparison with another shop counts for 30 days.', 'proven', 'SESSION-M2.md', '2027-01-01', null),
 ('prices:similar', 'pricing', 'sa', 'Similar stores (other Taager sellers) are watched in Saudi Arabia only. They are never proof that a price is good.', 'proven', 'SESSION-M2.md', '2027-01-01', null),
 ('speed:picture', 'search', null, 'The main picture shows within 2.5 seconds on a phone.', 'proven', 'SESSION-L.md', '2027-01-01', '2027-04-01'),
 ('pages:slow_line', 'analytics', null, 'What jumps on a page shows only on a slow line and while scrolling.', 'proven', 'SESSION-M10.md', '2027-01-01', null),
 ('apps:storage', 'ads', null, 'Inside TikTok, Snapchat and Instagram some phones refuse storage. The ad''s name and the order number then travel with the tab.', 'proven', 'SESSION-M9.md', '2027-01-01', null),
 ('ads:delivered', 'ads', null, 'An ad is judged by our own delivered orders, never by looks or clicks.', 'proven', 'CLAUDE.md, section 3', '2026-12-28', null),
 ('search:closed', 'search', null, 'The store is closed to search engines until you open it. No visitor can come from Google before that.', 'proven', 'SEARCH-OPENING-DAY.md', '2027-01-01', null),
 ('egypt:fee', 'pricing', 'eg', 'Egypt has one delivery fee for the whole country.', 'proven', 'OFFERS-SYSTEM.md', '2026-12-26', null),
 ('quiet:first', 'customers', null, 'In a quiet opening every order of a phone without a delivered order waits for your tap.', 'proven', 'QUIET-OPENING.md', '2027-01-01', null);
insert into public.master_research(kind, skill, question, why, look, prompt, needed_by, opens_on, task_ref) values
 ('comparison', 'pricing', 'What do other shops charge today for our first products in Saudi Arabia?', 'The comparisons of 1 January count for 30 days. Without new ones the first price alignment has nothing to compare with.', 'Noon, Amazon.sa, and similar stores of other Taager sellers',
  'For each product in the list below find the same item (same model, same size, same number of pieces) at a real shop that delivers inside Saudi Arabia. Give the price and the delivery fee in riyals, the link, the name of the shop and today''s date. Say "sure": "high" only if the pictures and the data show the same item, "medium" if one detail is missing. Leave a product out if you find nothing. Do not guess a price. Answer only with one JSON file in this form: {"real": [{"store": "sa", "sku": "...", "url": "https://...", "shop": "...", "price": "0.00", "delivery": "0.00", "date": "2027-01-31", "sure": "high"}], "similar": [{"store": "sa", "sku": "...", "url": "https://...", "shop": "...", "price": "0.00", "delivery": "0.00", "date": "2027-01-31", "same": "yes"}]}. "similar" is only for small stores that sell the same supplier''s goods.',
  '2027-01-30', '2027-01-20', 'research:comparison');

-- ---- writing down ------------------------------------------------------------------------------------------------------------------
create function public.master_rule(p_rule text) returns integer language sql stable security definer set search_path to '' as $$ select r.value from public.master_rules r where r.rule = p_rule $$;
-- The same finding keeps its entry and its number grows; another finding for the same question marks the old one as refuted.
create function public.master_learned(p_key text, p_skill text, p_store text, p_listing uuid, p_says text, p_code text, p_cases integer, p_sure text, p_source text, p_now timestamptz) returns void language plpgsql security definer set search_path to '' as $$
declare k public.master_knowledge;
begin
  select * into k from public.master_knowledge x where x.key = p_key and x.state = 'holds' for update;
  if k.id is not null and k.code is not distinct from p_code then
    update public.master_knowledge x set says = left(p_says, 400), cases = p_cases, sure = p_sure, seen_on = (p_now at time zone 'UTC')::date, holds_until = (p_now at time zone 'UTC')::date + public.master_rule('lesson_days') where x.id = k.id; return;
  end if;
  if k.id is not null then update public.master_knowledge x set state = 'refuted', ended_at = p_now where x.id = k.id; end if;
  insert into public.master_knowledge(key, skill, store_code, listing_id, says, code, cases, sure, source, seen_on, holds_until, lesson)
  values (p_key, p_skill, p_store, p_listing, left(p_says, 400), p_code, p_cases, p_sure, p_source, (p_now at time zone 'UTC')::date, (p_now at time zone 'UTC')::date + public.master_rule('lesson_days'), true);
end $$;

-- ---- every night, after the stores' own night ------------------------------------------------------------------------------------------
create function public.master_learn(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path to '' as $$
declare s record; r record; v_days integer := public.master_rule('lesson_days'); v_views integer := public.master_rule('views_enough'); v_orders integer := public.master_rule('orders_enough'); v_today date := (p_now at time zone 'UTC')::date; v_from date := v_today - v_days; n integer := 0; v_n integer; v_looks integer; o record;
begin
  update public.master_knowledge k set state = 'old', ended_at = p_now where k.state = 'holds' and k.holds_until < v_today;
  for s in select x.code from public.stores x order by x.code loop
    -- Orders of customers only: never one placed in a test window, never one of a day of made-up traffic.
    select count(*) as placed, count(*) filter (where t.status in ('delivered', 'refused', 'returned', 'unreachable', 'cancelled')) as ended, count(*) filter (where t.status = 'delivered') as delivered, count(*) filter (where t.status = 'refused') as refused, count(*) filter (where t.status = 'unreachable') as missed,
           round((extract(epoch from percentile_cont(0.5) within group (order by t.delivered_at - q.created_at)) / 86400)::numeric, 1) as days into o
      from public.store_orders q left join public.order_tracking t on (t.store_code, t.woo_order_id) = (q.store_code, q.connector_order_id)
     where q.store_code = s.code and q.status <> 'refused' and q.created_at >= v_from and not exists (select 1 from public.launch_windows w where w.store_code = q.store_code and q.created_at between w.opened_at and coalesce(w.closed_at, w.ends_at))
       and not exists (select 1 from public.master_not_real x where (x.store_code, x.day) = (q.store_code, (q.created_at at time zone 'UTC')::date));
    select coalesce(sum(d.views), 0) into v_looks from public.product_scorecard_daily d where d.store_code = s.code and d.day >= v_from and not exists (select 1 from public.master_not_real x where (x.store_code, x.day) = (d.store_code, d.day));
    if o.placed < v_orders then
      perform public.master_learned('orders:' || s.code, 'orders', s.code, null, format('Too early: %s orders and %s looks at products in %s days. It takes %s orders before this says anything.', o.placed, v_looks, v_days, v_orders), 'too_early', o.placed::integer, 'too_early', 'orders and product figures', p_now);
    elsif o.ended >= v_orders then
      perform public.master_learned('orders:' || s.code, 'orders', s.code, null, format('Of %s finished orders %s%% were delivered, %s%% refused at the door, %s%% never answered the call. Half of the delivered ones arrived within %s days.', o.ended, round(100.0 * o.delivered / o.ended), round(100.0 * o.refused / o.ended), round(100.0 * o.missed / o.ended), coalesce(o.days::text, '?')),
        case when o.delivered * 2 >= o.ended then 'most_delivered' else 'most_lost' end, o.ended::integer, 'proven', 'orders and their state at Taager', p_now);
    else perform public.master_learned('orders:' || s.code, 'orders', s.code, null, format('%s orders, but only %s have ended. Too early to say how many are delivered.', o.placed, o.ended), 'too_early_ended', o.ended::integer, 'too_early', 'orders and their state at Taager', p_now); end if;
    n := n + 1;
    -- Products with enough looks: does anybody put them into the cart?
    for r in select d.listing_id, sum(d.views)::integer as views, sum(d.add_to_cart)::integer as carts, coalesce(max(b.page->>'title'), 'a product') as title from public.product_scorecard_daily d join public.brain_listings b on (b.store_code, b.listing_id) = (d.store_code, d.listing_id)
              where d.store_code = s.code and d.day >= v_from and not exists (select 1 from public.master_not_real x where (x.store_code, x.day) = (d.store_code, d.day)) group by d.listing_id having sum(d.views) >= v_views order by sum(d.views) desc limit 30 loop
      v_n := round(1000.0 * r.carts / r.views);
      perform public.master_learned('product:' || s.code || ':' || r.listing_id, 'ranking', s.code, r.listing_id, format('"%s": %s looks, %s carts.%s', left(r.title, 120), r.views, r.carts, case when v_n < 5 then ' People look and leave: price, picture or page.' when v_n >= 50 then ' It sells when it is seen.' else '' end),
        case when v_n < 5 then 'looks_only' when v_n >= 50 then 'sells' else 'usual' end, r.views, 'likely', 'product figures', p_now); n := n + 1;
    end loop;
    -- Searches that found nothing.
    for r in select lower(btrim(g.query)) as q, sum(g.searches)::integer as times from public.search_gaps_daily g where g.store_code = s.code and g.day >= v_from and g.query !~ '[0-9]{6}|@' and not exists (select 1 from public.master_not_real x where (x.store_code, x.day) = (g.store_code, g.day)) group by 1 having sum(g.searches) >= public.master_rule('searches_enough') order by 2 desc limit 10 loop
      perform public.master_learned(left('search:' || s.code || ':' || r.q, 120), 'search', s.code, null, format('Searched %s times and not found: "%s".', r.times, left(r.q, 80)), 'gap', r.times, 'likely', 'searches', p_now); n := n + 1;
    end loop;
    -- Taager's own changes.
    select count(*) filter (where c.kind in ('cost_up', 'minimum_up')) as up, count(*) filter (where c.kind in ('cost_down', 'minimum_down')) as down, count(*) filter (where c.kind in ('out_of_stock', 'gone')) as out_of, count(*) as all_of into r from public.taager_changes c where c.market = s.code and c.at >= p_now - make_interval(days => v_days);
    if r.all_of > 0 then perform public.master_learned('taager:' || s.code, 'stock', s.code, null, format('Taager changed %s things in %s days: %s prices up, %s down, %s products gone or sold out.', r.all_of, v_days, r.up, r.down, r.out_of), 'changes', r.all_of::integer, 'proven', 'Taager''s changes', p_now); n := n + 1; end if;
    -- What customers ask the helper, already without names and numbers.
    for r in select a.words, sum(a.times)::integer as times from public.helper_asked a where a.store_code = s.code and a.week >= v_from and a.words !~ '[0-9]{6}|@' group by a.words having sum(a.times) >= public.master_rule('searches_enough') order by 2 desc limit 5 loop
      perform public.master_learned(left('asked:' || s.code || ':' || r.words, 120), 'support', s.code, null, format('Asked %s times: "%s".', r.times, left(r.words, 120)), 'asked', r.times, 'likely', 'questions to the helper', p_now); n := n + 1;
    end loop;
    -- Where orders come from, once there are enough.
    if o.placed >= v_orders then for r in select d.source, sum(d.orders)::integer as orders, sum(d.visits)::integer as visits from public.source_scorecard_daily d where d.store_code = s.code and d.day >= v_from and not exists (select 1 from public.master_not_real x where (x.store_code, x.day) = (d.store_code, d.day)) group by d.source having sum(d.orders) >= 5 order by 2 desc limit 5 loop
      perform public.master_learned(left('source:' || s.code || ':' || r.source, 120), 'analytics', s.code, null, format('%s orders came from %s, out of %s visits.', r.orders, r.source, r.visits), 'source', r.orders, 'likely', 'sources of orders', p_now); n := n + 1; end loop; end if;
    -- Ads, by delivered orders only.
    select coalesce(sum(a.spent_usd), 0) as usd, count(distinct c.id) as ads into r from public.ad_results a join public.ad_campaigns c on c.id = a.campaign_id where c.store_code = s.code and a.day >= v_from;
    if r.ads > 0 then perform public.master_learned('ads:' || s.code, 'ads', s.code, null, case when o.delivered < v_orders then format('Too early: %s ads cost $%s, and %s orders of this store were delivered.', r.ads, r.usd, o.delivered) else format('%s ads cost $%s in %s days; %s orders of this store were delivered.', r.ads, r.usd, v_days, o.delivered) end,
      case when o.delivered < v_orders then 'too_early' else 'counted' end, o.delivered::integer, case when o.delivered < v_orders then 'too_early' else 'likely' end, 'ads and delivered orders', p_now); n := n + 1; end if;
  end loop;
  select count(*) into v_n from public.social_posts p where p.created_at >= p_now - make_interval(days => v_days) and p.state = 'approved';
  if v_n > 0 then perform public.master_learned('posts', 'social', null, null, format('%s posts got your yes in %s days.', v_n, v_days), 'posts', v_n, 'proven', 'posts', p_now); n := n + 1; end if;
  -- The owner's yes and no.
  for r in select coalesce(case when a.type = 'master_ask' then a.payload->>'kind' end, a.type) as kind, max(t.title) as title, count(*)::integer as n, count(*) filter (where a.choice in ('no', 'cancelled'))::integer as no from public.owner_actions a join public.owner_action_types t on t.type = a.type
            where a.choice is not null and a.decided_at >= p_now - interval '90 days' group by 1 having count(*) >= public.master_rule('answers_enough') loop
    perform public.master_learned('yes_no:' || r.kind, 'planner', null, null, format('%s (%s): you said no %s of %s times.', r.title, replace(r.kind, '_', ' '), r.no, r.n), case when r.no * 2 > r.n then 'mostly_no' else 'mostly_yes' end, r.n, 'proven', 'your answers', p_now); n := n + 1;
  end loop;
  delete from public.master_knowledge k where k.state <> 'holds' and k.ended_at < p_now - interval '180 days'; delete from public.master_questions q where q.at < p_now - interval '90 days';
  return n;
end $$;

-- ---- research: at most two open, always with a fixed form ------------------------------------------------------------------------------
create function public.master_research_open(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path to '' as $$
declare r record; v_slot smallint; n integer := 0;
begin
  for r in select * from public.master_research x where x.state = 'planned' and (x.opens_on is null or x.opens_on <= (p_now at time zone 'Asia/Beirut')::date) order by x.needed_by nulls last, x.id loop
    select g into v_slot from generate_series(1, 2) g where not exists (select 1 from public.master_research y where y.slot = g) order by g limit 1;
    exit when v_slot is null;
    update public.master_research x set state = 'open', slot = v_slot, opened_at = p_now where x.id = r.id;
    perform public.master_task_put('research:' || r.id, 'Research: ' || left(r.question, 180), array['/admin → Settings → The Master → Research → Copy the prompt', 'Paste it into Duet or a Claude chat', 'Save the answer as a file and hand it in at the same place'], 'owner', r.skill, null, (r.needed_by + time '18:00') at time zone 'Asia/Beirut', 30);
    n := n + 1;
  end loop; return n;
end $$;
-- The Master asks; your tap opens it (master_tap_done).
create function public.master_research_ask(p_skill text, p_question text, p_why text, p_look text, p_prompt text, p_form jsonb, p_needed date, p_task text default null) returns uuid language plpgsql security definer set search_path to '' as $$
declare v_do jsonb := jsonb_build_object('skill', p_skill, 'question', p_question, 'why', p_why, 'look', p_look, 'prompt', p_prompt, 'form', p_form, 'needed', p_needed, 'task', p_task);
begin
  if (select count(*) from public.master_research r where r.state = 'open') >= 2 then return null; end if;
  if jsonb_typeof(p_form) is distinct from 'array' or jsonb_array_length(p_form) = 0 or exists (select 1 from jsonb_array_elements(p_form) f where coalesce(f->>'name', '') !~ '^[a-z_]{1,30}$' or coalesce(f->>'type', '') not in ('text', 'number', 'date', 'link', 'yes_no')) then raise exception 'form' using errcode = '22023'; end if;
  if (select a.level from public.master_actions a where a.kind = 'ask_research') = 'alone' then
    insert into public.master_research(skill, question, why, look, prompt, form, needed_by, task_ref) values (p_skill, p_question, p_why, p_look, p_prompt, p_form, p_needed, p_task); perform public.master_research_open(); return null; end if;
  return public.master_propose('ask_research', null, 'May I ask you for a research?', array[p_question, 'Why: ' || p_why, 'Where: ' || p_look, 'About 30 minutes of your time.'], v_do, 'research:' || md5(p_question));
end $$;
-- Checked against the form, row by row. Nothing but the named fields, and every text stays a text.
create function public.master_form_check(p_form jsonb, p_file jsonb) returns text language plpgsql immutable security definer set search_path to '' as $$
declare r record; f jsonb; v text; k text;
begin
  if jsonb_typeof(p_file->'rows') is distinct from 'array' or (select count(*) from jsonb_object_keys(p_file)) <> 1 then return 'The file must hold one list with the name "rows".'; end if;
  if jsonb_array_length(p_file->'rows') not between 1 and 1000 then return 'The list must hold between 1 and 1,000 rows.'; end if;
  for r in select x.v, x.n from jsonb_array_elements(p_file->'rows') with ordinality x(v, n) loop
    if jsonb_typeof(r.v) <> 'object' then return format('Row %s is not a row.', r.n); end if;
    for k in select jsonb_object_keys(r.v) loop if not exists (select 1 from jsonb_array_elements(p_form) x where x->>'name' = k) then return format('Row %s has a field the form does not know.', r.n); end if; end loop;
    for f in select * from jsonb_array_elements(p_form) loop
      v := btrim(coalesce(r.v->>(f->>'name'), ''));
      if jsonb_typeof(r.v->(f->>'name')) in ('object', 'array') then return format('Row %s, %s: must be one value.', r.n, f->>'name'); end if;
      if v = '' then if coalesce((f->>'must')::boolean, false) then return format('Row %s: %s is missing.', r.n, f->>'name'); end if; continue; end if;
      if length(v) > 300 or (f->>'type' = 'number' and v !~ '^-?\d{1,12}(\.\d{1,4})?$') or (f->>'type' = 'date' and v !~ '^\d{4}-(0\d|1[0-2])-([0-2]\d|3[01])$') or (f->>'type' = 'link' and v !~ '^https://[^ <>"]+$') or (f->>'type' = 'yes_no' and v not in ('yes', 'no')) then return format('Row %s, %s: not a %s.', r.n, f->>'name', case f->>'type' when 'yes_no' then '"yes" or "no"' else f->>'type' end); end if;
    end loop; end loop;
  return null;
end $$;
create function public.owner_master_research(p_id bigint default null, p_file jsonb default null, p_save boolean default false) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r public.master_research; v jsonb; v_wrong text;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is null then return (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'state', x.state, 'question', x.question, 'why', x.why, 'look', x.look, 'needed_by', x.needed_by, 'opens_on', x.opens_on, 'answered_at', x.answered_at, 'rows', x.rows, 'result', x.result, 'form', x.form,
      'prompt', case when x.state = 'open' then x.prompt || case x.kind when 'comparison' then E'\n\nThe products:\n' || coalesce((select string_agg(l.line, E'\n') from (select '- sku ' || b.sku || ': ' || (b.page->>'title') as line from public.product_rank k join public.brain_listings b on (b.store_code, b.listing_id) = (k.store_code, k.listing_id) where k.store_code = 'sa' and b.paused is null order by k.place limit 40) l), '')
         else E'\n\nAnswer only with one JSON file: {"rows": [{' || (select string_agg('"' || (f->>'name') || '": "' || (f->>'type') || case when coalesce((f->>'must')::boolean, false) then '' else ', may be empty' end || '"', ', ') from jsonb_array_elements(x.form) f) || '}]}' end end) order by (x.state = 'open') desc, x.opens_on nulls first, x.id desc), '[]') from public.master_research x); end if;
  select * into r from public.master_research x where x.id = p_id for update; if r.id is null or r.state <> 'open' then raise exception 'not_open' using errcode = '22023'; end if;
  if p_file is null then  -- closed without an answer
    update public.master_research x set state = 'closed', slot = null, answered_at = now() where x.id = r.id; update public.master_tasks t set state = 'dropped', done_at = now() where t.ref = 'research:' || r.id; return jsonb_build_object('closed', true); end if;
  -- The import also knows a part "rules" that moves a limit. A research never may: only rows of prices pass here.
  if r.kind = 'comparison' and (jsonb_typeof(p_file) <> 'object' or exists (select 1 from jsonb_object_keys(p_file) k where k not in ('real', 'similar'))) then v_wrong := 'The file may hold only the lists "real" and "similar".';
  elsif r.kind = 'comparison' then v := public.owner_comparisons_import(p_file, p_save); v_wrong := case when (v->>'real')::integer + (v->>'similar')::integer = 0 then 'Not one row of this file can be used.' end;
  else v_wrong := public.master_form_check(r.form, p_file); v := jsonb_build_object('rows', case when v_wrong is null then jsonb_array_length(p_file->'rows') end); end if;
  if v_wrong is not null then return jsonb_build_object('saved', false, 'wrong', v_wrong, 'result', v); end if;
  if p_save then
    update public.master_research x set state = 'answered', slot = null, answered_at = now(), rows = coalesce((v->>'rows')::integer, (v->>'real')::integer + (v->>'similar')::integer), result = v, answer = case when r.kind = 'form' then p_file end where x.id = r.id;
    perform public.master_learned('research:' || r.id, r.skill, null, null, format('Your research "%s": %s rows, filed.', left(r.question, 200), coalesce((v->>'rows')::integer, (v->>'real')::integer + (v->>'similar')::integer)), 'answered', coalesce((v->>'rows')::integer, (v->>'real')::integer + (v->>'similar')::integer), 'likely', 'your research of ' || current_date, now());
    update public.master_tasks t set state = 'done', done_at = now(), result = 'answered' where t.ref = 'research:' || r.id;
    -- What waited for it goes on.
    update public.master_tasks t set state = 'open', next_at = now(), result = 'The research is here.' where t.ref = r.task_ref and t.state = 'waiting';
    -- Comparisons end after 30 days: the next one is planned at once.
    if r.kind = 'comparison' then insert into public.master_research(kind, skill, question, why, look, prompt, needed_by, opens_on, task_ref) values (r.kind, r.skill, r.question, 'A comparison counts for 30 days. The last ones are of ' || to_char(now(), 'FMDD Month') || '.', r.look, r.prompt, current_date + 30, current_date + 21, r.task_ref); end if;
  end if;
  return jsonb_build_object('saved', p_save, 'result', v);
end $$;

-- ---- one honest sentence a week ---------------------------------------------------------------------------------------------------------
create function public.master_week_make(p_now timestamptz default now()) returns text language plpgsql security definer set search_path to '' as $$
declare v_week date := date_trunc('week', p_now at time zone 'UTC')::date; f timestamptz := p_now - interval '7 days'; v_n integer; v_m integer; v_top text; v_says text; v_wants text; v_rule integer;
begin
  if exists (select 1 from public.master_week w where w.week = v_week) then return null; end if;
  select count(*), string_agg(distinct a.what, ', ') into v_n, v_top from public.master_decisions d join public.master_actions a on a.kind = d.kind where d.undone_at >= f and d.undone_why = 'fault';
  if v_n > 0 then v_says := format('I was wrong %s time(s) this week, and you took it back: %s.', v_n, v_top); v_wants := 'I ask again before I do that, for 30 days.'; end if;
  if v_says is null then
    select count(*) filter (where not q.known), count(*) into v_n, v_m from public.master_questions q where q.at >= f;
    if v_n >= 3 then v_says := format('I did not know the answer to %s of your %s questions this week.', v_n, v_m); v_wants := 'Show Claude this list, so that I learn the answers: /admin → Settings → The Master.'; end if; end if;
  if v_says is null then
    select count(*) into v_n from public.master_tasks t where t.who = 'owner' and t.state = 'open' and t.due_at < p_now - interval '1 day'; select r.value into v_rule from public.master_rules r where r.rule = 'today_most';
    if v_n >= 3 then v_says := format('%s tasks on your list are late. I put too much on your days.', v_n); v_wants := 'Fewer tasks a day.';
      if v_rule > 3 then perform public.master_propose('own_rule', null, 'May I change one of my rules?', array['Tasks I put on one day: ' || v_rule || ' → ' || (v_rule - 1), '', 'Why: ' || v_says], jsonb_build_object('rule', 'today_most', 'value', v_rule - 1), 'rule:today_most:' || v_week); end if; end if; end if;
  if v_says is null then
    select count(*) into v_n from public.brain_health h where h.trigger = 'schedule' and h.checked_at >= f and not h.ok;
    if v_n > 0 then v_says := format('%s store nights ended with a red check this week, and I could only report them.', v_n); v_wants := 'A session must look at the cause; I cannot repair code.'; end if; end if;
  if v_says is null then
    select count(*) into v_n from public.master_knowledge k where k.state = 'holds' and k.sure = 'too_early';
    v_says := case when v_n > 0 then format('I learned little this week: for %s questions there are too few visits or orders, so I said "too early" and guessed nothing.', v_n) else 'Nothing I did was taken back this week, and I found no fault of mine. That can also mean that I did too little.' end;
    v_wants := 'Nothing to change.'; end if;
  insert into public.master_week(week, says, wants, made_at) values (v_week, v_says, v_wants, p_now); return v_says;
end $$;

-- ---- the tap carries out a change of its own rules and opens a research; the clock learns once a night --------------------------------------
create or replace function public.master_tap_done() returns trigger language plpgsql security definer set search_path to '' as $$
declare d jsonb := new.payload->'do'; v_kind text := new.payload->>'kind'; v_was integer;
begin
  if new.type <> 'master_ask' or new.choice is null or old.choice is not null then return new; end if;
  if new.choice = 'yes' and v_kind = 'own_rule' then
    select r.value into v_was from public.master_rules r where r.rule = d->>'rule'; d := d || jsonb_build_object('was', v_was);
    update public.master_rules r set value = (d->>'value')::integer, changed_at = now() where r.rule = d->>'rule' and (d->>'value')::integer between r.low and r.high; end if;
  insert into public.master_decisions(at, kind, store_code, what, why, facts, ref) values (coalesce(new.decided_at, now()), v_kind, new.store_code, new.subject || ': ' || new.choice, 'your tap', jsonb_build_object('do', d), new.id::text);
  if new.choice = 'yes' and v_kind = 'more_freedom' then
    update public.master_actions a set level = 'alone', risen_at = now() where a.kind = d->>'kind' and a.may_rise and a.level = 'tap' and (a.back_until is null or a.back_until <= now()); end if;
  if new.choice = 'yes' and v_kind = 'ask_research' and d ? 'question' then
    insert into public.master_research(skill, question, why, look, prompt, form, needed_by, task_ref) values (d->>'skill', d->>'question', d->>'why', d->>'look', d->>'prompt', d->'form', (d->>'needed')::date, d->>'task');
    perform public.master_research_open(); end if;
  return new;
end $$;
create or replace function public.master_tick(p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v jsonb := '{}'; v_day date := (p_now at time zone 'UTC')::date; c public.master_clock;
begin
  select * into c from public.master_clock x for update skip locked;
  if c.one is null or c.ticked_at > p_now - interval '4 minutes' then return '{"skipped": true}'; end if;
  update public.master_clock x set ticked_at = p_now, last_error = null where x.one;
  -- The night has the database for itself.
  if (p_now at time zone 'UTC')::time between time '03:12' and time '04:05' then return '{"night": true}'; end if;
  begin v := v || jsonb_build_object('renewed', public.master_state_renew(p_now)); exception when others then update public.master_clock x set last_error = left('state: ' || sqlerrm, 300) where x.one; end;
  if c.outcomes_on is distinct from v_day and (p_now at time zone 'UTC')::time >= time '04:10' then
    update public.master_clock x set outcomes_on = v_day where x.one;
    begin v := v || jsonb_build_object('outcomes', public.master_outcomes_fill(p_now), 'freedom', public.master_freedom_look(p_now)); exception when others then update public.master_clock x set last_error = left('outcomes: ' || sqlerrm, 300) where x.one; end;
    begin v := v || jsonb_build_object('learned', public.master_learn(p_now), 'research', public.master_research_open(p_now)); update public.master_clock x set learned_on = v_day where x.one; exception when others then update public.master_clock x set last_error = left('learn: ' || sqlerrm, 300) where x.one; end;
    if extract(isodow from p_now at time zone 'UTC') = 1 then begin perform public.master_week_make(p_now); exception when others then update public.master_clock x set last_error = left('week: ' || sqlerrm, 300) where x.one; end; end if;
    delete from public.master_decisions d where d.at < p_now - interval '400 days'; delete from public.master_outcomes o where o.at < p_now - interval '400 days';
    delete from public.master_tasks t where t.state in ('done', 'dropped') and t.done_at < p_now - interval '90 days';
  end if;
  return v;
end $$;
create function public.master_knowledge_list(p_store text default null, p_skill text default null) returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'skill', k.skill, 'store', k.store_code, 'says', k.says, 'cases', k.cases, 'sure', k.sure, 'source', k.source, 'seen_on', k.seen_on, 'holds_until', k.holds_until, 'lesson', k.lesson, 'key', k.key, 'code', k.code) order by k.lesson desc, k.seen_on desc, k.id), '[]')
    from (select * from public.master_knowledge x where x.state = 'holds' and (x.holds_until is null or x.holds_until >= current_date) and (p_store is null or x.store_code is null or x.store_code = p_store) and (p_skill is null or x.skill = p_skill) order by x.lesson desc, x.seen_on desc limit 300) k $$;
create or replace function public.owner_master(p_what text, p_args jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return case p_what when 'state' then public.business_state(p_args->>'store') when 'skills' then public.master_skill_list()
    when 'tasks' then (select coalesce(jsonb_agg(to_jsonb(t) order by t.place, t.due_at nulls last), '[]') from public.master_task_list() t)
    when 'decisions' then (select coalesce(jsonb_agg(to_jsonb(d) || jsonb_build_object('outcome', (select jsonb_object_agg(o.days, o.words) from public.master_outcomes o where o.decision = d.id)) order by d.at desc), '[]')
       from (select * from public.master_decision_list(now() - make_interval(days => least(90, greatest(1, coalesce((p_args->>'days')::integer, 7)))), now(), p_args->>'store') limit 200) d)
    when 'knowledge' then public.master_knowledge_list(p_args->>'store', p_args->>'skill')
    when 'week' then (select coalesce(jsonb_agg(to_jsonb(w) order by w.week desc), '[]') from (select * from public.master_week x order by x.week desc limit 12) w)
    when 'rules' then (select jsonb_agg(to_jsonb(r) order by r.rule) from public.master_rules r)
    when 'not_known' then (select coalesce(jsonb_agg(jsonb_build_object('at', q.at, 'words', q.words) order by q.at desc), '[]') from (select * from public.master_questions x where not x.known order by x.at desc limit 50) q)
    else null end;
end $$;
-- The owner marks an entry as wrong: it is not used again.
create function public.owner_master_wrong(p_knowledge bigint) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.master_knowledge k set state = 'refuted', ended_at = now() where k.id = p_knowledge and k.state = 'holds'; return found;
end $$;

-- A product build never waits for the owner (the owner approves no product), and one that stands finished for a week is no task any more:
-- the real database had 41 of them, all from December.
create or replace function public.master_task_list(p_now timestamptz default now()) returns table(ref text, goal text, steps text[], who text, skill text, store text, due_at timestamptz, minutes integer, source text, state text, next_at timestamptz, result text, place integer)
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
  union all select 'build:' || r.id, 'Product build: ' || r.stage, '{}'::text[], 'skill:research', 'research', r.store_code, null, 15, 'builds', 'open', null, null, 60
    from public.brain_runs r where r.status in ('running', 'paused_budget') or (r.status = 'awaiting_review' and r.created_at > p_now - interval '7 days') $$;

grant create on schema public to master_agent;
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname as n from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'master\_%' or p.proname like 'owner\_master%') and pg_get_userbyid(p.proowner) <> 'master_agent' loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.n like 'owner\_master%' then execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.n <> 'master_tap_done' then execute format('grant execute on function %s to service_role', f.sig); execute format('alter function %s owner to master_agent', f.sig); end if;
  end loop; end $$;
revoke create on schema public from master_agent;
