-- Rollback-only test of supabase/migrations/20270203120000_master_day.sql: the stage, what is asked for and what is not, one message a morning, the buttons, and what a question leaves behind.
begin;
create temp table seen(what text, ok boolean, got text);
create function pg_temp.say(w text, o boolean, g text default null) returns void language sql as $$ insert into seen values (w, coalesce(o, false), g) $$;
create function pg_temp.has(j jsonb, r text) returns boolean language sql as $$ select exists (select 1 from jsonb_array_elements(j->'tasks') e where e->>'ref' = r) $$;
update public.owner_channel set tg_user = coalesce(tg_user, 1), tg_chat = coalesce(tg_chat, 1), linked_at = now() - interval '30 days', linked_by = coalesce(linked_by, (select user_id from public.dashboard_members where store_code = 'sa' limit 1)) where one;
delete from public.owner_channel_outbox where true; delete from public.owner_actions where true; update public.owner_channel_problems set closed_at = now() where closed_at is null; delete from public.master_tasks where ref is distinct from 'owner:backup' and ref is distinct from 'owner:workers';
update public.stores set checkout_enabled = false where true; update public.sync_rhythm set rhythm = 'off' where true; update public.master_settings set away_until = null, today_on = true, today_sent = null where one;
update public.catalogue_pause set since = coalesce(since, now()) where one;
create temp table d as select '2027-01-02 04:30Z'::timestamptz as t;
-- 1. Building, rhythm off, paused.
select pg_temp.say('the stage is building', public.master_stage(t)->>'stage' = 'building') from d;
select pg_temp.say('no sync is asked for while the rhythm is off', not pg_temp.has(j, 'plan:sync') and not pg_temp.has(j, 'plan:bookmark') and not pg_temp.has(j, 'plan:test_ae'), j::text) from d, lateral public.master_today(t) j;
select pg_temp.say('the backup is asked for on 10 January (owner), with its clicks', count(*) = 1 and bool_and(jsonb_array_length(e->'steps') = 2)) from jsonb_array_elements(public.master_today('2027-01-10 04:30+00')->'tasks') e where e->>'goal' like '%backup%';
select pg_temp.say('and on no day before', count(*) = 0) from generate_series('2027-01-02 04:30+00'::timestamptz, '2027-01-09 04:30+00', '1 day') x, lateral jsonb_array_elements(public.master_today(x)->'tasks') e where e->>'goal' like '%backup%';
select pg_temp.say('every task has an hour, minutes, clicks', bool_and(e->>'at' ~ '^\d\d:\d\d$' and (e->>'minutes')::integer between 1 and 240 and jsonb_array_length(e->'steps') > 0), string_agg(e->>'goal', ', ')) from generate_series(0, 20) g, lateral jsonb_array_elements(public.master_today('2027-01-02 04:30Z'::timestamptz + g * interval '1 day')->'tasks') e;
select pg_temp.say('never more than its rule on one day', bool_and(jsonb_array_length(public.master_today('2027-01-02 04:30Z'::timestamptz + g * interval '1 day')->'tasks') <= public.master_rule('today_most'))) from generate_series(0, 20) g;
select pg_temp.say('on 9 January: the bookmark, and not before the end of the pause a test order', pg_temp.has(j, 'plan:bookmark') and not pg_temp.has(j, 'plan:test_ae')) from public.master_today('2027-01-09 04:30Z') j;
-- No two tasks at the same time.
select pg_temp.say('one after the other', count(*) = 0) from (select e, lag(((e->>'at')::time + make_interval(mins => (e->>'minutes')::integer))) over (order by n) as before, (e->>'at')::time as at from jsonb_array_elements(public.master_today('2027-01-10 04:30Z')->'tasks') with ordinality x(e, n)) z where at < before;
-- 2. Open stores.
set local session_replication_role = replica; update public.stores set checkout_enabled = true where code = 'sa'; update public.sync_rhythm set rhythm = 'needed' where store_code = 'sa'; set local session_replication_role = origin;
update public.catalogue_pause set since = null where one;
select pg_temp.say('open without ads', j->>'stage' = 'open_no_ads', j::text) from public.master_stage('2027-01-20 04:30Z') j;
select pg_temp.say('the sync is asked for when it is due, for that store', e->'stores' = '["sa"]' , e::text) from jsonb_array_elements(public.master_today(now() + interval '10 days')->'tasks') e where e->>'ref' = 'plan:sync';
select pg_temp.say('Ramadan', j->>'stage' = 'season' and j->>'words' like 'Ramadan%', j::text) from public.master_stage('2027-02-10 04:30Z') j;
select pg_temp.say('a check of its first day just before', pg_temp.has(j, 'plan:ramadan_day'), j::text) from public.master_today('2027-02-06 04:30Z') j;
insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, status) values ('sa', 'SA-9900001', repeat('1', 64), '{first_order}', 'waiting'), ('ae', 'AE-9900002', repeat('2', 64), '{first_order}', 'waiting');
select pg_temp.say('held orders of two stores are one task', e->>'goal' = 'Decide the waiting orders' and e->'stores' = '["ae", "sa"]' and e->>'at' = '09:00', e::text) from jsonb_array_elements(public.master_today(now())->'tasks') e where e->>'ref' = 'held';
update public.master_settings set away_until = '2027-01-22' where one;
select pg_temp.say('a day away: only what cannot wait', j->>'stage' = 'away' and pg_temp.has(j, 'held') and not exists (select 1 from jsonb_array_elements(j->'tasks') e where e->>'ref' like 'task:%') and jsonb_array_length(j->'tasks') <= 3, j::text) from public.master_today('2027-01-21 04:30Z') j;
update public.master_settings set away_until = null where one;
-- 3. One message a morning, at 06:30, in winter and in summer.
select pg_temp.say('not before 06:30', not public.master_today_send('2027-01-20 04:25Z'));
select pg_temp.say('at 06:30', public.master_today_send('2027-01-20 04:30Z'));
select pg_temp.say('not twice', not public.master_today_send('2027-01-20 04:35Z'));
select pg_temp.say('in summer 06:30 is 03:30 UTC, in the middle of the night''s work', (public.master_tick('2027-07-01 03:30Z')->>'today')::boolean);
select pg_temp.say('it is urgent, so the quiet hours do not keep it back', o.urgent and o.send_after <= o.created_at) from public.owner_channel_outbox o where o.kind = 'today' limit 1;
select public.owner_channel_collect('2027-01-20 07:30Z');
select pg_temp.say('the summary of 09:00 stays silent that day', count(*) = 1) from public.owner_channel_outbox where dedupe = 'summary:2027-01-20';
update public.master_settings set today_on = false where one; select pg_temp.say('switched off: nothing', not public.master_today_send('2027-01-25 04:30Z')); update public.master_settings set today_on = true where one;
-- 4. The buttons.
do $$ declare a uuid; n bigint; begin
  select id into a from public.owner_actions where type = 'master_today' order by created_at limit 1; select count(*) into n from public.master_tasks where state = 'open';
  perform pg_temp.say('it has buttons while it holds tasks of its own list', a is not null and n = 2);
  update public.owner_actions set choice = 'later', decided_at = '2027-01-20 05:00Z' where id = a; perform pg_temp.say('"Tomorrow" moves them one day', (select bool_and(next_at = '2027-01-21 04:00+02') from public.master_tasks));
  perform public.master_today_send('2027-01-21 04:30Z'); select id into a from public.owner_actions where type = 'master_today' and choice is null order by created_at desc limit 1;
  update public.owner_actions set choice = 'done', decided_at = now() where id = (select id from public.owner_actions where type = 'master_today' and choice is null and payload->'tasks' @> (select to_jsonb(array['task:' || min(id)]) from public.master_tasks) order by expires_at desc limit 1);
  perform pg_temp.say('"All done" closes them', (select count(*) from public.master_tasks where state = 'open') = 0); end $$;
-- 5. Questions.
select public.master_question_note('telegram', 'call 0501234567 or a@b.com, what sells?', 'x', false);
select pg_temp.say('no number and no address stays in a question', words = 'call … or … what sells?' , words) from public.master_questions order by id desc limit 1;
select pg_temp.say('the facts for the answers hold no customer', j::text !~* '(0501234567|phone_hash|"phone"|"contact"|"address")' and j ? 'state' and j ? 'today' and j ? 'decisions', left(j::text, 100)) from public.master_answer_facts() j;
select set_config('request.jwt.claims', jsonb_build_object('sub', linked_by, 'role', 'authenticated')::text, true), set_config('request.jwt.claim.sub', linked_by::text, true) from public.owner_channel;
select pg_temp.say('the owner says when they are away', (public.owner_master_set('away', (current_date + 3)::text)->>'away_until')::date = current_date + 3);
do $$ begin perform public.owner_master_set('checkout_enabled', 'on'); perform pg_temp.say('and can set nothing else there', false); exception when invalid_parameter_value then perform pg_temp.say('and can set nothing else there', true); end $$;
do $$ declare v text; begin select string_agg(what || coalesce(' [' || got || ']', ''), E'\n') into v from seen where not ok; if v is not null then raise exception 'FAILED: %', v; end if; if (select count(*) from seen) < 28 then raise exception 'only % checks ran', (select count(*) from seen); end if; end $$;
rollback;
