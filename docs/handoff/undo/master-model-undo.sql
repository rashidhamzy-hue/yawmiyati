-- The model of the Master Agent, its limits and its exam, gone. Undoes supabase/migrations/20270203130000_master_model.sql. The newest undo file first (README.md).
-- Lost: what the Master's own AI calls cost (the store's monthly figure gets smaller by that), and the result of the exam.
create or replace function public.owner_master_set(p_what text, p_value text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_what = 'today' and p_value in ('on', 'off') then update public.master_settings m set today_on = p_value = 'on' where m.one;
  elsif p_what = 'away' and (p_value is null or p_value ~ '^\d{4}-\d\d-\d\d$') then
    if p_value::date > current_date + 30 then raise exception 'too_far' using errcode = '22023'; end if; update public.master_settings m set away_until = p_value::date where m.one;
  else raise exception 'bad_request' using errcode = '22023'; end if;
  return (select to_jsonb(m) - 'one' from public.master_settings m);
end $$;
CREATE OR REPLACE FUNCTION public.brain_budget_state_core()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with m as (select date_trunc('month', now() at time zone 'utc') as start_utc),
  brain as (select coalesce(sum(l.cost_microusd), 0)::bigint v from public.brain_cost_ledger l, m where l.created_at >= m.start_utc at time zone 'utc'),
  today as (select coalesce(sum(l.cost_microusd), 0)::bigint v from public.brain_cost_ledger l where l.created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'),
  assistant as (select coalesce(sum(s.cost_microusd), 0)::bigint v from public.shopping_assistant_spend s, m where s.usage_day >= m.start_utc::date),
  reserved as (select coalesce(sum(greatest(0, coalesce((r.summary->>'reserved_microusd')::bigint, 0))), 0)::bigint v from public.brain_runs r where r.status in ('running', 'paused_budget')),
  lim as (select monthly_limit_microusd v from public.brain_budget where id)
  select jsonb_build_object('limit_microusd', lim.v, 'brain_microusd', brain.v, 'assistant_microusd', assistant.v, 'reserved_microusd', reserved.v,
    'spent_microusd', brain.v + assistant.v, 'today_microusd', today.v,
    'remaining_microusd', greatest(0, lim.v - brain.v - assistant.v - reserved.v), 'reached', brain.v + assistant.v + reserved.v >= lim.v,
    'month', to_char((select start_utc from m), 'YYYY-MM'))
  from brain, assistant, reserved, lim, today
$function$;
CREATE OR REPLACE FUNCTION public.master_skill_list(p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_agg(jsonb_build_object('skill', s.skill, 'name', s.name, 'does', s.does, 'reads', s.reads, 'test', s.test, 'walled', s.walled,
      'state', case when not s.enabled then 'off' when s.needs = 'orders' and not exists (select 1 from public.store_orders o where o.status <> 'refused') then 'waits_orders'
                    when s.needs = 'ads' and not exists (select 1 from public.ads_settings a where a.live) then 'waits_ads' else 'works' end,
      'alone', (select coalesce(jsonb_agg(a.what order by a.kind), '[]') from public.master_actions a where a.skill = s.skill and a.level = 'alone'),
      'tap', (select coalesce(jsonb_agg(a.what order by a.kind), '[]') from public.master_actions a where a.skill = s.skill and a.level = 'tap'),
      'never', (select coalesce(jsonb_agg(a.what order by a.kind), '[]') from public.master_actions a where a.skill = s.skill and a.level = 'never')) order by s.place) from public.master_skills s $function$;
CREATE OR REPLACE FUNCTION public.master_tick(p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v jsonb := '{}'; v_day date := (p_now at time zone 'UTC')::date; c public.master_clock;
begin
  select * into c from public.master_clock x for update skip locked;
  if c.one is null or c.ticked_at > p_now - interval '4 minutes' then return '{"skipped": true}'; end if;
  update public.master_clock x set ticked_at = p_now, last_error = null where x.one;
  -- "Today" reads little and may not wait for the night to end (in summer 06:30 in Beirut is 03:30 UTC).
  begin v := v || jsonb_build_object('today', public.master_today_send(p_now)); exception when others then update public.master_clock x set last_error = left('today: ' || sqlerrm, 300) where x.one; end;
  -- The night has the database for itself.
  if (p_now at time zone 'UTC')::time between time '03:12' and time '04:05' then return v || '{"night": true}'; end if;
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
end $function$;
drop function public.owner_master_exam(integer, integer, integer, integer, integer, bigint), public.owner_master_ai(text, text, bigint, bigint), public.master_ai_settle(text, bigint, bigint, timestamptz), public.master_ai_take(text, bigint, boolean, timestamptz), public.master_exam_ok(), public.master_model_state();
drop table public.master_ai_days, public.master_ai_limits; drop function public.master_ai_limits_fit();
alter table public.master_settings drop column model_on, drop column exam, drop column exam_until;
