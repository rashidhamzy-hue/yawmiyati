-- Session 6: products the owner approved that are not on the store from that build (approved before "approve = publish"
-- existed, or left out by a publish check). The owner page shows them with one button; nothing is published by itself.
-- Everything the owner page needs to draw a store's three steps, in one call.
create or replace function public.owner_home(p_store text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_last timestamptz; v_max integer;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  select max(synced_at) into v_last from public.taager_catalog where market = p_store;
  select stock_max_age_hours into v_max from public.brain_settings where store_code = p_store;
  return jsonb_build_object(
    'store', p_store,
    'visible', (select catalog_release_enabled from public.stores where code = p_store),
    'checkout', (select checkout_enabled from public.stores where code = p_store),
    'sync', jsonb_build_object('last_sync_at', v_last, 'max_age_hours', coalesce(v_max, 72),
      'hours_left', case when v_last is null then null else round((coalesce(v_max, 72) - extract(epoch from (now() - v_last)) / 3600.0)::numeric, 1) end,
      'products', (select count(*) from public.taager_catalog where market = p_store)),
    'on_store', (select jsonb_build_object('products', count(*), 'visible', count(*) filter (where s.hidden_reason is null)) from public.brain_listing_state(p_store) s),
    'builds', coalesce((select jsonb_agg(b order by b.created_at desc) from (
        select r.id, r.stage, r.status, r.progress, r.error, r.created_at, r.updated_at, r.finished_at, r.summary->'budget_stop' as budget_stop, r.summary->'build' as build,
               (select count(*) from public.brain_product_analysis a where a.run_id = r.id and a.stage = 'selected' and a.owner_decision is null) as waiting,
               -- Approved, but not on the store from this build: approved before "approve = publish" existed, or left out by a publish check.
               (select count(*) from public.brain_product_analysis a where a.run_id = r.id and a.stage = 'selected' and a.owner_decision = 'approved'
                  and not exists (select 1 from public.brain_listings bl where bl.store_code = p_store and bl.run_id = r.id and bl.taager_product_id = a.product_id)) as approved_waiting
          from public.brain_runs r where r.store_code = p_store and (r.status in ('running', 'paused_budget', 'awaiting_review') or r.updated_at > now() - interval '2 days')
         order by r.created_at desc limit 6) b), '[]'::jsonb),
    'budget', public.brain_budget_state_core(),
    'store_today_microusd', public.brain_spent_today(p_store),
    'store_daily_cap_microusd', (select daily_budget_microusd from public.brain_settings where store_code = p_store),
    'health', (select jsonb_build_object('checked_at', h.checked_at, 'trigger', h.trigger, 'ok', h.ok, 'results', h.results) from public.brain_health h order by h.checked_at desc limit 1));
end $$;
revoke all on function public.owner_home(text) from public, anon;
grant execute on function public.owner_home(text) to authenticated;

-- The scheduled smoke test runs twice a week (Monday and Thursday) instead of daily: every deploy already runs it, and
-- at about $0.03 a run a daily schedule would take $0.90 of a $30 month.
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('yawmiyati-brain-smoke', '50 2 * * 1,4', 'select public.brain_smoke_kick();');
  end if;
end $$;
