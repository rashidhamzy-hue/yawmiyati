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
CREATE OR REPLACE FUNCTION public.master_facts(p_store text, p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;
drop function public.owner_master_exam(integer, integer, integer, integer, integer, bigint), public.owner_master_ai(text, text, bigint, bigint), public.master_ai_settle(text, bigint, bigint, timestamptz), public.master_ai_take(text, bigint, boolean, timestamptz), public.master_exam_ok(), public.master_model_state();
drop table public.master_ai_days, public.master_ai_limits; drop function public.master_ai_limits_fit();
alter table public.master_settings drop column model_on, drop column exam, drop column exam_until;
