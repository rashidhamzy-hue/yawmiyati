-- A late Taager sync no longer empties a store (owner, 28 Dec 2026; docs/handoff/SAFETY-NET.md).
--   24 hours without a sync in Iraq, 48 elsewhere ("late"):   ads pause, no new ad test, products that were nearly out are hidden.
--   72 hours (brain_settings.stock_max_age_hours) ("closed"): ordering stops; the pages stay.
-- The owner's own ordering switch is never touched: the next sync opens ordering again by itself. Telegram says each step once.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

-- ------------------------------------------------------------------ the last sync and its step
-- The last sync is the moment from which at least half of the products on sale were read: a stray reading of a few products is not a
-- sync, and a product Taager took off its list does not make the store look late.
create function public.store_last_sync(p_store text) returns timestamptz language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select percentile_disc(0.5) within group (order by t.synced_at desc) from public.brain_listings b
       join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id) and l.status = 'published'
       join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) where b.store_code = p_store and b.paused is null),
    (select max(t.synced_at) from public.taager_catalog t where t.market = p_store))
$$;
create function public.store_sync_late_hours(p_store text) returns integer language sql immutable set search_path = '' as $$
  -- Taager gives no quantities for Iraq, so its stock is trusted for one day only.
  select case when p_store = 'iq' then 24 else 48 end
$$;
-- 'fresh', 'late' or 'closed'. A store that never had a sync has nothing on sale: 'fresh'.
create function public.store_sync_step(p_store text, p_now timestamptz default now()) returns text language sql stable security definer set search_path = '' as $$
  select case when x.at is null then 'fresh'
              when x.at <= p_now - make_interval(hours => coalesce((select b.stock_max_age_hours from public.brain_settings b where b.store_code = p_store), 72)) then 'closed'
              when x.at <= p_now - make_interval(hours => public.store_sync_late_hours(p_store)) then 'late'
              else 'fresh' end from (select public.store_last_sync(p_store) as at) x
$$;
revoke all on function public.store_last_sync(text), public.store_sync_step(text, timestamptz), public.store_sync_late_hours(text) from public, anon, authenticated;
grant execute on function public.store_last_sync(text), public.store_sync_step(text, timestamptz), public.store_sync_late_hours(text) to service_role;
comment on function public.store_sync_step(text, timestamptz) is 'fresh, late (24 h in Iraq, 48 h elsewhere) or closed (72 h) by the store''s last Taager sync.';

-- ------------------------------------------------------------------ what a late store hides
-- Old: every product hidden once its own reading is 72 hours old. New: only one the last sync did not read either (12 hours apart).
select pg_temp.swap('public.brain_listing_state_base(text)', $o$     order by fb.completed_at desc limit 1
  )$o$, $n$     order by fb.completed_at desc limit 1
  ), sync as materialized (select public.store_last_sync(p_store) as at, public.store_sync_step(p_store) as step)$n$);
select pg_temp.swap('public.brain_listing_state_base(text)', $o$then 'stale_sync'
      when not t.orderable then case when t.item_type = 'bundle' and t.detail is null then 'bundle_contents_changed' else 'out_of_stock' end$o$,
$n$and t.synced_at < sy.at - interval '12 hours' then 'stale_sync'
      when not t.orderable then case when t.item_type = 'bundle' and t.detail is null then 'bundle_contents_changed' else 'out_of_stock' end
      when sy.step <> 'fresh' and public.taager_nearly_out(t) then 'few_left_old_sync'$n$);
select pg_temp.swap('public.brain_listing_state_base(text)', $o$  left join full_sync fs on true$o$, $n$  left join full_sync fs on true
  cross join sync sy$n$);
-- The snapshot is rebuilt at the moment a store becomes late, not up to an hour after it.
select pg_temp.swap('public.public_snapshot_refresh(text)', $o$      where b.store_code = p_store and t.synced_at + make_interval(hours => bs.stock_max_age_hours) > now())) into v_hard;$o$,
$n$      where b.store_code = p_store and t.synced_at + make_interval(hours => bs.stock_max_age_hours) > now()),
    (select case when x.at > now() then x.at end from (select public.store_last_sync(p_store) + make_interval(hours => public.store_sync_late_hours(p_store)) as at) x)) into v_hard;$n$);

-- Products hidden by the late step still belong on the order site: they come back with the next sync.
select pg_temp.swap('public.woo_site_apply(text, text[], jsonb)', $o$'below_supplier_cost', 'stale_sync',$o$, $n$'below_supplier_cost', 'stale_sync', 'few_left_old_sync',$n$);

-- ------------------------------------------------------------------ ordering
-- "why" tells the shop page which sentence to show: 'off' the owner's switch, 'sync' the prices and stock are too old to take an order.
create or replace function public.order_checkout_state(p_store text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('market', p_store, 'checkout', x.on_ and not x.old, 'why', case when not x.on_ then 'off' when x.old then 'sync' end)
    from (select coalesce((select s.checkout_enabled and s.catalog_release_enabled from public.stores s where s.code = p_store), false) as on_,
                 public.store_sync_step(p_store) = 'closed' as old) x
$$;
select pg_temp.swap('public.order_begin(text, uuid, text, text, text, text, jsonb, jsonb, jsonb)',
  $o$s.checkout_enabled and s.catalog_release_enabled) then$o$, $n$s.checkout_enabled and s.catalog_release_enabled) or public.store_sync_step(p_store) = 'closed' then$n$);

-- ------------------------------------------------------------------ ads
-- In the part that waits for no price check (20261231170000): a late store's ads stop with the settings and limits.
select pg_temp.swap('public.ads_blocker_settings(public.ad_campaigns, timestamptz)', $o$  if c.listing_id is null then
    select x.state into v_video$o$, $n$  if public.store_sync_step(c.store_code, p_now) <> 'fresh' then return 'sync_late'; end if;
  if c.listing_id is null then
    select x.state into v_video$n$);
select pg_temp.swap('public.ads_propose(text, text, uuid[], text[], numeric, text[], text, timestamptz)', $o$cardinality(p_videos) <> cardinality(p_names) then return null; end if;$o$,
  $n$cardinality(p_videos) <> cardinality(p_names) then return null; end if;
  if public.store_sync_step(p_store, p_now) <> 'fresh' then return null; end if;$n$);

-- ------------------------------------------------------------------ Telegram: each step once
-- Uses the plain "title and lines" message the channel already knows (kind ads_note), so no function has to change with this migration.
create function public.owner_sync_steps(p_now timestamptz) returns integer language plpgsql security definer set search_path = '' as $$
declare s record; v_late text[] := '{}'; v_closed text[] := '{}'; v_step text; v_last timestamptz; v_hours integer; v_few integer; v_ordering boolean := false; n integer := 0;
begin
  for s in select st.code, st.checkout_enabled, st.catalog_release_enabled, case st.code when 'sa' then 'Saudi Arabia' when 'ae' then 'UAE' when 'om' then 'Oman' when 'eg' then 'Egypt' when 'iq' then 'Iraq' else upper(st.code) end as name
             from public.stores st order by st.code loop
    v_step := case when s.catalog_release_enabled and exists (select 1 from public.brain_listings b where b.store_code = s.code and b.paused is null) then public.store_sync_step(s.code, p_now) else 'fresh' end;
    v_last := public.store_last_sync(s.code); v_hours := floor(extract(epoch from p_now - v_last) / 3600);
    -- The two problems stay open until the next sync, so neither step is told twice; a store found closed at once is told that only.
    if public.owner_channel_problem(p_now, 'sync_late:' || s.code, 'sync_late', s.code, v_step <> 'fresh', jsonb_build_object('hours', v_hours)) and v_step = 'late' then
      select count(*) into v_few from public.brain_listings b join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id) and l.status = 'published'
        join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) where b.store_code = s.code and b.paused is null and public.taager_nearly_out(t);
      v_late := v_late || (s.name || ': last sync ' || v_hours || ' hours ago. ' || case v_few when 0 then 'No product was nearly out, so nothing is hidden.' when 1 then '1 product that was nearly out is hidden.' else v_few || ' products that were nearly out are hidden.' end);
    end if;
    if public.owner_channel_problem(p_now, 'sync_closed:' || s.code, 'sync_closed', s.code, v_step = 'closed', jsonb_build_object('hours', v_hours)) then
      v_closed := v_closed || (s.name || ': last sync ' || v_hours || ' hours ago.' || case when s.checkout_enabled then '' else ' (Ordering is off there anyway.)' end); v_ordering := v_ordering or s.checkout_enabled;
    end if;
  end loop;
  if cardinality(v_late) > 0 then
    perform public.owner_channel_put(p_now, 'ads_note', null, 'sync:late:' || extract(epoch from p_now)::bigint, jsonb_build_object('title', 'Taager sync is late', 'lines', to_jsonb(v_late
      || array['', 'Ads there are paused and no new ad test starts. Everything else stays on sale until 72 hours after the last sync; then ordering stops.', '', 'Open Taager and press the sync bookmark. Hidden products come back by themselves. Paused ads wait for your tap.']))); n := n + 1;
  end if;
  if cardinality(v_closed) > 0 then
    perform public.owner_channel_put(p_now, 'ads_note', null, 'sync:closed:' || extract(epoch from p_now)::bigint, jsonb_build_object('title', case when v_ordering then 'Ordering stopped: the Taager sync is too old' else 'The Taager sync is too old for orders' end, 'lines', to_jsonb(v_closed
      || array['', 'The pages stay open, but nobody can order, because stock and costs are not known any more.', '', 'Open Taager and press the sync bookmark. Ordering opens again by itself after it.'])), v_ordering); n := n + 1;
  end if;
  return n;
end $$;
revoke all on function public.owner_sync_steps(timestamptz) from public, anon, authenticated;
grant execute on function public.owner_sync_steps(timestamptz) to service_role;

-- The old warning ("products start to hide in 24 hours") is replaced by the two steps.
do $$
declare v text := pg_get_functiondef('public.owner_channel_checks(timestamptz)'::regprocedure); a integer; b integer;
begin
  a := position('    -- Taager sync: a day before the first products would hide' in v); b := position('    -- The nightly run (03:20 to 03:56 UTC)' in v);
  if a = 0 or b < a or b - a > 2500 then raise exception 'owner_channel_checks: the sync block was not found (% %)', a, b; end if;
  v := left(v, a - 1) || substr(v, b);
  if position('  for k in select jsonb_object_keys(v_told) loop' in v) = 0 then raise exception 'owner_channel_checks: no end block'; end if;
  execute replace(v, '  for k in select jsonb_object_keys(v_told) loop', '  n := n + public.owner_sync_steps(p_now);' || chr(10) || '  for k in select jsonb_object_keys(v_told) loop');
end $$;
-- Products hidden by the late step were told by it: they are not "lost" a second time.
select pg_temp.swap('public.owner_channel_checks(timestamptz)', $o$where l.hidden_reason is null or l.hidden_reason = 'in_family';$o$, $n$where l.hidden_reason is null or l.hidden_reason in ('in_family', 'few_left_old_sync');$n$);
