-- The public row without its three newer facts, and the unused column of the old delivery switch back (empty).
-- Undoes supabase/migrations/20270201110000_public_row_facts.sql. The newest undo file first (README.md).
alter table public.store_commerce_facts add column delivery_in_prices boolean not null default false;
drop function public.public_catalog_live(text);
drop function public.public_catalog(text,integer,integer);
CREATE OR REPLACE FUNCTION public.brain_ladder_night(p_store text, p_on boolean, p_ids uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v integer := 0;
begin
  update public.store_commerce_facts set delivery_in_prices = p_on where store_code = p_store and delivery_in_prices is distinct from p_on;
  if p_ids is null or cardinality(p_ids) = 0 then return 0; end if;
  update public.store_offers set status = 'rejected', decided_by = null, decided_at = now(), decided_via = 'rules'
   where store_code = p_store and id = any(p_ids) and kind = 'quantity' and status = 'approved';
  get diagnostics v = row_count;
  if v > 0 then
    insert into public.brain_autopilot_log(store_code, kind, ref, title, detail)
    values (p_store, 'left_for_owner', 'ladder', '', jsonb_build_object('what', 'old_quantity_deals_taken_off', 'count', v));
  end if;
  return v;
end $function$;
CREATE OR REPLACE FUNCTION public.product_facts(p_store text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_digits smallint; v_out jsonb; v_stops jsonb := public.order_ad_stops(p_store);
begin
  select s.minor_digits into v_digits from public.stores s where s.code = p_store;
  with fs as (
    select b.id, b.completed_at from public.taager_sync_batches b
     where b.market = p_store and b.is_full and b.completed_at is not null order by b.completed_at desc limit 1
  ), ev as (
    select e.sku, jsonb_agg(jsonb_build_object('retailer', left(e.retailer, 60), 'url', e.url, 'price_minor', e.price_minor, 'delivery_minor', e.delivery_minor,
             'match', e.match, 'confidence', e.confidence, 'credible', e.credible, 'source', e.source, 'seen_at', e.seen_at)) as rows
      from public.market_price_evidence e where e.store_code = p_store and (e.match = 'exact' or e.seen_at > now() - interval '45 days') group by e.sku
  ), qty as (
    select o.listing_id, jsonb_agg(jsonb_build_object('quantity', o.quantity, 'price_minor', o.price_minor) order by o.quantity) as rows
      from public.store_offers o where o.store_code = p_store and o.kind = 'quantity' and o.status = 'approved'
       and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now()) group by o.listing_id
  ), sets as (
    select distinct (i.value->>'listing_id')::uuid as listing_id
      from public.store_offers o cross join lateral jsonb_array_elements(o.items) i
     where o.store_code = p_store and o.kind = 'bundle' and o.status = 'approved' and coalesce(i.value->>'listing_id', '') ~ '^[0-9a-f-]{36}$'
       and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now())
  ), dlv as (
    select distinct o.listing_id from public.store_offers o where o.store_code = p_store and o.kind = 'delivery_included' and o.status = 'approved'
  ), today as (
    select d.listing_id, min(d.price_minor) as price_minor from public.store_daily_offers d
     where d.store_code = p_store and d.offer_day = public.store_day(p_store) and d.status = 'approved' and d.quantity = 1 group by d.listing_id
  ), sale as (
    select o.listing_id, min(o.price_minor) as price_minor from public.store_offers o
     where o.store_code = p_store and o.kind = 'sale' and o.status = 'approved' and (o.starts_at is null or o.starts_at <= now()) and o.ends_at > now() group by o.listing_id
  ), seen as (
    select c.listing_id, sum(c.views)::integer as views, sum(c.add_to_cart)::integer as added from public.product_scorecard_daily c
     where c.store_code = p_store and c.day > current_date - 31 group by c.listing_id
  ), sold as (
    select i.value->>'slug' as slug, count(distinct o.order_number)::integer as orders
      from public.store_orders o cross join lateral jsonb_array_elements(o.items) i
     where o.store_code = p_store and o.status <> 'refused' and o.created_at > now() - interval '30 days' group by 1
  )
  select jsonb_build_object('store', p_store, 'full_sync_at', (select completed_at from fs),
    'per_usd', public.reporting_per_usd(p_store), 'ad_stop', v_stops->'store', 'ad_target', (select x.target_usd from public.owner_ad_targets x where x.store_code = p_store), 'visible', (select s.catalog_release_enabled from public.stores s where s.code = p_store),
    -- The store's live free-delivery amount: an order at or over it pays no delivery.
    'free_from', (select min(o.price_minor) from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved'
                   and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now())),
    'rows', coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', st.listing_id, 'slug', st.slug, 'title', st.title, 'price_minor', st.price_minor, 'category', st.category, 'image', st.image, 'sku', st.sku,
      'hidden', st.hidden_reason, 'paused_kind', case when b.paused is not null then coalesce(b.paused->>'kind', 'other') end,
      'paused_reason', left(b.paused->>'reason', 300), 'taager_id', b.taager_product_id, 'price_since', b.price_since,
      'not_featured', nullif(b.not_featured, false), 'flexible', case when b.pricing->'profit_level'->>'level' = 'flexible' then true end,
      'cost_minor', public.taager_minor(t.financials->'originalPrice', v_digits), 'minimum_minor', public.taager_minor(t.financials->'price', v_digits),
      'stock', case when t.item_type is distinct from 'bundle' then t.listing->'stockAvailability'->>'stockBucket' end, 'orderable', t.orderable, 'bundle', case when t.item_type = 'bundle' then true end, 'pieces_unknown', nullif(t.pieces_unknown, false),
      'synced_at', t.synced_at,
      -- Not at Taager any more: absent from the catalogue, or from its latest full sync (the same test as brain_listing_state_base).
      'gone', case when t.sku is null or exists (select 1 from fs where t.seen_in_full_batch is distinct from fs.id and t.synced_at < fs.completed_at) then true end,
      'shops', ev.rows, 'quantity', qty.rows, 'in_set', case when sets.listing_id is not null then true end,
      'delivery_included', case when dlv.listing_id is not null then true end, 'daily_minor', today.price_minor, 'sale_minor', sale.price_minor,
      'picture_ok', case when jsonb_array_length(b.media) > 0 and (b.extras->>'main_picture_ok') is not distinct from (b.media->0->>'id') then true end,
      'stock_low', case when t.item_type = 'bundle' then t.stock_pieces else public.taager_stock_low(t.listing->'stockAvailability'->>'stockBucket') end, 'pieces', t.stock_pieces, 'sales_day', rate.per_day, 'per_day', vel.per_day, 'nearly_out', case when t.sku is not null and public.taager_nearly_out(t) then true end,
      'delivery_rate', case when jsonb_typeof(t.detail->'variant'->'analytics'->'deliveryRate') = 'number' then nullif((t.detail->'variant'->'analytics'->>'deliveryRate')::numeric, 0) end,
      'deal_score', deal.score, 'video', case when jsonb_array_length(coalesce(b.extras->'videos', '[]'::jsonb)) > 0 then true end, 'ad_stop', case when v_stops->'products' ? st.slug then true end,
      'views', seen.views, 'added', seen.added, 'orders', sold.orders)) order by st.sku), '[]'::jsonb))
    into v_out
    from public.brain_listing_state(p_store) st
    join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, st.listing_id)
    left join public.taager_catalog t on (t.market, t.sku) = (p_store, st.sku)
    left join ev on ev.sku = st.sku left join qty on qty.listing_id = st.listing_id left join sets on sets.listing_id = st.listing_id
    left join dlv on dlv.listing_id = st.listing_id left join today on today.listing_id = st.listing_id left join sale on sale.listing_id = st.listing_id
    left join seen on seen.listing_id = st.listing_id left join sold on sold.slug = st.slug
    left join public.taager_stock_velocity(p_store) vel on vel.sku = st.sku left join public.product_sales_daily(p_store) rate on rate.slug = st.slug left join public.brain_deals deal on (deal.store_code, deal.listing_id) = (p_store, st.listing_id);
  return v_out;
end $function$;
CREATE OR REPLACE FUNCTION public.public_snapshot_refresh(p_store text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_t0 timestamptz := clock_timestamp(); v_released boolean; v_until timestamptz; v_hard timestamptz; v_n integer; v_hist timestamptz; v_vel timestamptz; v_ms integer;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('public_snapshot:' || p_store, 0)) then return jsonb_build_object('store', p_store, 'skipped', 'already running'); end if;
  select catalog_release_enabled into v_released from public.stores where code = p_store;
  if v_released is null then raise exception 'unknown store' using errcode = '22023'; end if;
  insert into public.public_snapshot(store_code) values (p_store) on conflict do nothing;

  if not v_released then
    delete from public.public_snapshot_pages where store_code = p_store;
    delete from public.public_snapshot_moves where store_code = p_store;
    delete from public.public_snapshot_colours where store_code = p_store;
    update public.public_snapshot set built_at = now(), valid_until = now() + interval '10 minutes', hard_until = null, build_ms = 0, products = 0, catalog = '[]'::jsonb, store_offers = null, daily_offers = null
     where store_code = p_store;
    return jsonb_build_object('store', p_store, 'products', 0, 'released', false);
  end if;

  -- Stock movement: recomputed only when the supplier sync wrote new readings.
  select max(observed_at) into v_hist from public.taager_stock_history where market = p_store;
  select velocity_at into v_vel from public.public_snapshot where store_code = p_store;
  if v_hist is not null and (v_vel is null or v_hist > v_vel or v_vel < now() - interval '6 hours') then
    delete from public.taager_stock_velocity_cache where market = p_store;
    insert into public.taager_stock_velocity_cache(market, sku, per_day)
    select p_store, x.sku, x.per_day from public.taager_stock_velocity_live(p_store) x where x.per_day is not null;
    update public.public_snapshot set velocity_at = now() where store_code = p_store;
  end if;

  -- The shared offer pieces, computed once for this rebuild (snapshot_build_once).
  delete from public.snapshot_work_daily where store_code = p_store;
  delete from public.snapshot_work_perks where store_code = p_store;
  delete from public.snapshot_work_quantity where store_code = p_store;
  delete from public.snapshot_work_costs where store_code = p_store;
  delete from public.snapshot_work_offers where store_code = p_store;
  -- Costs, then the deals (they read the costs), then the day's offers (they read both).
  delete from public.snapshot_work_state where store_code = p_store;
  insert into public.snapshot_work_state select p_store, row_number() over (), x.* from public.store_listing_family_rows_compute(p_store) x;
  perform set_config('yawmiyati.snapshot_build', p_store, true);
  insert into public.snapshot_work_costs select p_store, row_number() over (), x.* from public.store_listing_costs_compute(p_store) x;
  insert into public.snapshot_work_offers select p_store, row_number() over (), x.* from public.store_offer_state_compute(p_store) x;
  insert into public.snapshot_work_daily select p_store, row_number() over (), x.* from public.store_daily_live_compute(p_store) x;
  insert into public.snapshot_work_perks select p_store, x.* from public.store_listing_perks_compute(p_store) x;
  insert into public.snapshot_work_quantity select p_store, x.* from public.store_quantity_offers_compute(p_store) x;
  delete from public.public_snapshot_pages where store_code = p_store;
  insert into public.public_snapshot_pages(store_code, slug, listing_id, title, description, price_minor, currency, page)
  select distinct on (x.slug) p_store, x.slug, x.listing_id, x.title, coalesce(x.description, ''), x.price_minor, x.currency, x.page
  from public.public_product_pages_live(p_store) x order by x.slug, x.listing_id;
  get diagnostics v_n = row_count;
  delete from public.public_snapshot_colours where store_code = p_store;
  insert into public.public_snapshot_colours(store_code, listing_id, head_listing_id)
  select p_store, r.listing_id, r.head_listing_id from public.store_colour_rows(p_store) r;
  delete from public.public_snapshot_moves where store_code = p_store;
  insert into public.public_snapshot_moves(store_code, slug, to_slug)
  select p_store, m.slug, m.to_slug from public.public_listing_moves_live(p_store) m
   where exists (select 1 from public.public_snapshot_pages p where p.store_code = p_store and p.slug = m.to_slug)
     and not exists (select 1 from public.public_snapshot_pages p where p.store_code = p_store and p.slug = m.slug);

  -- The next moment at which an answer could change by the clock alone.
  select least(
    public.store_day_start(p_store, public.store_day(p_store) + 1),
    (select min(least(case when o.starts_at > now() then o.starts_at end, case when o.ends_at > now() then o.ends_at end)) from public.store_offers o where o.store_code = p_store and o.status = 'approved'),
    (select min(t.synced_at + make_interval(hours => bs.stock_max_age_hours))
       from public.brain_listings b join public.brain_settings bs on bs.store_code = b.store_code
       join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
      where b.store_code = p_store and t.synced_at + make_interval(hours => bs.stock_max_age_hours) > now()),
    (select case when x.at > now() then x.at end from (select public.store_last_sync(p_store) + make_interval(hours => public.store_sync_late_hours(p_store)) as at) x)) into v_hard;
  v_until := least(v_hard, now() + interval '60 minutes');

  v_ms := (extract(epoch from clock_timestamp() - v_t0) * 1000)::integer;
  update public.public_snapshot s
     set catalog = coalesce((select jsonb_agg(to_jsonb(c) order by c.slug, c.listing_id) from public.public_catalog_live(p_store) c), '[]'::jsonb),
         store_offers = public.public_store_offers_live(p_store),
         daily_offers = public.public_daily_offers_live(p_store),
         built_at = now(), valid_until = v_until, hard_until = v_hard, products = v_n, last_error = null
   where s.store_code = p_store;
  v_ms := (extract(epoch from clock_timestamp() - v_t0) * 1000)::integer;
  update public.public_snapshot s set build_ms = v_ms, version = md5(concat_ws('|', s.catalog::text, s.store_offers::text, s.daily_offers::text,
      (select string_agg(md5(concat_ws('|', p.slug, p.price_minor, p.title, p.description, p.page::text)), '' order by p.slug) from public.public_snapshot_pages p where p.store_code = p_store),
      (select string_agg(m.slug || '>' || m.to_slug, ',' order by m.slug) from public.public_snapshot_moves m where m.store_code = p_store)))
   where s.store_code = p_store;
  perform set_config('yawmiyati.snapshot_build', '', true);
  delete from public.snapshot_work_daily where store_code = p_store;
  delete from public.snapshot_work_perks where store_code = p_store;
  delete from public.snapshot_work_quantity where store_code = p_store;
  delete from public.snapshot_work_costs where store_code = p_store;
  delete from public.snapshot_work_offers where store_code = p_store;
  delete from public.snapshot_work_state where store_code = p_store;
  return jsonb_build_object('store', p_store, 'products', v_n, 'ms', v_ms, 'valid_until', v_until);
end $function$;
CREATE OR REPLACE FUNCTION public.store_offer_share_bps(p_store text)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case when f.delivery_in_prices then 0 else 1250 end from public.store_commerce_facts f where f.store_code = p_store
$function$;
CREATE OR REPLACE FUNCTION public.store_offer_state_compute(p_store text)
 RETURNS TABLE(id uuid, kind text, status text, listing_id uuid, quantity integer, price_minor bigint, slug text, title text, items jsonb, profit_minor bigint, profit_if_split_minor bigint, separate_minor bigint, problem text, detail text, profit_full_minor bigint, profit_taager_minor bigint, starts_at timestamp with time zone, ends_at timestamp with time zone, meta jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with f as (select x.*, public.store_order_floor(p_store, x.margin_floor_minor) as order_floor, public.store_offer_share_bps(p_store) as share, public.taager_offer_counts(p_store, 'quantity') as quantity_on, public.taager_offer_counts(p_store, 'second_product') as second_on,
                    (select o.price_minor from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved' and not x.delivery_in_prices limit 1) as free_from
               from public.store_commerce_facts x where x.store_code = p_store),
  c as (select co.*, coalesce(b.not_featured, false) as not_featured, coalesce(b.not_featured, false) and co.listing_id not in (select t.listing_id from public.store_thin_listings(p_store) t) as never_offered,
               public.taager_second_price(co.addon, now()) as second
          from public.store_listing_costs(p_store) co left join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, co.listing_id)),
  addon as materialized (select a.listing_id from public.smart_add_ons(p_store) a),
  pk as materialized (select * from public.store_listing_families(p_store)),
  timing as (
    select o.id, case when o.starts_at is not null and o.starts_at > now() then 'not_started'
                      when o.ends_at is not null and o.ends_at <= now() then 'ended' end as problem
    from public.store_offers o where o.store_code = p_store
  ),
  -- ---- the quantity ladder: 2 and 3 pieces of a featured product, only where Taager itself has a cheaper price for exactly
  -- that many pieces. Profit is counted at Taager's price for them (p_tier), after the cost of refused orders. p_full is the
  -- same sale if Taager charged every piece singly: it may earn little, but must still pay its part of a free delivery, so
  -- four, five or six pieces (which have no price of their own at Taager) never lose money either.
  q0 as (
    select o.*, coalesce(o.title, c.title) as shown_title, c.listing_id as found, c.visible, c.not_featured, c.cost_minor as unit_cost, c.price_minor as unit_price, c.floor_minor as unit_floor,
           public.store_profit(o.price_minor, greatest(o.quantity * c.cost_minor,
               coalesce((select (x->>'cost_minor')::bigint from jsonb_array_elements(c.tiers) x where (x->>'quantity')::integer = o.quantity limit 1), 0)), null::bigint, f.vat_added_profit_bps) - f.undelivered_cost_minor as p_full,
           (select public.store_profit(o.price_minor, (x->>'cost_minor')::bigint, (x->>'price_minor')::bigint, f.vat_added_profit_bps)
              from jsonb_array_elements(c.tiers) x
             where (x->>'quantity')::integer = o.quantity and (x->>'cost_minor')::bigint < o.quantity * c.cost_minor limit 1) - f.undelivered_cost_minor as p_tier,
           (select (x->>'price_minor')::bigint from jsonb_array_elements(c.tiers) x where (x->>'quantity')::integer = o.quantity limit 1) as tier_floor,
           public.store_profit(c.price_minor, c.cost_minor, c.floor_minor, f.vat_added_profit_bps) - f.undelivered_cost_minor as p_single,
           f.quantity_on, f.free_from, f.delivery_fee_minor as fee, f.order_floor as keep, f.share, c.is_bundle as unit_is_set
    from public.store_offers o cross join f left join c on c.listing_id = o.listing_id
    where o.store_code = p_store and o.kind = 'quantity' and o.quantity in (2, 3) and ((select public.order_scope(p_store)) is null or o.listing_id = any((select public.order_scope(p_store))::uuid[]))
  ),
  q1 as (select q0.*, q0.p_tier as p_use from q0),
  q as (
    select q1.id, q1.kind, q1.status, q1.listing_id, q1.quantity, q1.price_minor, q1.slug, q1.shown_title as title, q1.items,
           q1.p_use as profit, null::bigint as split, q1.quantity * q1.unit_price as separate,
           coalesce(t.problem,
             case when q1.found is null or not q1.visible then 'product_not_shown'
                  when q1.not_featured and (q1.listing_id not in (select x.listing_id from addon x) or q1.listing_id in (select c.listing_id from c where c.never_offered)) then 'not_featured'
                  when q1.unit_cost is null then 'no_supplier_cost'
                  when coalesce(q1.unit_is_set, false) then 'product_is_a_set'
                  when q1.p_tier is null or q1.tier_floor is null then 'no_taager_quantity_price'
                  when not q1.quantity_on then 'taager_offer_not_confirmed'
                  when q1.price_minor >= q1.quantity * q1.unit_price then 'not_cheaper_than_singles'
                  when q1.price_minor > floor(q1.quantity * q1.unit_price * 0.95) then 'saving_too_small'
                  when exists (select 1 from public.store_offers sm
                                where sm.store_code = p_store and sm.kind = 'quantity' and sm.status = 'approved' and sm.listing_id = q1.listing_id
                                  and sm.quantity < q1.quantity and sm.price_minor < sm.quantity * q1.unit_price
                                  and q1.price_minor * sm.quantity > sm.price_minor * q1.quantity) then 'dearer_per_piece_than_smaller_deal'
                  when exists (select 1 from public.store_offers sm
                                where sm.store_code = p_store and sm.kind = 'quantity' and sm.status = 'approved' and sm.listing_id = q1.listing_id
                                  and sm.quantity < q1.quantity and sm.price_minor < sm.quantity * q1.unit_price
                                  and q1.price_minor > floor(((q1.quantity / sm.quantity) * sm.price_minor
                                                              + (q1.quantity % sm.quantity) * q1.unit_price) * 0.97)) then 'saving_too_small_beside_smaller_deal'
                  when exists (select 1 from pk where pk.head_listing_id = q1.listing_id
                                  and pk.price_minor < pk.quantity * q1.unit_price
                                  and ((pk.quantity <= q1.quantity and q1.price_minor * pk.quantity > pk.price_minor * q1.quantity)
                                       or (pk.quantity > q1.quantity and pk.price_minor <= q1.price_minor))) then 'dearer_per_piece_than_pack'
                  when q1.price_minor < coalesce(q1.tier_floor, q1.quantity * q1.unit_floor) then 'under_supplier_minimum'
                  when q1.p_use <= 0 then 'loss'
                  when q1.p_use < q1.keep then 'earns_under_the_floor'
                  when q1.p_use * 10000 < q1.share::bigint * q1.price_minor then 'margin_too_thin'
                  when q1.p_use < q1.p_single then 'earns_less_than_one_single'
                  when q1.p_full < public.offer_delivery_part(q1.price_minor, q1.fee, q1.free_from) then 'could_lose_at_single_cost'
             end) as problem, null::text as detail,
           q1.p_full, q1.p_tier as p_taager, q1.starts_at, q1.ends_at, q1.meta
    from q1 join timing t on t.id = q1.id
  ),
  -- ---- "add this for X" (owner, 28 Dec 2026): items[0] is the product being bought, items[1] the second product, one of each.
  -- The second must have Taager's price for another product in the cart. Taager may treat either as the second one when both
  -- have such a price, so cost and minimum are the worse of the two ways round. The order is judged as a whole.
  parts as (
    select o.id, jsonb_array_length(o.items) as pieces, (o.items->0->>'listing_id')::uuid as main_id, (o.items->1->>'listing_id')::uuid as second_id,
           coalesce((o.items->0->>'quantity')::integer, 1) = 1 and coalesce((o.items->1->>'quantity')::integer, 1) = 1 as one_each
    from public.store_offers o where o.store_code = p_store and o.kind = 'bundle' and ((select public.order_scope(p_store)) is null
      or not exists (select 1 from jsonb_array_elements(o.items) i where (i->>'listing_id')::uuid <> all((select public.order_scope(p_store))::uuid[])))
  ),
  b0 as (
    select o.*, p.pieces, p.one_each, p.main_id = p.second_id as same, a.listing_id is not null and x.listing_id is not null as found, a.visible and x.visible as all_visible,
           a.is_bundle or x.is_bundle as has_supplier_bundle, a.not_featured as main_not_featured, x.never_offered as second_never, a.cost_minor is null or x.cost_minor is null as cost_missing,
           x.second is null as no_second_price, a.price_minor as main_price, a.price_minor + x.price_minor as separate, x.price_minor as second_price,
           greatest(a.floor_minor + (x.second->>'price_minor')::bigint, x.floor_minor + (a.second->>'price_minor')::bigint) as least,
           public.store_profit(o.price_minor, a.cost_minor + x.cost_minor, null::bigint, f.vat_added_profit_bps) - f.undelivered_cost_minor as p_full,
           public.store_profit(o.price_minor, greatest(a.cost_minor + (x.second->>'cost_minor')::bigint, x.cost_minor + (a.second->>'cost_minor')::bigint), null::bigint, f.vat_added_profit_bps) - f.undelivered_cost_minor as p_pair,
           public.store_profit(a.price_minor, a.cost_minor, a.floor_minor, f.vat_added_profit_bps) - f.undelivered_cost_minor - case when a.price_minor >= f.free_from then f.delivery_fee_minor else 0 end as p_main,
           case when o.price_minor >= f.free_from then f.delivery_fee_minor else 0 end as ships,
           f.second_on, f.free_from, f.delivery_fee_minor as fee, f.order_floor as keep, f.share
    from public.store_offers o cross join f join parts p on p.id = o.id left join c a on a.listing_id = p.main_id left join c x on x.listing_id = p.second_id
    where o.store_code = p_store and o.kind = 'bundle'
  ),
  b1 as (select b0.*, b0.p_pair - b0.ships as p_use from b0),
  b as (
    select b1.id, b1.kind, b1.status, b1.listing_id, b1.quantity, b1.price_minor, b1.slug, b1.title, b1.items,
           b1.p_use as profit, b1.p_pair - b1.fee as split, b1.separate,
           coalesce(t.problem,
             case when b1.pieces <> 2 or not b1.one_each or b1.meta->>'theme' is distinct from 'pair' then 'not_a_taager_offer'
                  when b1.same then 'repeated_piece'
                  when not b1.found or not b1.all_visible then 'piece_not_shown'
                  when b1.has_supplier_bundle then 'piece_is_supplier_bundle'
                  when b1.main_not_featured or b1.second_never or (b1.items->0->>'listing_id')::uuid in (select x.listing_id from addon x) then 'piece_not_featured'
                  when b1.cost_missing then 'no_supplier_cost'
                  when b1.no_second_price then 'no_taager_second_price'
                  when not b1.second_on then 'taager_offer_not_confirmed'
                  when b1.price_minor <= b1.main_price or b1.price_minor >= b1.separate then 'not_cheaper_than_singles'
                  when (b1.separate - b1.price_minor) * 100 < b1.second_price * 8 then 'saving_too_small'
                  when b1.price_minor < b1.least then 'under_supplier_minimum'
                  when b1.p_use <= 0 then 'loss'
                  when b1.p_use < b1.keep then 'earns_under_the_floor'
                  when b1.p_use * 10000 < b1.share::bigint * b1.price_minor then 'margin_too_thin'
                  when b1.p_use <= b1.p_main then 'earns_less_than_main_alone'
                  when b1.p_pair - b1.fee <= 0 then 'loss_if_two_parcels'
                  when b1.p_full < public.offer_delivery_part(b1.price_minor, b1.fee, b1.free_from) then 'could_lose_at_single_cost'
             end) as problem, null::text as detail,
           b1.p_full, b1.p_pair as p_taager, b1.starts_at, b1.ends_at, b1.meta
    from b1 join timing t on t.id = b1.id
  ),
  -- ---- free delivery: one FIXED amount, every product counts (owner, 26 Dec 2026, final). An order of that amount made only of
  -- the thinnest product must not lose money once we pay the delivery and the cost of refused orders. It may earn less than
  -- the profit level. A product under the share is re-priced or hidden by the price step; the amount itself never moves.
  fd as (
    select o.id, o.kind, o.status, o.listing_id, o.quantity, o.price_minor, o.slug, o.title, o.items,
           (floor(o.price_minor::numeric * least(th.margin_bps, f.share) / 10000) - f.delivery_fee_minor - f.undelivered_cost_minor)::bigint as profit, null::bigint as split, null::bigint as separate,
           coalesce(t.problem,
             case when f.delivery_in_prices then 'delivery_is_in_the_prices'
                  when th.margin_bps is null then 'no_products_shown'
                  when floor(o.price_minor::numeric * least(th.margin_bps, f.share) / 10000) - f.delivery_fee_minor - f.undelivered_cost_minor < 0 then 'loss_on_thinnest_basket' end) as problem,
           th.title as detail, o.starts_at, o.ends_at, o.meta
    from public.store_offers o cross join f join timing t on t.id = o.id left join public.store_thinnest_margin(p_store) th on true
    where o.store_code = p_store and o.kind = 'free_delivery'
  )
  select q.id, q.kind, q.status, q.listing_id, q.quantity, q.price_minor, q.slug, q.title, q.items, q.profit, q.split, q.separate, q.problem, q.detail,
         q.p_full, q.p_taager, q.starts_at, q.ends_at, q.meta from q
  union all
  select b.id, b.kind, b.status, b.listing_id, b.quantity, b.price_minor, b.slug, b.title, b.items, b.profit, b.split, b.separate, b.problem, b.detail,
         b.p_full, b.p_taager, b.starts_at, b.ends_at, b.meta from b
  union all
  select fd.id, fd.kind, fd.status, fd.listing_id, fd.quantity, fd.price_minor, fd.slug, fd.title, fd.items, fd.profit, fd.split, fd.separate, fd.problem, fd.detail,
         fd.profit, fd.profit, fd.starts_at, fd.ends_at, fd.meta from fd
$function$;
CREATE OR REPLACE FUNCTION public.public_catalog_live(p_store text)
 RETURNS TABLE(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text, rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamp with time zone, was_price_minor bigint, is_new boolean, trending boolean, not_featured boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 with rel as materialized (select * from public.current_catalog_release(p_store)),
 vel as materialized (select * from public.taager_stock_velocity(p_store)),
 shown as (
  select c.listing_id,c.slug,c.title,c.price_minor,c.currency,b.category,b.media->0->>'id' as image,
   -- The brain's order: its score, lifted by stock movement at the supplier (pieces a day, capped).
   (row_number() over (order by exists(select 1 from public.product_standing d where d.store_code=p_store and d.listing_id=b.listing_id and d.last),(coalesce(a.content->'pictures'->>'main_ok','true')='false'),(a.score is null),a.score*(1+least(coalesce(v.per_day,0),20)/20*0.3) desc,c.slug))::integer as rank,
   case when public.bundle_kinds(b.extras->'bundle')>=2 then 'bundle' end as kind, coalesce(b.not_featured,false) as not_featured
  from rel c
  left join public.brain_listings b on (b.store_code,b.listing_id)=(p_store,c.listing_id)
  left join public.brain_product_analysis a on (a.run_id,a.product_id,a.variation_id)=(b.run_id,b.taager_product_id,b.taager_variant_id) and a.store_code=p_store
  left join vel v on v.sku=b.sku
 ), offered as materialized (
  select distinct o.listing_id from public.store_quantity_offers(p_store) o
 ), k as materialized (select * from public.store_listing_perks(p_store)),
 col as materialized (select r.listing_id from public.store_colour_rows(p_store) r where r.head_listing_id <> r.listing_id)
 select s.listing_id,s.slug,s.title,s.price_minor,s.currency,
  case when s.category is null then '{}'::text[] else array[s.category] end,'owner_approved',s.image,
  s.rank,s.kind,exists(select 1 from offered f where f.listing_id=s.listing_id),
  k.sale_price_minor,k.sale_ends_at,k.was_price_minor,coalesce(k.is_new,false),coalesce(k.trending,false),s.not_featured
 from shown s left join k on k.listing_id=s.listing_id
 where s.listing_id not in (select col.listing_id from col)
$function$;
revoke all on function public.public_catalog_live(text) from public, anon, authenticated;
grant execute on function public.public_catalog_live(text) to service_role;
CREATE OR REPLACE FUNCTION public.public_catalog(p_store text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS TABLE(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text, rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamp with time zone, was_price_minor bigint, is_new boolean, trending boolean, not_featured boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100); v_offset integer := least(greatest(coalesce(p_offset, 0), 0), 10000);
begin
  if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return; end if;
  if public.public_snapshot_ok(p_store) then
    return query
    select x.listing_id, x.slug, x.title, x.price_minor, x.currency, x.approved_category_slugs, x.category_release, x.image, x.rank, x.kind,
           x.offer, x.sale_price_minor, x.sale_ends_at, x.was_price_minor, x.is_new, x.trending, coalesce(x.not_featured, false)
    from public.public_snapshot s,
         jsonb_to_recordset(s.catalog) as x(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text,
              rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, is_new boolean, trending boolean, not_featured boolean)
    where s.store_code = p_store order by x.slug, x.listing_id limit v_limit offset v_offset;
  elsif public.public_snapshot_held(p_store) then
    return query
    with o as materialized (select * from public.public_snapshot_overlay(p_store))
    select x.listing_id, x.slug, x.title, o.price_minor, x.currency, x.approved_category_slugs, x.category_release, x.image, x.rank, x.kind,
           x.offer and o.same_price,
           case when o.same_price then x.sale_price_minor end, case when o.same_price then x.sale_ends_at end, case when o.same_price then x.was_price_minor end,
           x.is_new, x.trending, coalesce(x.not_featured, false)
    from public.public_snapshot s,
         jsonb_to_recordset(s.catalog) as x(listing_id uuid, slug text, title text, price_minor text, currency text, approved_category_slugs text[], category_release text, image text,
              rank integer, kind text, offer boolean, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, is_new boolean, trending boolean, not_featured boolean)
    join o on o.listing_id = x.listing_id
    where s.store_code = p_store order by x.slug, x.listing_id limit v_limit offset v_offset;
  else
    return query select * from public.public_catalog_live(p_store) c order by c.slug, c.listing_id limit v_limit offset v_offset;
  end if;
end $function$;
revoke all on function public.public_catalog(text,integer,integer) from public, anon, authenticated;
grant execute on function public.public_catalog(text,integer,integer) to anon, authenticated, service_role;
comment on function public.brain_ladder_night(text,boolean,uuid[]) is null;
