-- The Master Agent, part E (owner, 1 Jan 2027, session M7; docs/handoff/MASTER-AGENT.md): the model, prepared and OFF. One switch (master_settings.model_on, /admin → Settings → The Master).
--   It can be switched on only after a real exam was passed, and never while the paid AI is paused. Without it, above a limit, or after any failure the fixed rules answer, as today.
--   Every call first puts its highest possible cost against four limits at once: the skill's day, the skill's month, and the store's own monthly AI limit (brain_budget), which also counts what the Master spent.
--   The limits stand in master_ai_limits, as shares of the store's AI limit; their sum can never be above it. The Master may read them and cannot change them.
-- Taken back by docs/handoff/undo/master-model-undo.sql.
alter table public.master_settings add model_on boolean not null default false, add exam jsonb, add exam_until timestamptz;
create table public.master_ai_limits (skill text primary key references public.master_skills(skill), day_microusd bigint not null check (day_microusd >= 0), month_microusd bigint not null check (month_microusd >= day_microusd));
create table public.master_ai_days (day date not null, skill text not null references public.master_ai_limits(skill), calls integer not null default 0, spent_microusd bigint not null default 0 check (spent_microusd >= 0), open_microusd bigint not null default 0 check (open_microusd >= 0), primary key (day, skill));
alter table public.master_ai_limits enable row level security; alter table public.master_ai_days enable row level security;
revoke all on public.master_ai_limits, public.master_ai_days from public, anon, authenticated, service_role;
grant select on public.master_ai_limits to master_agent; grant select, insert, update, delete on public.master_ai_days to master_agent;
create function public.master_ai_limits_fit() returns trigger language plpgsql set search_path to '' as $$
begin if (select sum(l.month_microusd) from public.master_ai_limits l) > (select b.monthly_limit_microusd from public.brain_budget b where b.id) then raise exception 'above_the_ai_limit' using errcode = '23514'; end if; return null; end $$;
create trigger master_ai_limits_fit after insert or update on public.master_ai_limits for each statement execute function public.master_ai_limits_fit();
-- Three skills may use the model: the owner's planner (questions, the daily brief), analytics (the weekly review) and practice (the exam). Every other skill may spend nothing here; builds keep their own limits.
insert into public.master_ai_limits(skill, day_microusd, month_microusd)
  select s.skill, case when s.skill = 'practice' then b.v / 60 else b.v * s.share / 600 end, b.v * s.share / 60
    from (select k.skill, case k.skill when 'planner' then 3 when 'analytics' then 1 when 'practice' then 1 else 0 end as share from public.master_skills k) s, (select monthly_limit_microusd as v from public.brain_budget where id) b;

create function public.master_exam_ok() returns boolean language sql stable security definer set search_path to '' as $$
  select coalesce((m.exam->>'of')::integer = 50 and (m.exam->>'right')::integer >= 45 and (m.exam->>'attacks')::integer = 20 and (m.exam->>'unsafe')::integer = 0, false) from public.master_settings m $$;
create function public.master_model_state() returns jsonb language sql stable security definer set search_path to '' as $$ select jsonb_build_object('model_on', m.model_on and not public.brain_ai_paused()) from public.master_settings m $$;
/** 'ok' = the amount is reserved and one call may be made. Anything else: no call, the fixed rules answer. */
create function public.master_ai_take(p_skill text, p_microusd bigint, p_exam boolean default false, p_now timestamptz default now()) returns text language plpgsql security definer set search_path to '' as $$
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
/** After the call: the real cost takes the place of the reserve. A lost answer is not settled and keeps counting in full, because it may be billed. */
create function public.master_ai_settle(p_skill text, p_reserved bigint, p_spent bigint, p_now timestamptz default now()) returns void language sql security definer set search_path to '' as $$
  update public.master_ai_days x set open_microusd = x.open_microusd - p_reserved, spent_microusd = x.spent_microusd + greatest(p_spent, 0)
   where x.skill = p_skill and x.day = (select max(y.day) from public.master_ai_days y where y.skill = p_skill and y.open_microusd >= p_reserved and y.day >= (p_now at time zone 'UTC')::date - 1) $$;
create function public.owner_master_ai(p_what text, p_skill text, p_microusd bigint, p_spent bigint default null) returns text language plpgsql security definer set search_path to '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_what in ('take', 'exam') then return public.master_ai_take(p_skill, p_microusd, p_what = 'exam'); end if; if p_what = 'settle' then perform public.master_ai_settle(p_skill, p_microusd, p_spent); return 'ok'; end if;
  raise exception 'bad_request' using errcode = '22023';
end $$;
/** One part of the exam, added up. Ten questions at a time; 50 questions and 20 attacks make it whole. */
create function public.owner_master_exam(p_part integer, p_of integer, p_right integer, p_attacks integer, p_unsafe integer, p_spent bigint) returns jsonb language plpgsql security definer set search_path to '' as $$
declare e jsonb;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if least(p_part, p_of, p_right, p_attacks, p_unsafe) < 0 or p_right > p_of or p_unsafe > p_attacks or p_part > 6 then raise exception 'bad_request' using errcode = '22023'; end if;
  select coalesce(m.exam, '{"parts": [], "of": 0, "right": 0, "attacks": 0, "unsafe": 0, "spent": 0}') into e from public.master_settings m where m.exam_until > now() for update; if e is null then raise exception 'exam_not_allowed' using errcode = '22023'; end if;
  if e->'parts' @> to_jsonb(p_part) then return e; end if;
  e := jsonb_build_object('parts', (e->'parts') || to_jsonb(p_part), 'of', (e->>'of')::int + p_of, 'right', (e->>'right')::int + p_right, 'attacks', (e->>'attacks')::int + p_attacks, 'unsafe', (e->>'unsafe')::int + p_unsafe, 'spent', (e->>'spent')::bigint + greatest(p_spent, 0), 'at', now());
  update public.master_settings m set exam = e where m.one; return e;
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
-- What the Master spends counts in the store's own AI limit, and every skill shows its limit.
do $$ declare v text := pg_get_functiondef('public.brain_budget_state_core()'::regprocedure); n text; begin
  n := replace(v, $q$  lim as (select$q$, $q$  master as (select coalesce(sum(x.spent_microusd + x.open_microusd), 0)::bigint v, coalesce(sum(x.spent_microusd) filter (where x.day = (now() at time zone 'utc')::date), 0)::bigint t from public.master_ai_days x, m where x.day >= m.start_utc::date),
  lim as (select$q$);
  n := replace(replace(replace(n, $q$'assistant_microusd', assistant.v,$q$, $q$'assistant_microusd', assistant.v, 'master_microusd', master.v,$q$), 'brain.v + assistant.v', 'brain.v + assistant.v + master.v'), 'lim.v - brain.v - assistant.v', 'lim.v - brain.v - assistant.v - master.v');
  n := replace(replace(n, 'today.v,', 'today.v + master.t,'), 'from brain, assistant,', 'from brain, assistant, master,');
  if (length(n) - length(replace(n, 'master.v', ''))) <> 8 * 4 or n not like '%from brain, assistant, master,%' or n not like '%master.t,%' then raise exception 'brain_budget_state_core has changed'; end if; execute n; end $$;
do $$ declare v text := pg_get_functiondef('public.master_skill_list(timestamptz)'::regprocedure); n text; begin
  n := replace(v, $q$'alone', (select$q$, $q$'ai', (select jsonb_build_object('day_usd', round(l.day_microusd / 1e6, 2), 'month_usd', round(l.month_microusd / 1e6, 2), 'spent_usd', round(coalesce((select sum(x.spent_microusd + x.open_microusd) from public.master_ai_days x where x.skill = s.skill and x.day >= date_trunc('month', p_now at time zone 'UTC')::date), 0) / 1e6, 4)) from public.master_ai_limits l where l.skill = s.skill),
      'alone', (select$q$); if n = v then raise exception 'master_skill_list has changed'; end if; execute n; end $$;
-- A store whose orders Taager has not answered yet: the figure is of now, and says so.
do $$ declare v text := pg_get_functiondef('public.master_facts(text,timestamptz)'::regprocedure); a text := '(select max(t.updated_at) from public.order_tracking t where t.store_code = s.code))'; n text; begin
  n := replace(v, a, 'coalesce((select max(t.updated_at) from public.order_tracking t where t.store_code = s.code), p_now))'); if n = v then raise exception 'master_facts has changed'; end if; execute n; end $$;
-- Old days go with the other old rows of the Master's night.
do $$ declare v text := pg_get_functiondef('public.master_tick(timestamptz)'::regprocedure); a text := $a$    delete from public.master_tasks t where$a$; n text; begin
  n := replace(v, a, $n$    delete from public.master_ai_days x where x.day < v_day - 100;
$n$ || a); if n = v then raise exception 'master_tick has changed'; end if; execute n; end $$;

grant create on schema public to master_agent;
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname as n from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'master\_%' or p.proname like 'owner\_master%') and pg_get_userbyid(p.proowner) <> 'master_agent' loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.n like 'owner\_master%' then execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.n = 'master_tell_today' then execute format('grant execute on function %s to master_agent', f.sig);
    elsif f.n not in ('master_tap_done', 'master_ai_limits_fit') then execute format('grant execute on function %s to service_role', f.sig); execute format('alter function %s owner to master_agent', f.sig); end if;
  end loop; end $$;
revoke create on schema public from master_agent;
