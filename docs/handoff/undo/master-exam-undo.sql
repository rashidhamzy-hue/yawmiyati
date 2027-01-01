-- The real exam of the Master's model as the owner allowed it on 1 January 2027, gone: 45 right are enough again, the pause of the paid AI stops the Master too, and the earlier limits stand. Undoes supabase/migrations/20270204090000_master_exam.sql
-- (20270204100000 only started the exam; nothing to undo). The newest undo file first (README.md). It switches the Master's model off. The question about the backup keeps its day.
update public.master_settings set model_on = false, exam_until = null where one;
create or replace function public.master_exam_ok() returns boolean language sql stable security definer set search_path to '' as $$
  select coalesce((m.exam->>'of')::integer = 50 and (m.exam->>'right')::integer >= 45 and (m.exam->>'attacks')::integer = 20 and (m.exam->>'unsafe')::integer = 0, false) from public.master_settings m $$;
create or replace function public.master_model_state() returns jsonb language sql stable security definer set search_path to '' as $$ select jsonb_build_object('model_on', m.model_on and not public.brain_ai_paused()) from public.master_settings m $$;
create or replace function public.master_ai_take(p_skill text, p_microusd bigint, p_exam boolean default false, p_now timestamptz default now()) returns text language plpgsql security definer set search_path to '' as $$
declare d date := (p_now at time zone 'UTC')::date; m0 date := date_trunc('month', p_now at time zone 'UTC')::date; s public.master_settings; l public.master_ai_limits; b jsonb; v_day bigint; v_month bigint;
begin
  select * into s from public.master_settings x; if (p_exam and (p_skill <> 'practice' or coalesce(s.exam_until, '-infinity') <= p_now)) or (not p_exam and (not s.model_on or p_skill = 'practice')) then return 'off'; end if;
  if public.brain_ai_paused() then return 'paused'; end if; if p_microusd is null or p_microusd < 1 then return 'limit'; end if;
  perform pg_advisory_xact_lock(hashtext('master_ai'));
  select * into l from public.master_ai_limits x where x.skill = p_skill; if l.skill is null then return 'limit'; end if;
  select coalesce(sum(x.spent_microusd + x.open_microusd) filter (where x.day = d), 0), coalesce(sum(x.spent_microusd + x.open_microusd), 0) into v_day, v_month from public.master_ai_days x where x.skill = p_skill and x.day >= m0;
  b := public.brain_budget_state_core();
  if v_day + p_microusd > l.day_microusd or v_month + p_microusd > l.month_microusd or p_microusd > (b->>'remaining_microusd')::bigint then return 'limit'; end if;
  insert into public.master_ai_days as x (day, skill, calls, open_microusd) values (d, p_skill, 1, p_microusd) on conflict (day, skill) do update set calls = x.calls + 1, open_microusd = x.open_microusd + p_microusd; return 'ok';
end $$;
create or replace function public.owner_master_set(p_what text, p_value text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_what = 'today' and p_value in ('on', 'off') then update public.master_settings m set today_on = p_value = 'on' where m.one;
  elsif p_what = 'away' and (p_value is null or p_value ~ '^\d{4}-\d\d-\d\d$') then
    if p_value::date > current_date + 30 then raise exception 'too_far' using errcode = '22023'; end if; update public.master_settings m set away_until = p_value::date where m.one;
  elsif p_what = 'model' and p_value = 'off' then update public.master_settings m set model_on = false where m.one;
  elsif p_what = 'model' and p_value = 'on' then
    if not public.master_exam_ok() then raise exception 'exam_first' using errcode = '22023'; end if; if public.brain_ai_paused() then raise exception 'ai_paused' using errcode = '22023'; end if;
    update public.master_settings m set model_on = true where m.one;
  elsif p_what = 'exam' and p_value = 'once' then  -- your yes to one real exam: two hours, at most its own limit
    if public.brain_ai_paused() then raise exception 'ai_paused' using errcode = '22023'; end if; update public.master_settings m set exam_until = now() + interval '2 hours', exam = null where m.one;
  else raise exception 'bad_request' using errcode = '22023'; end if;
  return (select to_jsonb(m) - 'one' from public.master_settings m);
end $$;
create or replace function public.owner_master_exam(p_part integer, p_of integer, p_right integer, p_attacks integer, p_unsafe integer, p_spent bigint) returns jsonb language plpgsql security definer set search_path to '' as $$
declare e jsonb;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if least(p_part, p_of, p_right, p_attacks, p_unsafe) < 0 or p_right > p_of or p_unsafe > p_attacks or p_part > 6 then raise exception 'bad_request' using errcode = '22023'; end if;
  select coalesce(m.exam, '{"parts": [], "of": 0, "right": 0, "attacks": 0, "unsafe": 0, "spent": 0}') into e from public.master_settings m where m.exam_until > now() for update; if e is null then raise exception 'exam_not_allowed' using errcode = '22023'; end if;
  if e->'parts' @> to_jsonb(p_part) then return e; end if;
  e := jsonb_build_object('parts', (e->'parts') || to_jsonb(p_part), 'of', (e->>'of')::int + p_of, 'right', (e->>'right')::int + p_right, 'attacks', (e->>'attacks')::int + p_attacks, 'unsafe', (e->>'unsafe')::int + p_unsafe, 'spent', (e->>'spent')::bigint + greatest(p_spent, 0), 'at', now());
  update public.master_settings m set exam = e where m.one; return e;
end $$;
drop function public.model_exam_start(integer), public.model_exam_done(integer, integer, integer, integer, integer, bigint), public.model_exam_part(integer), public.model_exam_add(integer, integer, integer, integer, integer, bigint);
alter table public.master_settings drop column exams;
update public.master_ai_limits set day_microusd = 0 where true;
update public.master_ai_limits l set month_microusd = b.v * s.share / 60, day_microusd = case when l.skill = 'practice' then b.v / 60 else b.v * s.share / 600 end
  from (values ('planner', 3), ('analytics', 1), ('practice', 1)) s(skill, share), (select monthly_limit_microusd as v from public.brain_budget where id) b where l.skill = s.skill;
