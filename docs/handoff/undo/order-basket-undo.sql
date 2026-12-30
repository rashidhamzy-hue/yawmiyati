-- UNDO of supabase/migrations/20270110090000_order_basket.sql (docs/handoff/ORDER-SPEED.md, section 5). Not a migration: to use it, copy it to
-- supabase/migrations/ under a new time and apply it with Staging SQL, AFTER the code before the change is deployed again (the new order code asks
-- order_basket). It puts every changed function back word for word; it removes no data. Tested: afterwards every function equals main's before the change.
create function pg_temp.swap(p_fn text, p_now text, p_back text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_now, ''))) / length(p_now);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_now, 90); end if;
  execute replace(d, p_now, p_back);
end $$;
select pg_temp.swap('public.brain_listing_state_base(text)', $n$  where b.store_code = p_store and ((select public.order_scope(p_store)) is null or b.listing_id = any((select public.order_scope(p_store))::uuid[]))
$n$, $o$  where b.store_code = p_store
$o$);
select pg_temp.swap('public.store_offer_state_compute(text)', $n$where o.store_code = p_store and o.kind = 'quantity' and o.quantity in (2, 3) and ((select public.order_scope(p_store)) is null or o.listing_id = any((select public.order_scope(p_store))::uuid[]))$n$, $o$where o.store_code = p_store and o.kind = 'quantity' and o.quantity in (2, 3)$o$);
select pg_temp.swap('public.store_listing_family_rows(text)', $n$  elsif public.order_part(p_store, 'state') is not null then
    return query select w.listing_id, w.slug, w.title, w.description, w.price_minor, w.currency, w.category, w.image, w.sku, w.hidden_reason, w.base_sku, w.units, w.head_listing_id, w.family_quantity
                   from jsonb_populate_recordset(null::public.snapshot_work_state, public.order_part(p_store, 'state')) w;
  else
$n$, $o$  else
$o$);
select pg_temp.swap('public.store_listing_costs(text)', $n$  elsif public.order_part(p_store, 'costs') is not null then
    return query select w.listing_id, w.slug, w.title, w.price_minor, w.cost_minor, w.floor_minor, w.category, w.image, w.visible, w.is_bundle, w.score, w.quantity_offers, w.sku, w.tiers, w.addon, w.sale, w.price_since, w.positioning, w.created_at
                   from jsonb_populate_recordset(null::public.snapshot_work_costs, public.order_part(p_store, 'costs')) w;
  else
$n$, $o$  else
$o$);
select pg_temp.swap('public.store_offer_state(text)', $n$  elsif public.order_part(p_store, 'offers') is not null then
    return query select w.id, w.kind, w.status, w.listing_id, w.quantity, w.price_minor, w.slug, w.title, w.items, w.profit_minor, w.profit_if_split_minor, w.separate_minor, w.problem, w.detail, w.profit_full_minor, w.profit_taager_minor, w.starts_at, w.ends_at, w.meta
                   from jsonb_populate_recordset(null::public.snapshot_work_offers, public.order_part(p_store, 'offers')) w;
  else
$n$, $o$  else
$o$);
select pg_temp.swap('public.store_daily_live(text)', $n$  elsif public.order_part(p_store, 'daily') is not null then
    return query select w.id, w.kind, w.listing_id, w.quantity, w.price_minor, w."position", w.slug, w.title, w.category, w.image, w.regular_minor, w.profit_minor, w.was_price_minor, w.starts_at, w.ends_at
                   from jsonb_populate_recordset(null::public.snapshot_work_daily, public.order_part(p_store, 'daily')) w;
  else
$n$, $o$  else
$o$);
select pg_temp.swap('public.store_offer_state_compute(text)', $n$ = 1 as one_each
    from public.store_offers o where o.store_code = p_store and o.kind = 'bundle' and ((select public.order_scope(p_store)) is null
      or not exists (select 1 from jsonb_array_elements(o.items) i where (i->>'listing_id')::uuid <> all((select public.order_scope(p_store))::uuid[])))$n$, $o$ = 1 as one_each
    from public.store_offers o where o.store_code = p_store and o.kind = 'bundle'$o$);
select pg_temp.swap('public.brain_listing_state_base(text)', $n$(select x.at, public.store_sync_step_at(p_store, x.at, now()) as step from (select public.store_last_sync(p_store) as at offset 0) x)$n$, $o$(select public.store_last_sync(p_store) as at, public.store_sync_step(p_store) as step)$o$);
create or replace function public.store_sync_step(p_store text, p_now timestamptz default now()) returns text
language sql stable security definer set search_path = '' as $$
  select case when x.at is null then 'fresh'
              when x.at <= p_now - make_interval(hours => coalesce((select b.stock_max_age_hours from public.brain_settings b where b.store_code = p_store), 72)) then 'closed'
              when x.at <= p_now - make_interval(hours => public.store_sync_late_hours(p_store)) then 'late'
              else 'fresh' end from (select public.store_last_sync(p_store) as at) x
$$;
alter function public.current_catalog_release(text) reset join_collapse_limit;
drop function public.order_basket(text, uuid[], uuid[]), public.order_basket_scope(text, uuid[]), public.order_basket_family(text, uuid[]), public.order_thin_first(text),
              public.order_scope(text), public.order_part(text, text), public.store_sync_step_at(text, timestamptz, timestamptz);
drop index public.taager_catalog_pack_of;
