-- One order works out only its own basket (30 Dec 2026, docs/handoff/ORDER-SPEED.md).
-- Before: order_catalog and public_store_offers_live worked out the whole store for every single order, and one product's prices did it 17 times
-- over (each rule asks for the store's products again). In Saudi Arabia that took 17 to 18 seconds; the order function waits 10.
-- Now: order_basket answers both questions at once, with THE SAME rule functions, never a second copy of a rule:
--   1. it finds the products that can change this basket's prices (order_basket_scope): the basket itself, the pieces of its sets, Taager's packs
--      of the same product, and, for a daily offer, the day's other offers and the sets that hold them;
--   2. it lets the rule functions see only those (yawmiyati.order_scope), and works out each step once for this one question (order_part), the
--      way the pages' rebuild already does with snapshot_building;
--   3. the store's free delivery depends on the thinnest product of the whole store, so that product is looked for and taken along.
-- Everything is read live, in one view of the database. Nothing is stored, and the settings end with the question. docs/order-basket-test.sql
-- compares it with the old answers.

create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_old, 90); end if;
  execute replace(d, p_old, p_new);
end $$;

-- What is inside a pack of one product, so the packs of a product are found without reading the store's every page.
create index taager_catalog_pack_of on public.taager_catalog (market, (detail->'variant'->'bundleItems'->0->>'sku')) where (detail->'variant'->'bundleItems'->0->>'sku') is not null;

-- The products this question is about; null (always, outside order_basket) = the whole store.
create function public.order_scope(p_store text) returns uuid[] language sql stable set search_path = '' as $$
  select case when current_setting('yawmiyati.order_store', true) = p_store then current_setting('yawmiyati.order_scope', true)::uuid[] end $$;
-- A step already worked out for this question; null = not yet, or no such question.
create function public.order_part(p_store text, p_part text) returns jsonb language sql stable set search_path = '' as $$
  select case when current_setting('yawmiyati.order_store', true) = p_store then nullif(current_setting('yawmiyati.order_' || p_part, true), '')::jsonb end $$;
revoke all on function public.order_scope(text), public.order_part(text, text) from public, anon, authenticated;

-- ---- the rule functions: the same text, seeing only the scope, each step once
select pg_temp.swap('public.brain_listing_state_base(text)', $o$  where b.store_code = p_store
$o$, $n$  where b.store_code = p_store and ((select public.order_scope(p_store)) is null or b.listing_id = any((select public.order_scope(p_store))::uuid[]))
$n$);
select pg_temp.swap('public.store_offer_state_compute(text)', $o$where o.store_code = p_store and o.kind = 'quantity' and o.quantity in (2, 3)$o$,
  $n$where o.store_code = p_store and o.kind = 'quantity' and o.quantity in (2, 3) and ((select public.order_scope(p_store)) is null or o.listing_id = any((select public.order_scope(p_store))::uuid[]))$n$);
select pg_temp.swap('public.store_listing_family_rows(text)', $o$  else
$o$, $n$  elsif public.order_part(p_store, 'state') is not null then
    return query select w.listing_id, w.slug, w.title, w.description, w.price_minor, w.currency, w.category, w.image, w.sku, w.hidden_reason, w.base_sku, w.units, w.head_listing_id, w.family_quantity
                   from jsonb_populate_recordset(null::public.snapshot_work_state, public.order_part(p_store, 'state')) w;
  else
$n$);
select pg_temp.swap('public.store_listing_costs(text)', $o$  else
$o$, $n$  elsif public.order_part(p_store, 'costs') is not null then
    return query select w.listing_id, w.slug, w.title, w.price_minor, w.cost_minor, w.floor_minor, w.category, w.image, w.visible, w.is_bundle, w.score, w.quantity_offers, w.sku, w.tiers, w.addon, w.sale, w.price_since, w.positioning, w.created_at
                   from jsonb_populate_recordset(null::public.snapshot_work_costs, public.order_part(p_store, 'costs')) w;
  else
$n$);
select pg_temp.swap('public.store_offer_state(text)', $o$  else
$o$, $n$  elsif public.order_part(p_store, 'offers') is not null then
    return query select w.id, w.kind, w.status, w.listing_id, w.quantity, w.price_minor, w.slug, w.title, w.items, w.profit_minor, w.profit_if_split_minor, w.separate_minor, w.problem, w.detail, w.profit_full_minor, w.profit_taager_minor, w.starts_at, w.ends_at, w.meta
                   from jsonb_populate_recordset(null::public.snapshot_work_offers, public.order_part(p_store, 'offers')) w;
  else
$n$);
select pg_temp.swap('public.store_daily_live(text)', $o$  else
$o$, $n$  elsif public.order_part(p_store, 'daily') is not null then
    return query select w.id, w.kind, w.listing_id, w.quantity, w.price_minor, w."position", w.slug, w.title, w.category, w.image, w.regular_minor, w.profit_minor, w.was_price_minor, w.starts_at, w.ends_at
                   from jsonb_populate_recordset(null::public.snapshot_work_daily, public.order_part(p_store, 'daily')) w;
  else
$n$);
-- Pairs whose products are not both in the scope are left out: they say nothing about this basket.
select pg_temp.swap('public.store_offer_state_compute(text)', $o$ = 1 as one_each
    from public.store_offers o where o.store_code = p_store and o.kind = 'bundle'$o$, $n$ = 1 as one_each
    from public.store_offers o where o.store_code = p_store and o.kind = 'bundle' and ((select public.order_scope(p_store)) is null
      or not exists (select 1 from jsonb_array_elements(o.items) i where (i->>'listing_id')::uuid <> all((select public.order_scope(p_store))::uuid[])))$n$);
-- The last sync was looked up four times for one list of products; now once. The same rule, asked with the time already known.
create function public.store_sync_step_at(p_store text, p_at timestamptz, p_now timestamptz) returns text
language sql stable security definer set search_path = '' as $$
  select case when p_at is null then 'fresh'
              when p_at <= p_now - make_interval(hours => coalesce((select b.stock_max_age_hours from public.brain_settings b where b.store_code = p_store), 72)) then 'closed'
              when p_at <= p_now - make_interval(hours => public.store_sync_late_hours(p_store)) then 'late'
              else 'fresh' end $$;
revoke all on function public.store_sync_step_at(text, timestamptz, timestamptz) from public, anon, authenticated;
create or replace function public.store_sync_step(p_store text, p_now timestamptz default now()) returns text
language sql stable security definer set search_path = '' as $$ select public.store_sync_step_at(p_store, public.store_last_sync(p_store), p_now) $$;
select pg_temp.swap('public.brain_listing_state_base(text)', $o$(select public.store_last_sync(p_store) as at, public.store_sync_step(p_store) as step)$o$,
  $n$(select x.at, public.store_sync_step_at(p_store, x.at, now()) as step from (select public.store_last_sync(p_store) as at offset 0) x)$n$);
-- Choosing the order of its ten joins took longer than reading them; they are read as written, with the same answer.
alter function public.current_catalog_release(text) set join_collapse_limit = 1;

-- ---- the products that can change this basket's prices
-- With every product: all that share its Taager product (the product alone and Taager's packs of it), because only one of them is shown.
create function public.order_basket_family(p_store text, p_listings uuid[]) returns uuid[]
language sql stable security definer set search_path = '' as $$
  with own as materialized (
    select b.sku, t.detail->'variant'->'bundleItems'->0->>'sku' as inside
      from unnest(p_listings) i join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, i) left join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku)),
  base as materialized (select o.sku from own o union select o.inside from own o where o.inside is not null),
  sold as (select base.sku from base union
           select t.sku from base join public.taager_catalog t on t.market = p_store and t.detail->'variant'->'bundleItems'->0->>'sku' = base.sku and t.detail->'variant'->'bundleItems'->0->>'sku' is not null)
  select coalesce(array_agg(b.listing_id), '{}') from sold join public.brain_listings b on (b.store_code, b.sku) = (p_store, sold.sku) $$;

create function public.order_basket_scope(p_store text, p_listings uuid[]) returns uuid[]
language sql stable security definer set search_path = '' as $$
  with today as materialized (
    select d.listing_id from public.store_daily_offers d where d.store_code = p_store and d.offer_day = public.store_day(p_store) and d.status = 'approved'),
  -- The day shows a limited number of offers, by their place: one of them needs all of them, and the sets that must stay cheaper than their pieces.
  day as materialized (select t.listing_id from today t where exists (select 1 from today x where x.listing_id = any(p_listings))),
  held as (
    select (i->>'listing_id')::uuid as listing_id from public.store_offers o, jsonb_array_elements(o.items) i
     where o.store_code = p_store and o.kind = 'bundle' and o.status = 'approved' and exists (select 1 from day)
       and exists (select 1 from jsonb_array_elements(o.items) x where (x->>'listing_id')::uuid in (select day.listing_id from day)))
  select array(select unnest(p_listings) union select day.listing_id from day union select held.listing_id from held) $$;

-- The store's products from the thinnest margin up, by their price alone: store_thinnest_margin's own order, before asking which are shown.
create function public.order_thin_first(p_store text) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(x.listing_id order by (x.price - x.cost - ceil(greatest(0, x.price - coalesce(x.least, x.cost)) * x.vat / 10000)) / x.price, x.title), '{}')
    from (select b.listing_id, l.title, b.price_minor::numeric as price, f.vat_added_profit_bps::numeric as vat,
                 round(nullif(greatest(case when jsonb_typeof(t.financials->'originalPrice') = 'number' then (t.financials->>'originalPrice')::numeric end, 0), 0) * u.unit) as cost,
                 round(nullif(greatest(case when jsonb_typeof(t.financials->'price') = 'number' then (t.financials->>'price')::numeric end, 0), 0) * u.unit) as least
            from public.stores s cross join lateral (select power(10::numeric, s.minor_digits) as unit) u
            join public.store_commerce_facts f on f.store_code = s.code
            join public.brain_listings b on b.store_code = s.code and b.paused is null
            join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id) and l.status = 'published'
            join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
           where s.code = p_store) x
   where x.cost is not null $$;

-- ---- the one question an order asks: {offers: what public_store_offers_live says, with only the sets asked for; catalog: what order_catalog says}
create function public.order_basket(p_store text, p_listing_ids uuid[], p_bundle_ids uuid[] default '{}') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_want uuid[]; v_need uuid[]; v_thin uuid[]; v_first uuid; v_n integer := 12; v_offers jsonb; v_catalog jsonb;
begin
  v_want := array(select unnest(p_listing_ids) union
    select (i->>'listing_id')::uuid from public.store_offers o, jsonb_array_elements(o.items) i where o.store_code = p_store and o.kind = 'bundle' and o.id = any(p_bundle_ids));
  if cardinality(v_want) > 200 then raise exception 'basket_too_large' using errcode = '22023'; end if;
  v_need := public.order_basket_scope(p_store, v_want);
  v_thin := public.order_thin_first(p_store);
  perform set_config('yawmiyati.order_costs', '', true), set_config('yawmiyati.order_offers', '', true), set_config('yawmiyati.order_daily', '', true), set_config('yawmiyati.order_store', p_store, true);
  -- Until the thinnest product that is really shown is among them: nearly always in the first round.
  loop
    perform set_config('yawmiyati.order_scope', public.order_basket_family(p_store, v_need || v_thin[1:v_n])::text, true), set_config('yawmiyati.order_state', '', true);
    perform set_config('yawmiyati.order_state', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.store_listing_family_rows_compute(p_store) x)::text, true);
    v_first := (select t.id from unnest(v_thin[1:v_n]) with ordinality t(id, n) join public.store_listing_family_rows(p_store) r on r.listing_id = t.id
                 where r.hidden_reason is null or r.hidden_reason = 'in_family' and r.family_quantity >= 2 order by t.n limit 1);
    exit when v_first is not null or v_n >= cardinality(v_thin);
    v_n := v_n * 6;
  end loop;
  -- The other thin ones have done their part: the steps below cost by the product.
  perform set_config('yawmiyati.order_scope', public.order_basket_family(p_store, v_need || v_first)::text, true);
  perform set_config('yawmiyati.order_state', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.store_listing_family_rows(p_store) x where x.listing_id = any(public.order_scope(p_store)))::text, true);
  perform set_config('yawmiyati.order_costs', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.store_listing_costs_compute(p_store) x)::text, true);
  perform set_config('yawmiyati.order_offers', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.store_offer_state_compute(p_store) x)::text, true);
  perform set_config('yawmiyati.order_daily', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.store_daily_live_compute(p_store) x)::text, true);
  v_offers := public.public_store_offers_live(p_store);
  v_offers := (v_offers - 'low') || jsonb_build_object('bundles', coalesce((select jsonb_agg(b) from jsonb_array_elements(v_offers->'bundles') b where (b->>'id')::uuid = any(p_bundle_ids)), '[]'::jsonb));
  v_catalog := public.order_catalog(p_store, array(select unnest(p_listing_ids) union select (i->>'listing_id')::uuid from jsonb_array_elements(v_offers->'bundles') b, jsonb_array_elements(b->'items') i));
  perform set_config('yawmiyati.order_store', '', true), set_config('yawmiyati.order_scope', '', true), set_config('yawmiyati.order_state', '', true), set_config('yawmiyati.order_costs', '', true),
          set_config('yawmiyati.order_offers', '', true), set_config('yawmiyati.order_daily', '', true);
  return jsonb_build_object('offers', v_offers, 'catalog', v_catalog);
end $$;
revoke all on function public.order_basket_family(text, uuid[]), public.order_basket_scope(text, uuid[]), public.order_thin_first(text), public.order_basket(text, uuid[], uuid[]) from public, anon, authenticated;
grant execute on function public.order_basket(text, uuid[], uuid[]) to service_role;
