-- The Master Agent, part D (owner, 1 Jan 2027, session M7; docs/handoff/MASTER-AGENT.md): the owner's day. One message at 06:30 Beirut with what is needed that day, by the clock, with the clicks;
-- and one page of facts from which fixed rules answer questions (supabase/functions/_shared/master/answers.ts).
--   A row of the timetable is shown only when its stage is the stage we are in AND its condition holds now. No sync is asked for while the rhythm is Off.
--   The message takes the place of the summary of 09:00: the same mark (summary:<day>), so there are never two in one morning.
-- Taken back by docs/handoff/undo/master-day-undo.sql.
create table public.master_settings (one boolean primary key default true check (one), today_on boolean not null default true, away_until date, today_sent date);
insert into public.master_settings default values;
create table public.master_timetable (
  id text primary key check (id ~ '^[a-z_0-9]{3,30}$'), stages text[] not null check (stages <@ array['building', 'open_no_ads', 'ads_start', 'normal', 'season', 'away']), at_time time not null, minutes smallint not null check (minutes between 1 and 240),
  goal text not null, clicks text[] not null check (cardinality(clicks) between 1 and 6), skill text not null references public.master_skills(skill), needs text not null, from_on date, until_on date, weekday smallint check (weekday between 1 and 7), place smallint not null
);
alter table public.master_settings enable row level security; alter table public.master_timetable enable row level security;
revoke all on public.master_settings, public.master_timetable from public, anon, authenticated, service_role;
grant select on public.master_settings, public.master_timetable, public.tracking_switches to master_agent;
grant update (today_sent) on public.master_settings to master_agent;

insert into public.master_timetable(id, stages, at_time, minutes, goal, clicks, skill, needs, from_on, until_on, weekday, place) values
 ('telegram_check', '{building}', '09:00', 2, 'Check that messages reach you', '{"/admin → Settings → Stores and ordering → Check now","A test message must arrive in Telegram"}', 'watch', 'gate:telegram', null, null, null, 30),
 ('order_source', '{building}', '09:15', 1, 'Switch on "Where each order came from"', '{"/admin → Settings → Tracking","Switch on: Where each order came from"}', 'analytics', 'source_off', '2027-01-04', null, null, 50),
 ('bookmark', '{building}', '09:30', 20, 'Put the new Taager bookmark into Chrome and say how often it is needed', '{"GitHub: open tools/taager/sync.bookmarklet.txt and copy the whole line","Chrome: right-click the bookmark Taager sync → Edit → paste it as the URL → Save","/admin → Settings → Taager sync → How often: Saudi Arabia and the UAE to Only when needed","In both: Plan an opening, limits → the test window → Save"}', 'stock', 'rhythm_off:sa,ae', '2027-01-09', null, null, 20),
 ('sync', '{building,open_no_ads,ads_start,normal,season,away}', '10:00', 20, 'Taager sync', '{"Chrome: taager.com, products page, signed in","Click the bookmark Taager sync and leave both tabs open","It says itself what is due; wait until it says finished"}', 'stock', 'sync_due', null, null, null, 12),
 ('pause_end', '{building}', '12:00', 2, 'End the catalogue pause', '{"Only after today''s Taager sync","/admin → Home → End the pause"}', 'stock', 'pause_ready:sa,ae', '2027-01-09', null, null, 22),
 ('test_ae', '{building}', '11:00', 120, 'The real test order in the UAE', '{"GitHub: docs/handoff/G1-RUN-SHEET-UAE.md, from the first line","/admin → Settings → Stores and ordering → Open a test window","It closes by itself after two hours"}', 'orders', 'gate:test_order:ae', '2027-01-12', null, null, 15),
 ('test_sa', '{building}', '11:00', 120, 'The real test order in Saudi Arabia', '{"GitHub: docs/handoff/G1-RUN-SHEET-SA.md, from the first line","/admin → Settings → Stores and ordering → Open a test window","It closes by itself after two hours"}', 'orders', 'gate:test_order:sa', '2027-01-13', null, null, 16),
 ('gate', '{building}', '10:30', 15, 'Look at the lines that still keep the store closed', '{"/admin → Settings → Stores and ordering → the store","Each red line says what to do"}', 'watch', 'gate_red:sa,ae', '2027-01-14', null, null, 35),
 ('open', '{building}', '11:30', 10, 'The store may open: you decide', '{"/admin → Settings → Stores and ordering → the store","Every line is green","Quiet opening on, then Open the store"}', 'watch', 'gate_green', '2027-01-15', null, null, 25),
 ('evening_orders', '{open_no_ads,ads_start,season}', '20:30', 5, 'Look at the waiting orders once more', '{"Telegram: type orders","Send to Taager or Cancel under each"}', 'orders', 'orders_recent', null, null, null, 40),
 ('ads_look', '{ads_start,season}', '12:30', 10, 'Look at yesterday''s ads', '{"/admin → Ads","The ones that lose were stopped by themselves; answer the proposals"}', 'ads', 'ads_running', null, null, null, 32),
 ('comments', '{ads_start,normal,season}', '18:00', 10, 'Answer the comments under the ads', '{"Open TikTok, Instagram and Snapchat → comments","Never write a name or a phone number there"}', 'social', 'ads_running', null, null, null, 45),
 ('payout', '{open_no_ads,ads_start,normal,season}', '12:00', 5, 'Write down what Taager paid', '{"Taager → Wallet: read the amount per country","Telegram: type paid sa 120"}', 'finance', 'delivered', null, null, 1, 42),
 ('add_all', '{open_no_ads,ads_start,normal}', '11:00', 10, 'Put new products on the order sites', '{"/admin → Settings → Taager sync → the store → Products to add","Copy the numbers into the bookmark Taager add all"}', 'catalogue', 'synced_yesterday', null, null, 4, 55),
 ('ramadan_day', '{building,open_no_ads,ads_start,normal,season}', '17:00', 3, 'Check the first day of Ramadan', '{"/admin → Settings → Calendar","Correct the day if your country announced another one"}', 'calendar', 'starts:ramadan', null, null, null, 33),
 ('ramadan_look', '{open_no_ads,ads_start,normal,season}', '17:10', 2, 'Decide about the Ramadan look', '{"Tell Claude: switch the Ramadan look on, or leave it off"}', 'calendar', 'starts:ramadan', null, null, null, 34),
 ('sale_soon', '{open_no_ads,ads_start,normal,season}', '16:00', 20, 'A sale day is near: fresh prices first', '{"Chrome: taager.com → click the bookmark Taager sync","Telegram: type stock, and look at what is nearly out"}', 'calendar', 'sale_soon', null, null, null, 31);
-- Decisions nobody but the owner can take; each shows from its day until he says it is done.
insert into public.master_tasks(ref, goal, steps, who, skill, due_at, next_at, minutes, place) values
 ('owner:backup', 'Decide: may the daily backup of the database run again?', '{"It is switched off. Without a backup no store can open","Tell Claude: switch the backup on again, or: wait"}', 'owner', 'watch', '2027-01-10 12:00+02', '2027-01-02 04:00+02', 2, 36),
 ('owner:workers', 'Decide about the paid Cloudflare plan (5 dollars a month)', '{"Free, the site stops after about 1,300 to 1,500 visitors a day","dash.cloudflare.com → Workers & Pages → Plans → Workers Paid, or tell Claude: later"}', 'owner', 'watch', '2027-01-14 12:00+02', '2027-01-08 04:00+02', 5, 37);

-- ---- which stage, which condition ----------------------------------------------------------------------------------------------------
create function public.master_stage(p_now timestamptz default now()) returns jsonb language sql stable security definer set search_path to '' as $$
  with d as (select (p_now at time zone 'Asia/Beirut')::date as day), o as (select coalesce(array_agg(s.code order by s.code), '{}') as open from public.stores s where s.checkout_enabled),
  base as (select case when cardinality(o.open) = 0 then 'building' when not a.live then 'open_no_ads' when coalesce((select min(r.day) from public.ad_results r where r.spent_usd > 0), d.day) > d.day - 7 then 'ads_start' else 'normal' end as b from o, d, public.ads_settings a),
  season as (select x.name from (select c.name, c.starts, c.ends from public.calendar_dates c where c.key in ('ramadan', 'eid_al_fitr', 'eid_al_adha') union all select s.name, s.starts, s.ends from public.sale_days s, o where s.stores && o.open) x, d where d.day between x.starts - 3 and x.ends order by x.starts limit 1)
  select case when m.away_until >= d.day then jsonb_build_object('stage', 'away', 'with', jsonb_build_array('away'), 'words', 'You are away until ' || to_char(m.away_until, 'FMDD FMMonth') || '. Only what cannot wait.')
    when s.name is not null and b.b <> 'building' then jsonb_build_object('stage', 'season', 'with', jsonb_build_array('season', b.b), 'words', s.name || ': more visitors, slower delivery.')
    else jsonb_build_object('stage', b.b, 'with', jsonb_build_array(b.b), 'words', case b.b when 'building' then 'Building: every store is closed to orders.' when 'open_no_ads' then 'Open, still without ads.' when 'ads_start' then 'The first week of ads.' else 'A normal day.' end) end
  from d cross join base b cross join public.master_settings m left join season s on true $$;
-- Does a condition hold now? Null = no. Else the stores it holds for, and its minutes when they are known.
create function public.master_need(p_need text, p_now timestamptz default now()) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare k text := split_part(p_need, ':', 1); a text := split_part(p_need, ':', 2); b text := split_part(p_need, ':', 3); v text[]; n integer; v_day date := (p_now at time zone 'Asia/Beirut')::date;
begin
  if k = 'gate' then
    if public.catalogue_paused() and a <> 'telegram' then return null; end if;
    select array_agg(s.code order by s.code) into v from public.stores s where not s.checkout_enabled and (b = '' or s.code = b) and exists (select 1 from jsonb_array_elements(public.launch_gate(s.code, false, p_now)->'lines') l where l->>'line' = a and l->>'ok' <> 'true');
    return case when v is not null then jsonb_build_object('stores', case when a = 'telegram' then '[]'::jsonb else to_jsonb(v) end) end;
  elsif k in ('gate_red', 'gate_green') then
    if public.catalogue_paused() then return null; end if;
    select array_agg(s.code order by s.code) into v from public.stores s where not s.checkout_enabled and (a = '' or s.code = any(string_to_array(a, ','))) and (public.launch_gate(s.code, false, p_now)->>'ok')::boolean = (k = 'gate_green');
  elsif k = 'rhythm_off' then select array_agg(r.store_code order by r.store_code) into v from public.sync_rhythm r where r.rhythm = 'off' and r.store_code = any(string_to_array(a, ','));
    if cardinality(v) < cardinality(string_to_array(a, ',')) then return null; end if;
  elsif k = 'sync_due' then
    select array_agg(x.code order by x.code), sum(x.m) into v, n from (select s.code, d.v->>'what' as what, coalesce((d.v->>'minutes')::integer, 10) as m from public.stores s cross join lateral (select public.sync_due(s.code, p_now) as v) d) x where x.what <> 'none';
    return case when v is not null then jsonb_build_object('stores', to_jsonb(v), 'minutes', least(240, greatest(5, n))) end;
  elsif k = 'pause_ready' then
    if not public.catalogue_paused() or exists (select 1 from unnest(string_to_array(a, ',')) x where coalesce(public.store_last_sync(x), '-infinity') < p_now - interval '24 hours') then return null; end if; return '{"stores": []}';
  elsif k = 'source_off' then return case when exists (select 1 from public.tracking_switches t where t.key = 'order_source' and not t.on_now) then '{"stores": []}'::jsonb end;
  elsif k = 'orders_recent' then return case when exists (select 1 from public.store_orders o where o.status <> 'refused' and o.created_at > p_now - interval '24 hours') then '{"stores": []}'::jsonb end;
  elsif k = 'ads_running' then return case when (select x.live from public.ads_settings x) and exists (select 1 from public.ad_campaigns c where c.state = 'on') then '{"stores": []}'::jsonb end;
  elsif k = 'delivered' then select array_agg(distinct t.store_code) into v from public.order_tracking t where t.delivered_at > p_now - interval '30 days';
  elsif k = 'synced_yesterday' then select array_agg(s.code order by s.code) into v from public.stores s where s.checkout_enabled and public.store_last_sync(s.code) > p_now - interval '36 hours';
  elsif k = 'starts' then return case when exists (select 1 from public.calendar_dates c where c.key = a and v_day between c.starts - 3 and c.starts - 1) then '{"stores": []}'::jsonb end;
  elsif k = 'sale_soon' then select array_agg(distinct s.code) into v from public.sale_days d join public.stores s on s.code = any(d.stores) where s.checkout_enabled and v_day = d.starts - 1;
  else raise exception 'unknown_need: %', p_need using errcode = '22023'; end if;
  return case when cardinality(v) > 0 then jsonb_build_object('stores', to_jsonb(v)) end;
end $$;

-- ---- today: the timetable and the open ends, by the clock, one after the other ----------------------------------------------------------
create function public.master_today(p_now timestamptz default now()) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_day date := (p_now at time zone 'Asia/Beirut')::date; v_stage jsonb := public.master_stage(p_now); v_with text[] := array(select jsonb_array_elements_text(v_stage->'with')); v_away boolean := v_stage->>'stage' = 'away'; v_most integer := public.master_rule('today_most');
  r record; x jsonb; v_all jsonb := '[]'; v jsonb := '[]'; v_free time := '06:45'; v_at time; v_total integer;
begin
  for r in select * from public.master_timetable t where t.stages && v_with and (t.from_on is null or t.from_on <= v_day) and (t.until_on is null or t.until_on >= v_day) and (t.weekday is null or t.weekday = extract(isodow from v_day)) order by t.place loop
    x := public.master_need(r.needs, p_now); continue when x is null;
    v_all := v_all || jsonb_build_object('ref', 'plan:' || r.id, 'at', to_char(r.at_time, 'HH24:MI'), 'minutes', coalesce((x->>'minutes')::integer, r.minutes), 'goal', r.goal, 'steps', to_jsonb(r.clicks), 'stores', x->'stores', 'skill', r.skill, 'place', r.place);
  end loop;
  -- The open ends of what exists, one line for each kind.
  for r in select g.kind, g.at, min(g.place) as place, jsonb_agg(distinct g.store) filter (where g.store is not null) as stores, count(*) as n, sum(g.minutes) as minutes, (array_agg(g.goal order by g.due_at nulls last))[1] as goal, jsonb_agg(to_jsonb(g.steps) order by g.due_at nulls last)->0 as steps, min(g.skill) as skill, (array_agg(g.ref))[1] as ref
      from (select t.*, case when t.ref like 'task:%' or t.ref like 'problem:%' then t.ref else split_part(t.ref, ':', 1) end as kind,
                   case split_part(t.ref, ':', 1) when 'problem' then time '07:00' when 'held' then time '09:00' when 'cases' then time '09:20' when 'messages' then time '09:40' when 'ask' then time '10:15' when 'build' then time '11:30' else time '11:15' end as at
              from public.master_task_list(p_now) t where t.who = 'owner' and t.state = 'open' and (t.ref not like 'task:%' or coalesce(t.next_at, t.due_at, p_now) < ((v_day + 1)::timestamp at time zone 'Asia/Beirut'))
               and (not v_away or t.ref ~ '^(problem|held|cases):')) g group by g.kind, g.at loop
    v_all := v_all || jsonb_build_object('ref', r.kind, 'at', to_char(r.at, 'HH24:MI'), 'minutes', least(240, greatest(1, coalesce(r.minutes, 5))),
      'goal', case when r.n = 1 or r.kind ~ ':' then r.goal when r.kind = 'held' then 'Decide the waiting orders' when r.kind = 'messages' then 'Answer the customers'' messages' when r.kind = 'cases' then 'Move the customers'' cases on' when r.kind = 'ask' then 'Answer ' || r.n || ' questions in Telegram' else r.goal end,
      'steps', case when r.kind = 'ask' and r.n > 1 then '["Telegram: tap a button under each message"]'::jsonb else r.steps end, 'stores', coalesce(r.stores, '[]'), 'skill', r.skill, 'place', r.place);
  end loop;
  v_total := jsonb_array_length(v_all);
  -- The most important ones, then by the clock; the next begins when the one before is over.
  for r in select z.e, (z.e->>'at')::time as at from (select e from jsonb_array_elements(v_all) e order by (e->>'place')::integer, e->>'at' limit case when v_away then 3 else v_most end) z order by z.e->>'at', (z.e->>'place')::integer loop
    v_at := greatest(r.at, v_free);
    v := v || (r.e || jsonb_build_object('at', to_char(v_at, 'HH24:MI'))); v_free := least(v_at + make_interval(mins => (r.e->>'minutes')::integer), time '22:30');
  end loop;
  return jsonb_build_object('day', v_day, 'stage', v_stage->>'stage', 'words', v_stage->>'words', 'tasks', v, 'later', greatest(0, v_total - jsonb_array_length(v)), 'minutes', (select coalesce(sum((e->>'minutes')::integer), 0) from jsonb_array_elements(v) e), 'paused', public.catalogue_paused(),
    'yesterday', (p_now at time zone 'Asia/Riyadh')::date - 1, 'week', case when extract(isodow from v_day) = 1 then (select w.says || coalesce(' ' || w.wants, '') from public.master_week w where w.week >= v_day - 7 order by w.week desc limit 1) end, 'made_at', p_now);
end $$;

-- ---- the message: one a morning, with "All done" when it holds tasks of the Master's own list. Owned by the database owner: it writes the button. ------------
insert into public.owner_action_types(type, title, choices, valid, handler) values ('master_today', 'Today', '[{"key": "done", "label": "All done"}, {"key": "later", "label": "Tomorrow"}]', interval '18 hours', 'record');
create function public.master_tell_today(p_today jsonb, p_now timestamptz) returns boolean language plpgsql security definer set search_path to '' as $$
declare v_refs jsonb; v_a uuid; v_mark text := 'summary:' || (p_now at time zone 'Asia/Beirut')::date;
begin
  if (select c.tg_user is null from public.owner_channel c) or exists (select 1 from public.owner_channel_outbox o where o.dedupe = v_mark) then return false; end if;
  select jsonb_agg(e->>'ref') into v_refs from jsonb_array_elements(p_today->'tasks') e where e->>'ref' ~ '^task:[0-9]+$';
  if v_refs is not null then v_a := public.owner_action_new(p_now, 'master_today', null, 'Today', jsonb_build_object('tasks', v_refs)); end if;
  return public.owner_channel_put(p_now, 'today', null, v_mark, p_today, true, v_a) is not null;
end $$;
create function public.master_today_send(p_now timestamptz default now()) returns boolean language plpgsql security definer set search_path to '' as $$
declare v_day date := (p_now at time zone 'Asia/Beirut')::date; v_at time := (p_now at time zone 'Asia/Beirut')::time; s public.master_settings;
begin
  select * into s from public.master_settings x; if not s.today_on or s.today_sent = v_day or v_at < time '06:30' or v_at >= time '12:00' then return false; end if;
  update public.master_settings x set today_sent = v_day where x.one;
  return public.master_tell_today(public.master_today(p_now), p_now);
end $$;
do $$ declare v text := pg_get_functiondef('public.master_tap_done()'::regprocedure); a text := '  if new.type <> ''master_ask'' or new.choice is null or old.choice is not null then return new; end if;'; n text; begin
  n := replace(v, a, $n$  if new.type = 'master_today' and new.choice is not null and old.choice is null then
    update public.master_tasks t set state = case when new.choice = 'done' then 'done' else t.state end, done_at = case when new.choice = 'done' then now() end, result = case when new.choice = 'done' then 'You said: done' else t.result end,
      next_at = case when new.choice = 'later' then (((coalesce(new.decided_at, now()) at time zone 'Asia/Beirut')::date + 1) + time '04:00') at time zone 'Asia/Beirut' else t.next_at end
     where t.state = 'open' and 'task:' || t.id in (select jsonb_array_elements_text(new.payload->'tasks')); return new; end if;
$n$ || a); if n = v then raise exception 'master_tap_done has changed'; end if; execute n; end $$;
do $$ declare v text := pg_get_functiondef('public.master_tick(timestamptz)'::regprocedure); a text := '  -- The night has the database for itself.'; n text; begin
  n := replace(replace(v, $q$return '{"night": true}'; end if;$q$, $q$return v || '{"night": true}'; end if;$q$), a, $n$  -- "Today" reads little and may not wait for the night to end (in summer 06:30 in Beirut is 03:30 UTC).
  begin v := v || jsonb_build_object('today', public.master_today_send(p_now)); exception when others then update public.master_clock x set last_error = left('today: ' || sqlerrm, 300) where x.one; end;
$n$ || a); if n not like '%return v || ''{"night%' or n not like '%master_today_send%' then raise exception 'master_tick has changed'; end if; execute n; end $$;
-- The buttons of "Today" are not a task of their own.
do $$ declare v text := pg_get_functiondef('public.master_task_list(timestamptz)'::regprocedure); a text := $a$'ordering_stop', 'mail_draft')$a$; n text; begin n := replace(v, a, $n$'ordering_stop', 'mail_draft', 'master_today')$n$); if n = v then raise exception 'master_task_list has changed'; end if; execute n; end $$;

-- ---- what the answers are made from: nothing else ------------------------------------------------------------------------------------------
create function public.master_answer_facts(p_now timestamptz default now()) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('now', p_now, 'state', public.business_state(), 'today', public.master_today(p_now),
    'tasks', (select coalesce(jsonb_agg(jsonb_build_object('ref', t.ref, 'goal', t.goal, 'who', t.who, 'store', t.store, 'due_at', t.due_at, 'state', t.state, 'next_at', t.next_at) order by t.place, t.due_at nulls last), '[]') from (select * from public.master_task_list(p_now) x order by x.place limit 60) t),
    'decisions', (select coalesce(jsonb_agg(jsonb_build_object('at', d.at, 'by', d.by_whom, 'store', d.store, 'what', d.what, 'why', d.why, 'undo', d.undo) order by d.at desc), '[]') from (select * from public.master_decision_list(((p_now at time zone 'Asia/Beirut')::date - 1)::timestamp at time zone 'Asia/Beirut', p_now) y limit 80) d),
    'outcomes', (select coalesce(jsonb_agg(jsonb_build_object('decision', o.decision, 'days', o.days, 'words', o.words, 'at', o.at) order by o.at desc), '[]') from (select * from public.master_outcomes z order by z.at desc limit 20) o),
    'knowledge', (select coalesce(jsonb_agg(jsonb_build_object('key', k.key, 'skill', k.skill, 'store', k.store_code, 'says', k.says, 'sure', k.sure, 'cases', k.cases, 'source', k.source, 'seen_on', k.seen_on) order by k.lesson desc, k.seen_on desc), '[]') from (select * from public.master_knowledge w where w.state = 'holds' and (w.holds_until is null or w.holds_until >= current_date) order by w.lesson desc, w.seen_on desc limit 120) k),
    'research', (select coalesce(jsonb_agg(jsonb_build_object('question', r.question, 'needed_by', r.needed_by, 'state', r.state, 'opens_on', r.opens_on) order by r.opens_on nulls first), '[]') from public.master_research r where r.state in ('open', 'planned')),
    'week', (select jsonb_build_object('week', w.week, 'says', w.says, 'wants', w.wants) from public.master_week w order by w.week desc limit 1), 'skills', (select jsonb_agg(jsonb_build_object('name', s->>'name', 'state', s->>'state')) from jsonb_array_elements(public.master_skill_list(p_now)) s),
    'calendar', (select coalesce(jsonb_agg(jsonb_build_object('name', c.name, 'starts', c.starts, 'ends', c.ends, 'stores', c.stores) order by c.starts), '[]') from (select d.name, d.starts, d.ends, null::text[] as stores from public.calendar_dates d union all select q.name, q.starts, q.ends, q.stores from public.sale_days q) c where c.ends >= (p_now at time zone 'Asia/Beirut')::date and c.starts <= (p_now at time zone 'Asia/Beirut')::date + 120)) $$;
-- A question is kept to learn from, without any long number or address, 90 days.
create function public.master_question_note(p_via text, p_words text, p_topic text, p_known boolean) returns void language sql security definer set search_path to '' as $$
  insert into public.master_questions(via, words, topic, known) select p_via, left(w, 160), left(p_topic, 40), p_known from (select btrim(regexp_replace(regexp_replace(coalesce(p_words, ''), '\S+@\S+|https?://\S+', '…', 'g'), '[+]?[0-9٠-٩][0-9٠-٩ ()-]{4,}[0-9٠-٩]', '…', 'g')) as w) q where w <> '' $$;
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
    when 'today' then public.master_today() when 'facts' then public.master_answer_facts() when 'settings' then (select to_jsonb(m) - 'one' from public.master_settings m)
    else null end;
end $$;
create function public.owner_master_set(p_what text, p_value text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_what = 'today' and p_value in ('on', 'off') then update public.master_settings m set today_on = p_value = 'on' where m.one;
  elsif p_what = 'away' and (p_value is null or p_value ~ '^\d{4}-\d\d-\d\d$') then
    if p_value::date > current_date + 30 then raise exception 'too_far' using errcode = '22023'; end if; update public.master_settings m set away_until = p_value::date where m.one;
  else raise exception 'bad_request' using errcode = '22023'; end if;
  return (select to_jsonb(m) - 'one' from public.master_settings m);
end $$;
create function public.owner_master_asked(p_words text, p_topic text, p_known boolean) returns void language plpgsql security definer set search_path to '' as $$
begin if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if; perform public.master_question_note('admin', p_words, p_topic, p_known); end $$;

grant create on schema public to master_agent;
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname as n from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'master\_%' or p.proname like 'owner\_master%') and pg_get_userbyid(p.proowner) <> 'master_agent' loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.n like 'owner\_master%' then execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.n = 'master_tell_today' then execute format('grant execute on function %s to master_agent', f.sig);
    elsif f.n <> 'master_tap_done' then execute format('grant execute on function %s to service_role', f.sig); execute format('alter function %s owner to master_agent', f.sig); end if;
  end loop; end $$;
revoke create on schema public from master_agent;
