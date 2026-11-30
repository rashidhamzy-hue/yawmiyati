-- Session 6: the simple owner page. One answer for the three steps of a store, and "approve = publish".

-- Approving a product publishes it: one decision, one transaction. The same checks as before decide what may be
-- published (wording to fix, no pictures, price at or below Taager's cost are left out with their reason), and the
-- store's visibility switch and every read-time check still decide what a visitor sees.
create or replace function public.brain_approve_publish(p_store text, p_run uuid, p_items jsonb default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare n integer; r jsonb;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  n := public.brain_decide(p_store, p_run, 'approved', p_items);
  r := public.brain_publish_approved(p_store, p_run);
  return coalesce(r, '{}'::jsonb) || jsonb_build_object('approved', n);
end $$;
revoke all on function public.brain_approve_publish(text, uuid, jsonb) from public, anon;
grant execute on function public.brain_approve_publish(text, uuid, jsonb) to authenticated;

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
               (select count(*) from public.brain_product_analysis a where a.run_id = r.id and a.stage = 'selected' and a.owner_decision is null) as waiting
          from public.brain_runs r where r.store_code = p_store and (r.status in ('running', 'paused_budget', 'awaiting_review') or r.updated_at > now() - interval '2 days')
         order by r.created_at desc limit 6) b), '[]'::jsonb),
    'budget', public.brain_budget_state_core(),
    'store_today_microusd', public.brain_spent_today(p_store),
    'store_daily_cap_microusd', (select daily_budget_microusd from public.brain_settings where store_code = p_store),
    'health', (select jsonb_build_object('checked_at', h.checked_at, 'trigger', h.trigger, 'ok', h.ok, 'results', h.results) from public.brain_health h order by h.checked_at desc limit 1));
end $$;
revoke all on function public.owner_home(text) from public, anon;
grant execute on function public.owner_home(text) to authenticated;
