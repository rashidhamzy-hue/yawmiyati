-- One true report of the state of every store (owner, 30 Dec 2026, docs/handoff/STATE-REPORT.md). Reads only. Every handoff takes its figures from here.
--   select public.store_state_report();        all stores the caller may see
--   select public.store_state_report('sa');    one store (faster)
-- For a signed-in owner (their own stores) and for a session, which reads the database directly. A visitor, a signed-in stranger and the website's own key get "forbidden".
-- It holds no cost, profit, limit, key or customer: only counts, dates, switches and the names of steps.
create function public.store_state_report(p_store text default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_session boolean := auth.uid() is null and session_user in ('postgres', 'supabase_admin'); v_stores jsonb := '{}'::jsonb; s record; v_db bigint := pg_database_size(current_database());
begin
  if not v_session and not exists (select 1 from public.stores x where public.brain_is_member(x.code)) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_store is not null and not exists (select 1 from public.stores x where x.code = p_store) then raise exception 'unknown_store' using errcode = '22023'; end if;
  for s in select x.* from public.stores x where (p_store is null or x.code = p_store) and (v_session or public.brain_is_member(x.code)) order by array_position(array['sa', 'ae', 'om', 'eg', 'iq'], x.code) loop
    v_stores := v_stores || jsonb_build_object(s.code, (
      with seen as materialized (select l.sku, l.hidden_reason from public.brain_listing_state(s.code) l),
      why as (select case when x.hidden_reason = 'paused' then 'paused: ' || coalesce(b.paused->>'kind', 'no reason') when x.hidden_reason = 'unpublished' and b.paused->>'kind' = 'retired' then 'retired' else x.hidden_reason end as reason, count(*) as n
                from seen x left join public.brain_listings b on (b.store_code, b.sku) = (s.code, x.sku) where x.hidden_reason is not null group by 1),
      night as (select h.checked_at, h.ok, (select coalesce(jsonb_agg(e->>'name'), '[]'::jsonb) from jsonb_array_elements(h.results) e where not (e->>'ok')::boolean) as failed
                  from public.brain_health h where h.store_code = s.code order by h.checked_at desc limit 1),
      waits as (select o.status, count(*) as n, min(o.created_at) as oldest from public.store_orders o where o.store_code = s.code and o.status in ('received', 'failed') and o.created_at < now() - interval '5 minutes' group by 1)
      select jsonb_build_object(
        'shown', s.catalog_release_enabled,
        'ordering', s.checkout_enabled,
        'on_sale', (select count(*) from seen where hidden_reason is null),
        'hidden', (select coalesce(sum(n), 0) from why),
        'hidden_why', (select coalesce(jsonb_object_agg(reason, n), '{}'::jsonb) from why),
        'last_sync', public.store_last_sync(s.code),
        'sync_age_hours', round((extract(epoch from now() - public.store_last_sync(s.code)) / 3600)::numeric, 1),
        'sync_step', public.store_sync_step(s.code),
        'held_files', (select count(*) from public.taager_sync_batches b where b.market = s.code and b.verdict = 'held'),
        'held_products', (select count(*) from public.taager_price_holds h where h.market = s.code),
        'stock_control', coalesce((select r.enabled from public.stock_rules r where r.store_code = s.code), false),
        'problems', (select coalesce(jsonb_agg(jsonb_build_object('problem', p.key, 'since', p.opened_at, 'steps', p.detail->'steps') order by p.opened_at), '[]'::jsonb)
                       from public.owner_channel_problems p where p.store_code = s.code and p.opened_at is not null and p.closed_at is null),
        'night', (select jsonb_build_object('at', n.checked_at, 'ok', n.ok, 'failed', n.failed) from night n),
        'rate', (select jsonb_build_object('per_usd', r.per_usd, 'as_of', r.as_of, 'kind', r.kind, 'days_old', current_date - r.as_of) from public.reporting_rates r where r.store_code = s.code),
        'orders_waiting', (select coalesce(sum(n), 0) from waits),
        'oldest_waiting', (select min(oldest) from waits))));
  end loop;
  return jsonb_build_object('at', now(), 'stores', v_stores,
    'database', jsonb_build_object('mb', round(v_db / 1048576.0), 'limit_mb', 500, 'percent', round(v_db / 1048576.0 / 5)),   -- the free plan's limit; change both numbers with the plan
    'other_problems', (select coalesce(jsonb_agg(jsonb_build_object('problem', p.key, 'since', p.opened_at) order by p.opened_at), '[]'::jsonb)
                         from public.owner_channel_problems p where p.store_code is null and p.opened_at is not null and p.closed_at is null));
end $$;
revoke all on function public.store_state_report(text) from public, anon, authenticated, service_role;
grant execute on function public.store_state_report(text) to authenticated;
