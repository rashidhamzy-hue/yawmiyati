-- "Today", the answers and the timetable of the Master Agent, gone. Undoes supabase/migrations/20270203120000_master_day.sql. The newest undo file first (README.md).
-- The summary of 09:00 comes back by itself the next morning.
do $$ begin if to_regclass('public.master_ai_limits') is not null then raise exception 'undo master-model first'; end if; end $$;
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
delete from public.owner_channel_outbox o where o.kind = 'today';
delete from public.owner_actions where type = 'master_today';
delete from public.owner_action_types where type = 'master_today';
delete from public.master_tasks where ref in ('owner:backup', 'owner:workers');
drop function public.owner_master_asked(text, text, boolean), public.owner_master_set(text, text), public.master_question_note(text, text, text, boolean), public.master_answer_facts(timestamptz), public.master_today_send(timestamptz), public.master_tell_today(jsonb, timestamptz), public.master_today(timestamptz),
  public.master_need(text, timestamptz), public.master_stage(timestamptz);
drop table public.master_timetable, public.master_settings;
revoke select on public.tracking_switches from master_agent;
