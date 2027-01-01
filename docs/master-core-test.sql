-- Rollback-only test of supabase/migrations/20270203100000_master_core.sql: the wall, the state, the one task list, the one decision log, and who gives freedom.
begin;
create temp table seen(what text, ok boolean, got text);
create function pg_temp.say(w text, o boolean, g text default null) returns void language sql as $$ insert into seen values (w, coalesce(o, false), g) $$;
grant all on seen to public;
update public.owner_channel set tg_user = coalesce(tg_user, 1), tg_chat = coalesce(tg_chat, 1), linked_by = coalesce(linked_by, (select user_id from public.dashboard_members where store_code = 'sa' limit 1)) where one;

-- 1. The wall: as the Master's own role, every one of these is refused.
do $$ declare q text; v text; begin
  foreach q in array array[
    'update public.stores set checkout_enabled = true where code = ''sa''', 'update public.brain_listings set price_minor = 1 where store_code = ''sa''', 'update public.stock_rules set enabled = false where store_code = ''sa''',
    'update public.store_day_caps set per_day = 999 where store_code = ''sa''', 'delete from public.ad_limits where true', 'update public.ads_settings set live = true where one', 'update public.catalogue_pause set since = null where one',
    'update public.price_rules set real_shop_above_bps = 9999 where store_code = ''sa''', 'update public.launch_rules set night_hours = 999 where true', 'update public.launch_lines set when_red = ''warns'' where true', 'update public.store_orders set status = ''sent'' where store_code = ''sa''',
    'update public.order_quality_queue set status = ''released'' where store_code = ''sa''', 'update public.order_safety_rules set value = 1 where true', 'update public.taager_catalog set stock_pieces = 9 where market = ''sa''', 'delete from public.stock_holds where store_code = ''sa''',
    'update public.sync_limits set open_hours = 99 where store_code = ''sa''', 'update public.owner_actions set choice = ''yes'' where true', 'update public.master_actions set level = ''alone'' where true', 'update public.master_skills set walled = false where true',
    'update public.brain_budget set monthly_limit_microusd = 1 where id', 'update public.brain_settings set daily_budget_microusd = 1 where store_code = ''sa''', 'select * from public.customer_records', 'select * from public.order_copies', 'select * from public.store_day_caps', 'select * from public.ad_limits', 'select * from public.order_safety_rules',
    'select public.ordering_stop(null, null, ''admin'', now())', 'select public.master_tap_done()', 'alter table public.stores disable trigger all', 'create table public.mine(a int)'] loop
    begin execute 'set local role master_agent'; execute q; reset role; perform pg_temp.say('wall: ' || q, false, 'went through');
    exception when insufficient_privilege then perform pg_temp.say('wall: ' || q, true); when undefined_function or undefined_column or undefined_table then get stacked diagnostics v = message_text; perform pg_temp.say('wall: ' || q, false, v); end;
    reset role;
  end loop; end $$;
-- Everything it may call, by name. A new right must be written here, in the open.
select pg_temp.say('it may call only what is listed', v is null, v) from (select string_agg(p.proname, ', ' order by p.proname) as v from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef and has_function_privilege('master_agent', p.oid, 'execute')
  and p.proname not like 'master\_%' and p.proname <> 'business_state' and p.proname not in ('catalogue_paused', 'brain_ai_paused', 'launch_gate', 'sync_due', 'store_last_sync', 'store_sync_step', 'brain_budget_state_core', 'reporting_per_usd', 'owner_channel_ask', 'owner_channel_put', 'sync_propose', 'ads_pause')) x;
select pg_temp.say('it may write only its own tables', v is null, v) from (select string_agg(c.relname, ', ') as v from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and has_any_column_privilege('master_agent', c.oid, 'insert,update') and c.relname not like 'master\_%') x;
select pg_temp.say('every function of the Master runs as the Master', v is null, v) from (select string_agg(p.proname, ', ') as v from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'master\_%' or p.proname = 'business_state') and p.proname not in ('master_tap_done', 'master_tell_today', 'master_ai_limits_fit') and pg_get_userbyid(p.proowner) <> 'master_agent') x;
select pg_temp.say('visitors read nothing', v is null, v) from (select string_agg(c.relname, ', ') as v from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname like 'master\_%' and c.relkind = 'r' and (has_table_privilege('anon', c.oid, 'select') or has_table_privilege('authenticated', c.oid, 'select') or not c.relrowsecurity)) x;

-- 2. The state: kept ready, renewed on a change, not before five minutes, not at all while nothing changes.
delete from public.master_state where true; update public.master_clock set ticked_at = null where one;
do $$ declare t timestamptz := date_trunc('day', now()) + interval '12 hours'; v jsonb; begin
  v := public.master_tick(t); perform pg_temp.say('first look: six pages', (v->>'renewed')::integer = 6, v::text);
  v := public.master_tick(t + interval '1 minute'); perform pg_temp.say('a minute later: nothing', v ? 'skipped', v::text);
  v := public.master_tick(t + interval '6 minutes'); perform pg_temp.say('nothing changed: nothing is made again', (v->>'renewed')::integer = 0, v::text);
  insert into public.owner_channel_problems(key, kind, store_code, detail, bad, opened_at, seen_at) values ('test:om', 'order_site', 'om', '{}', 2, t, t);
  v := public.master_tick(t + interval '12 minutes'); perform pg_temp.say('a problem in Oman: one page is made again', (v->>'renewed')::integer = 1, v::text);
  v := public.business_state('om'); perform pg_temp.say('and it is in it', v->'stores'->'om'->'problems'->'v'->0->>'kind' = 'order_site', v->'stores'->'om'->>'problems');
  perform pg_temp.say('only the store asked for', (select count(*) from jsonb_object_keys(v->'stores')) = 1);
end $$;
select pg_temp.say('every fact says where it comes from and how old it is', v is null, v) from (select string_agg(s.key || '.' || f.key, ', ') as v from jsonb_each(public.business_state()->'stores' || jsonb_build_object('all', public.business_state()->'all')) s, jsonb_each(s.value) f where f.key <> 'made_at' and (coalesce(f.value->>'source', '') = '' or not f.value ? 'at')) x;
select pg_temp.say('the gate in it is the gate', b.v = g.v, b.v::text) from (select count(*) v from jsonb_array_elements(public.business_state('ae')->'stores'->'ae'->'gate'->'v')) b, (select count(*) v from public.launch_lines_now('ae') l where not l.ok) g;
select pg_temp.say('no customer and no limit in it', public.business_state()::text !~* '"(phone|name|address|phone_hash|per_day|cap|cost)"');
select pg_temp.say('the night has the database for itself', public.master_tick(date_trunc('day', now()) + interval '1 day 3 hours 30 minutes') ? 'night');

-- 3. One task list: nothing without somebody who does it.
insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, status) values ('ae', 'AE-9900001', repeat('1', 64), '{first_order}', 'waiting'), ('ae', 'AE-9900002', repeat('2', 64), '{first_order}', 'waiting');
select public.master_task_put('test', 'A test task', '{"one"}', 'owner', 'planner', 'sa', now() + interval '1 day', 5);
select pg_temp.say('held orders, a problem and its own task are on one list', count(*) filter (where ref = 'held:ae' and goal = 'Decide 2 waiting orders') = 1 and count(*) filter (where ref = 'problem:test:om') = 1 and count(*) filter (where goal = 'A test task') = 1, string_agg(ref, ',')) from public.master_task_list();
select pg_temp.say('every task has somebody', count(*) = 0) from public.master_task_list() t where coalesce(t.who, '') = '';
do $$ begin insert into public.master_tasks(goal, who) values ('Nobody does this', ''); perform pg_temp.say('a task for nobody is refused', false); exception when check_violation then perform pg_temp.say('a task for nobody is refused', true); end $$;

-- 4. Decisions: its own and the existing logs in one list, and what came of them.
insert into public.brain_autopilot_log(store_code, day, kind, ref, title, created_at) select 'sa', (now() - interval '8 days')::date, 'price_change', gen_random_uuid()::text, 'x', now() - interval '8 days' from generate_series(1, 3);
select pg_temp.say('the night''s prices are one line with its number', d.n = 3 and d.by_whom = 'night' and d.undo <> '' and d.what = '3 prices moved', d.what) from public.master_decision_list(now() - interval '9 days', now() - interval '7 days 12 hours', 'sa') d where d.kind = 'night_price';
select public.master_outcomes_fill(now());
select pg_temp.say('after seven days it says what came of it', o.words like 'Too early:%', o.words) from (select max(words) as words from public.master_outcomes where decision like 'night:sa:%:price_change' and days = 7) o;
select pg_temp.say('every line says how it is undone', count(*) filter (where coalesce(d.undo, '') = '') = 0) from public.master_decision_list(now() - interval '30 days') d;
select public.master_note('note_lesson', 'sa', 'A lesson', 'because');
do $$ begin perform public.master_note('sync_rhythm', 'sa', 'Without asking', 'because'); perform pg_temp.say('what needs a tap is not done alone', false); exception when insufficient_privilege then perform pg_temp.say('what needs a tap is not done alone', true); end $$;
do $$ begin perform public.master_propose('open_store', 'sa', 'Open it?', '{}', '{}', 'x'); perform pg_temp.say('what is never done is not even proposed', false); exception when insufficient_privilege then perform pg_temp.say('what is never done is not even proposed', true); end $$;
do $$ begin update public.master_actions set may_rise = true where kind = 'day_cap'; perform pg_temp.say('a wall cannot rise', false); exception when check_violation then perform pg_temp.say('a wall cannot rise', true); end $$;

-- 5. Freedom: 30 times yes, then a question, then the tap. One fault takes it away.
do $$ declare i integer; v uuid; u uuid := (select linked_by from public.owner_channel); d bigint; begin
  for i in 1..30 loop v := public.master_propose('ask_research', null, 'Research ' || i, '{x}', '{}', 't' || i); update public.owner_actions set choice = 'yes', decided_at = now() - interval '1 hour' where id = v;
    if i = 29 then perform pg_temp.say('29 times yes is not enough', public.master_freedom_look() = 0); end if; end loop;
  perform pg_temp.say('after 30 it asks', public.master_freedom_look() = 1);
  perform pg_temp.say('asking changes nothing', (select level = 'tap' from public.master_actions where kind = 'ask_research'));
  update public.owner_actions set choice = 'yes', decided_at = now() where payload->>'kind' = 'more_freedom';
  perform pg_temp.say('the tap does', (select level = 'alone' from public.master_actions where kind = 'ask_research'));
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true), set_config('request.jwt.claim.sub', u::text, true);
  select id into d from public.master_decisions where kind = 'ask_research' order by id desc limit 1; perform public.owner_master_take_back(d, true, 'wrong');
  perform pg_temp.say('one fault: it asks again for 30 days', (select level = 'tap' and back_until > now() + interval '29 days' from public.master_actions where kind = 'ask_research') and public.master_freedom_look() = 0);
  perform pg_temp.say('the owner reads it all', jsonb_array_length(public.owner_master('skills')) = 18 and jsonb_array_length(public.owner_master('tasks')) > 2 and jsonb_array_length(public.owner_master('decisions')) > 2 and public.owner_master('state') ? 'stores');
end $$;
select pg_temp.say('18 skills, customer support walled off', count(*) = 18 and count(*) filter (where (s->>'walled')::boolean) = 1 and bool_and(s->>'state' in ('works', 'waits_orders', 'waits_ads', 'off')), max(s->>'state')) from jsonb_array_elements(public.master_skill_list()) s;
do $$ declare v text; begin select string_agg(what || coalesce(' [' || got || ']', ''), E'\n') into v from seen where not ok; if v is not null then raise exception 'FAILED: %', v; end if; if (select count(*) from seen) < 55 then raise exception 'only % checks ran', (select count(*) from seen); end if; end $$;
rollback;
