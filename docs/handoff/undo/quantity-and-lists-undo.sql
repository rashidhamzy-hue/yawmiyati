-- Refuses while a newer migration has changed one of these functions: this file writes them back whole and would take that change away too.
do $$ declare r record; begin for r in select * from (values
  ('public.taager_in_sync(text,timestamp with time zone)', 'd8464ee037950efa036ed685a6c790cd')) v(fn, was) loop
  if to_regprocedure(r.fn) is null or (select md5(p.prosrc) from pg_proc p where p.oid = to_regprocedure(r.fn)) <> r.was then raise exception 'undo the newer migrations first: % was changed after this one', r.fn; end if; end loop; end $$;
-- Undo of 20270112120000_quantity_and_lists.sql (docs/handoff/QUANTITY-AND-LISTS.md): the functions as they were, the marks gone.
drop function if exists public.bought_in_several(text,text,bigint), public.taager_offers_over(text,timestamp with time zone), public.taager_second_prices(jsonb,smallint);
CREATE OR REPLACE FUNCTION public.store_check_core(p_store text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with f as (select * from public.store_commerce_facts where store_code = p_store),
  st as (select * from public.brain_listing_state(p_store) where hidden_reason is distinct from 'unpublished'),
  c as (
    select st.listing_id, st.slug, st.title, st.sku, st.hidden_reason, x.category, x.price_minor, x.cost_minor, x.floor_minor, x.is_bundle, x.tiers,
           b.extras, b.not_featured, coalesce(b.pricing, a.decision) as pricing, a.content->'pictures' as pictures
      from st
      join public.store_listing_costs(p_store) x on x.listing_id = st.listing_id
      join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, st.listing_id)
      left join public.brain_product_analysis a
        on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id)),
  p as (
    select c.*,
      case when c.cost_minor is null or c.price_minor is null or c.price_minor <= 0 then null
           else public.store_profit(c.price_minor, c.cost_minor, c.floor_minor, f.vat_added_profit_bps) - f.undelivered_cost_minor end as profit_minor,
      f.margin_min_bps as margin_min_bps, case when c.not_featured then 7000 else f.margin_max_bps end as margin_max_bps, public.store_single_floor(f.store_code, case when c.pricing->'profit_level'->>'level' = 'flexible' then least(f.margin_floor_flexible_minor, f.margin_floor_minor) else f.margin_floor_minor end) as margin_floor_minor, (public.reporting_per_usd(f.store_code) * power(10, (select minor_digits from public.stores where code = p_store)))::numeric as minor_per_usd
    from c cross join f),
  sd as materialized (select d.sku, array_remove(d.issues, 'tier_dearer_than_singles') as issues from public.supplier_data_issues(p_store) d where d.sku in (select st.sku from st)),
  pa as materialized (select r.audited_at, r.result from public.price_audit_runs r where r.store_code = p_store order by r.audited_at desc limit 1),
  paf as materialized (select (x->>'listing_id')::uuid as listing_id, array_agg('price_' || f.flag) as flags
                         from pa, jsonb_array_elements(pa.result->'rows') x, jsonb_array_elements_text(x->'flags') f(flag)
                        where pa.audited_at > now() - interval '36 hours' group by 1),
  fam as materialized (select * from public.store_listing_family_rows(p_store)),
  twin as materialized (
    select g.sku from (
      select st.sku, min(st.sku) over (partition by lower(btrim(t.name))) as first_sku, max(st.sku) over (partition by lower(btrim(t.name))) as last_sku
        from st join public.taager_catalog t on (t.market, t.sku) = (p_store, st.sku)
       where st.hidden_reason is null and btrim(coalesce(t.name, '')) <> '') g
     where g.first_sku <> g.last_sku),
  shown_deals as materialized (select distinct q.listing_id from public.store_quantity_offers(p_store) q),
  setp as materialized (
    select k.listing_id, bool_and(v.listing_id is not null) as all_live, sum(v.price_minor * greatest((i->>'quantity')::integer, 1)) as pieces_minor
      from fam k join public.taager_catalog t on (t.market, t.sku) = (p_store, k.sku)
      cross join lateral jsonb_array_elements(case when jsonb_typeof(t.detail->'variant'->'bundleItems') = 'array' then t.detail->'variant'->'bundleItems' else '[]'::jsonb end) i
      left join fam v on v.sku = i->>'sku' and v.hidden_reason is null
     where k.hidden_reason is null and coalesce(i->>'quantity', '1') ~ '^[0-9]{1,3}$'
     group by k.listing_id having count(*) >= 2),
  issues as (
    select p.*, array_remove(array[
      case when p.hidden_reason is not null and p.hidden_reason <> 'in_family' then 'hidden_' || p.hidden_reason end,
      case when p.hidden_reason is null and exists (select 1 from fam a join fam o on o.base_sku = a.base_sku and o.listing_id <> a.listing_id and o.hidden_reason is null
                                                    where a.listing_id = p.listing_id and greatest(a.units, o.units) < 4 * least(a.units, o.units)) then 'duplicate_on_store' end,
      case when p.hidden_reason is null and p.sku in (select twin.sku from twin) then 'same_product_twice' end,
      case when p.hidden_reason is null and exists (select 1 from setp where setp.listing_id = p.listing_id and setp.all_live and p.price_minor >= setp.pieces_minor) then 'set_dearer_than_its_pieces' end,
      case when p.pictures->>'main_ok' = 'false' then 'weak_main_picture' end,
      case when p.is_bundle and (jsonb_typeof(p.extras->'bundle') <> 'array' or jsonb_array_length(p.extras->'bundle') = 0
             or exists (select 1 from jsonb_array_elements(p.extras->'bundle') e where btrim(coalesce(e->>'name', '')) = ''
                        or (btrim(coalesce(e->>'what', '')) = '' and jsonb_array_length(p.extras->'bundle') > 1))) then 'set_not_described' end,
      case when p.profit_minor is not null and p.profit_minor * 10000 > p.margin_max_bps::bigint * p.price_minor then 'margin_above_band' end,
      case when p.profit_minor is not null and (p.profit_minor < p.margin_floor_minor or p.profit_minor * 10000 < p.margin_min_bps::bigint * p.price_minor) then 'margin_below_band' end,
      case when jsonb_typeof(p.tiers) = 'array' and jsonb_array_length(p.tiers) > 0
             and not coalesce(p.is_bundle, false) and not coalesce(p.not_featured, false)
             and coalesce((select (x->>'price_minor')::bigint from jsonb_array_elements(p.tiers) x where (x->>'quantity')::integer = 2 limit 1), 2 * p.floor_minor) <= floor(2 * p.price_minor * 0.93)
             and p.hidden_reason is null and p.cost_minor is not null and p.price_minor > 0
             and public.store_profit(floor(2 * p.price_minor * 0.93)::bigint, 2 * p.cost_minor,
                   coalesce((select (x->>'price_minor')::bigint from jsonb_array_elements(p.tiers) x where (x->>'quantity')::integer = 2 limit 1), 2 * coalesce(p.floor_minor, p.cost_minor)),
                   (select ff.vat_added_profit_bps from public.store_commerce_facts ff where ff.store_code = p_store))
                 >= public.store_profit(p.price_minor, p.cost_minor, p.floor_minor, (select ff.vat_added_profit_bps from public.store_commerce_facts ff where ff.store_code = p_store))
             and not exists (select 1 from shown_deals sd2 where sd2.listing_id = p.listing_id) then 'no_quantity_deal' end,
      case when p.category is null then 'no_category' end,
      case when exists (select 1 from public.listing_review_latest_core(p_store) rv join public.brain_listings bl on bl.store_code = p_store and bl.listing_id = rv.listing_id
                         where rv.listing_id = p.listing_id and rv.verdict in ('fix', 'hide') and rv.reviewed_at >= bl.page_changed_at) then 'shopper_review' end,
      case when exists (select 1 from public.brain_listings bl, jsonb_array_elements(case when jsonb_typeof(bl.page->'specs') = 'array' then bl.page->'specs' else '[]'::jsonb end) e
                         where bl.store_code = p_store and bl.listing_id = p.listing_id
                           and (coalesce(e->>'value', '') ~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}' or coalesce(e->>'label', '') ~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}')) then 'supplier_code_on_page' end,
      case when p.floor_minor is not null and p.price_minor < p.floor_minor then 'under_taager_minimum' end
    ]::text[], null)
      || coalesce((select paf.flags from paf where paf.listing_id = p.listing_id), '{}'::text[])
      || coalesce((select array_agg('supplier_' || i) from sd, unnest(sd.issues) i where sd.sku = p.sku), '{}'::text[]) as problems
    from p)
  select jsonb_build_object(
    'store', p_store, 'checked_at', now(),
    'price_audit', (select jsonb_build_object('audited_at', pa.audited_at, 'stale', pa.audited_at <= now() - interval '36 hours', 'products', pa.result->'products', 'flagged', pa.result->'flagged',
                      'counts', pa.result->'counts', 'dearer_at_lowest_allowed', pa.result->'dearer_at_lowest_allowed', 'no_exact_seller', pa.result->'no_exact_seller',
                      'sets', (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements(pa.result->'sets') x where jsonb_array_length(x->'flags') > 0)) from pa),
    'products_on_store', (select count(*) from issues),
    'visible', (select count(*) from issues where hidden_reason is null),
    'counts', coalesce((select jsonb_object_agg(k, n) from (select unnest(problems) k, count(*) n from issues group by 1) z), '{}'::jsonb),
    'sections', (select jsonb_agg(jsonb_build_object('category', s.cat, 'visible', coalesce(v.n, 0), 'thin', coalesce(v.n, 0) < 12) order by s.cat)
                   from unnest(array['kids','home','kitchen','beauty','wellness','organize','cleaning','appliances','grooming','tools','car']) s(cat)
                   left join (select category, count(*) n from issues where hidden_reason is null group by 1) v on v.category = s.cat),
    'products', coalesce((select jsonb_agg(jsonb_build_object('listing_id', listing_id, 'slug', slug, 'title', title, 'sku', sku, 'problems', problems,
                  'price_usd', round(price_minor / minor_per_usd, 2), 'profit_usd', round(profit_minor / minor_per_usd, 2),
                  'margin_pct', case when profit_minor is null then null else round(profit_minor * 100.0 / price_minor) end)
                  order by array_length(problems, 1) desc, title)
               from issues where cardinality(problems) > 0), '[]'::jsonb));
$function$;
CREATE OR REPLACE FUNCTION public.store_listing_costs_compute(p_store text)
 RETURNS TABLE(listing_id uuid, slug text, title text, price_minor bigint, cost_minor bigint, floor_minor bigint, category text, image text, visible boolean, is_bundle boolean, score numeric, quantity_offers jsonb, sku text, tiers jsonb, addon jsonb, sale jsonb, price_since timestamp with time zone, positioning text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select st.listing_id, st.slug, st.title, st.price_minor,
         public.taager_minor(t.financials->'originalPrice', s.minor_digits),
         public.taager_minor(t.financials->'price', s.minor_digits),
         st.category, st.image, st.hidden_reason is null,
         jsonb_array_length(coalesce(b.extras->'bundle', '[]'::jsonb)) > 0 or coalesce(t.item_type, '') = 'bundle',
         a.score, coalesce(b.extras->'quantity_offers', '[]'::jsonb),
         b.sku, public.taager_tiers(t.financials, s.minor_digits),
         public.taager_discount(t.detail, 'second_placement', s.minor_digits),
         case when public.taager_sale_on(t.sale, now()) and coalesce(t.detail_synced_at, t.synced_at) > now() - interval '72 hours' then t.sale end,
         b.price_since, a.decision->>'positioning', public.taager_utc(t.listing->>'createdAt')
  from public.brain_listing_state(p_store) st
  join public.stores s on s.code = p_store
  join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, st.listing_id)
  left join public.taager_catalog t on (t.market, t.sku) = (p_store, st.sku)
  left join public.brain_product_analysis a
    on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id)
$function$;
CREATE OR REPLACE FUNCTION public.store_quantity_offers_compute(p_store text)
 RETURNS TABLE(listing_id uuid, quantity integer, price_minor bigint, sku text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with x as (
    select o.listing_id, o.quantity, o.price_minor, null::text as sku
      from public.store_offer_state(p_store) o where o.kind = 'quantity' and o.status = 'approved' and o.problem is null
    union all
    select p.head_listing_id, p.quantity, p.price_minor, p.sku
      from public.store_listing_families(p_store) p
      join public.brain_listings h on (h.store_code, h.listing_id) = (p_store, p.head_listing_id)
     where p.quantity in (2, 3) and p.price_minor < p.quantity * h.price_minor
  ),
  day as materialized (select l.listing_id, l.price_minor from public.store_daily_live(p_store) l),
  d as materialized (
    select distinct on (x.listing_id, x.quantity) x.* from x
     where not exists (select 1 from day where day.listing_id = x.listing_id and x.price_minor > floor(x.quantity * day.price_minor * 0.95))
     order by x.listing_id, x.quantity, x.price_minor, (x.sku is null))
  select d.listing_id, d.quantity, d.price_minor, d.sku from d
   where d.listing_id not in (select w.listing_id from public.stock_low_listings(p_store) w) and not exists (select 1 from d s where s.listing_id = d.listing_id and s.quantity < d.quantity
                       and d.price_minor * s.quantity > s.price_minor * d.quantity)
     and not exists (select 1 from d s where s.listing_id = d.listing_id and s.quantity > d.quantity and s.price_minor <= d.price_minor)
$function$;
CREATE OR REPLACE FUNCTION public.taager_after_sync_take(p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare b record;
begin
  -- An import that broke off: what it brought is in the catalogue, so it is looked after too. It is never a full read.
  update public.taager_sync_batches set after = after || '{"broken_off": true}'::jsonb where completed_at is null and handled_at is null and rows_received > 0 and imported_at < p_now - interval '30 minutes' and not after ? 'broken_off';
  update public.taager_sync_batches set handled_at = p_now, reported_at = p_now where completed_at is null and handled_at is null and rows_received = 0 and verdict is null and imported_at < p_now - interval '30 minutes';
  -- A store whose nightly loop the owner switched off is left alone.
  update public.taager_sync_batches y set handled_at = p_now, after = y.after || '{"off": true}'::jsonb where y.handled_at is null and y.completed_at is not null and exists (select 1 from public.brain_settings x where x.store_code = y.market and x.daily_loop_enabled = false);
  update public.taager_sync_batches set handled_at = p_now, after = after || '{"failed": true}'::jsonb where handled_at is null and tries >= 5 and coalesce(lease_until, '-infinity') <= p_now;
  if exists (select 1 from public.taager_sync_batches where handled_at is null and lease_until > p_now) then return null; end if;
  select s.id, s.market into b from public.taager_sync_batches s
   where s.handled_at is null and (s.completed_at < p_now - interval '2 minutes' or s.after ? 'broken_off')
     -- The newest one of the store speaks for the earlier ones; a store that is being imported right now waits.
     and not exists (select 1 from public.taager_sync_batches n where n.market = s.market and n.handled_at is null and n.id <> s.id and (n.imported_at, n.id) > (s.imported_at, s.id) and (n.completed_at is not null or n.after ? 'broken_off'))
     and not exists (select 1 from public.taager_sync_batches n where n.market = s.market and n.completed_at is null and n.handled_at is null and not n.after ? 'broken_off')
   order by s.imported_at limit 1;
  if not found then return null; end if;
  update public.taager_sync_batches set tries = tries + 1, lease_until = p_now + interval '5 minutes' where id = b.id;
  return jsonb_build_object('store', b.market, 'batch', b.id);
end $function$;
CREATE OR REPLACE FUNCTION public.taager_discount(p_detail jsonb, p_type text, p_digits smallint)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object('price_minor', public.taager_minor(d->'price', p_digits),
           'cost_minor', public.taager_minor(d->'price', p_digits) - round((d->>'profit')::numeric * power(10::numeric, p_digits))::bigint,
           'starts_at', d->>'startsAt', 'expires_at', d->>'expiresAt')
  from jsonb_array_elements(case when jsonb_typeof(p_detail->'variant'->'financials'->'discounts') = 'array'
                                 then p_detail->'variant'->'financials'->'discounts' else '[]'::jsonb end) d
  where d->>'type' = p_type and jsonb_typeof(d->'profit') = 'number' and (d->>'profit')::numeric >= 0
    and public.taager_minor(d->'price', p_digits) - round((d->>'profit')::numeric * power(10::numeric, p_digits))::bigint > 0
  limit 1
$function$;
CREATE OR REPLACE FUNCTION public.taager_in_sync(p_store text, p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v jsonb; v_digits smallint; v_full record; v_last record; v_built timestamptz; v_released boolean; v_proven boolean; v_lists integer;
begin
  select st.minor_digits, st.catalog_release_enabled into v_digits, v_released from public.stores st where st.code = p_store;
  if v_digits is null then return null; end if;
  select b.id, b.completed_at into v_full from public.taager_sync_batches b where b.market = p_store and b.is_full and b.completed_at is not null order by b.completed_at desc limit 1;
  select b.* into v_last from public.taager_sync_batches b where b.market = p_store and b.source <> 'taager-stock' and (b.completed_at is not null or b.rows_received > 0) order by b.imported_at desc, b.id limit 1;
  select s.built_at into v_built from public.public_snapshot s where s.store_code = p_store and s.built_at > '-infinity';
  v_proven := public.taager_offer_counts(p_store, 'sale');
  -- An empty list Taager still shows deals in, or the other way round (taager_list_check): products that differ, each once a kind.
  select coalesce(sum((k.value->>'n')::integer), 0) into v_lists from public.taager_list_checks c cross join lateral jsonb_each(c.result->'diff') l cross join lateral jsonb_each(l.value) k where c.market = p_store and k.key <> 'not_in_catalogue';
  with seen as materialized (select x.listing_id, x.price_minor::bigint as price, x.sale_price_minor as sale from public.public_snapshot s, jsonb_to_recordset(s.catalog) x(listing_id uuid, price_minor text, sale_price_minor bigint) where s.store_code = p_store and v_released),
  state as materialized (select st.listing_id, st.price_minor, st.hidden_reason from public.brain_listing_state(p_store) st),
  shop as (select seen.*, b.price_minor as own, t.sku, t.orderable, public.taager_minor(t.financials->'price', v_digits) as low, public.taager_max(t.financials, v_digits) as high,
                  t.sku is null or (v_full.id is not null and t.seen_in_full_batch is distinct from v_full.id and t.synced_at < v_full.completed_at) as gone
             from seen join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, seen.listing_id) left join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku)),
  days as (select d.listing_id from public.store_daily_live(p_store) d join public.store_daily_offers o on o.id = d.id join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, d.listing_id) join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku)
            where (o.meta->>'taager_sale')::boolean and not public.taager_sale_on(t.sale, p_now)),
  why as (
    select 'never' as code, 1 as n where v_released and v_full.id is null
    union all select 'old_sync', floor(extract(epoch from p_now - v_full.completed_at) / 3600)::integer where v_released and v_full.completed_at < p_now - interval '48 hours'
    union all select 'part', 1 where v_full.id is not null and (v_last.completed_at is null or not v_last.is_full) and v_last.imported_at > v_full.completed_at
    union all select 'work_open', 1 where v_last.id is not null and (v_last.handled_at is null and coalesce(v_last.completed_at, v_last.imported_at) < p_now - interval '15 minutes' or v_last.after ? 'failed')
    union all select 'gone_shown', count(*)::integer from shop where gone
    union all select 'out_shown', count(*)::integer from shop where not gone and not orderable
    union all select 'under_minimum', count(*)::integer from shop where not gone and orderable and (price < low or (sale < low and not coalesce(v_proven, false)))
    union all select 'over_maximum', count(*)::integer from shop where not gone and orderable and high >= coalesce(low, 0) and price > high
    union all select 'old_price', count(*)::integer from shop where price <> own and not gone and orderable and price >= low
    union all select 'sale_over', count(*)::integer from days
    union all select 'not_shown_yet', count(*)::integer from state where v_released and v_built is not null and state.hidden_reason is null and not exists (select 1 from seen where seen.listing_id = state.listing_id)
       and not exists (select 1 from public.store_colour_rows(p_store) r where r.listing_id = state.listing_id and r.head_listing_id <> r.listing_id)
    union all select 'bundle_page', count(*)::integer from state join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, state.listing_id) join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku) where state.hidden_reason = 'bundle_contents_changed'
    union all select 'lists', v_lists where v_lists > 0
    union all select 'not_stored', cardinality(public.taager_not_stored(p_store)))
  select jsonb_build_object('store', p_store, 'at', p_now, 'shown', (select count(*) from seen), 'open', coalesce(v_released, false),
    'why', coalesce((select jsonb_object_agg(why.code, why.n) from why where why.n > 0), '{}'::jsonb),
    'resting', coalesce((select jsonb_object_agg(q.k, q.n) from (select case when state.hidden_reason in ('out_of_stock', 'missing_from_catalogue') then state.hidden_reason else 'no_price' end as k, count(*) as n from state
       where state.hidden_reason in ('out_of_stock', 'missing_from_catalogue', 'no_supplier_cost', 'below_supplier_cost', 'margin_below_floor', 'margin_below_share', 'under_supplier_minimum', 'over_supplier_maximum') group by 1) q), '{}'::jsonb)) into v;
  if v->'why' ? 'not_stored' then v := v || jsonb_build_object('parts', to_jsonb(public.taager_not_stored(p_store))); end if;
  return v || jsonb_build_object('ok', v->'why' = '{}'::jsonb);
end $function$;
CREATE OR REPLACE FUNCTION public.taager_list_check(p_store text, p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with d as (select case when p_store in ('om', 'iq') then 3 else 2 end::smallint as digits),
  r as materialized (select * from public.taager_list_reads x where x.market = p_store and x.read_at > p_now - interval '3 days'),
  li as materialized (select s.section, s.sku, r.prices->s.sku as seen, t.sku is not null as known, t.financials, coalesce(t.orderable, false) as orderable,
           case when public.taager_sale_on(t.sale, r.read_at) then t.sale end as sale, public.taager_tiers(t.financials, d.digits) as tiers, public.taager_discount(t.detail, 'second_placement', d.digits) as second,
           public.taager_minor(t.financials->'price', d.digits) as one, d.digits
      from r cross join d join public.taager_sections s on (s.market, s.section) = (r.market, r.section) left join public.taager_catalog t on (t.market, t.sku) = (p_store, s.sku)
     where r.state = 'read' and r.section in ('list:offers', 'list:discount-on-quantities', 'list:second-in-placement')),
  held as (select t.sku, public.taager_sale_on(t.sale, p_now) as on_sale, public.taager_tiers(t.financials, d.digits) <> '[]'::jsonb as tiered, public.taager_discount(t.detail, 'second_placement', d.digits) is not null as second
      from public.taager_catalog t cross join d where t.market = p_store and t.orderable),
  diff as (
    select 'offers'::text as list, 'no_sale_here'::text as kind, sku from li where section = 'list:offers' and known and sale is null
    union all select 'offers', 'other_price', sku from li where section = 'list:offers' and sale is not null and jsonb_typeof(seen->'sale') = 'number' and public.taager_minor(seen->'sale', digits) <> (sale->>'price_minor')::bigint
    union all select 'offers', 'not_in_list', h.sku from held h where h.on_sale and exists (select 1 from r where r.section = 'list:offers' and (r.state = 'empty' or r.state = 'read') and r.complete) and not exists (select 1 from li where li.section = 'list:offers' and li.sku = h.sku)
    union all select 'quantity', 'no_quantity_price_here', sku from li where section = 'list:discount-on-quantities' and known and tiers = '[]'::jsonb
    union all select 'quantity', 'other_price', sku from li where section = 'list:discount-on-quantities' and exists (
        select 1 from jsonb_array_elements(case when jsonb_typeof(seen->'tiers') = 'array' then seen->'tiers' else '[]'::jsonb end) x join jsonb_array_elements(tiers) y on x->0 = y->'quantity' where public.taager_minor(x->1, digits) <> (y->>'price_minor')::bigint)
    union all select 'quantity', 'not_in_list', h.sku from held h where h.tiered and exists (select 1 from r where r.section = 'list:discount-on-quantities' and r.state in ('empty', 'read') and r.complete) and not exists (select 1 from li where li.section = 'list:discount-on-quantities' and li.sku = h.sku)
    -- The list shows the price of several pieces as if it were the price: said, never taken over.
    union all select 'quantity', 'shows_price_of_several', sku from li where section = 'list:discount-on-quantities' and jsonb_typeof(seen->'one') = 'number' and public.taager_minor(seen->'one', digits) <> one
        and exists (select 1 from jsonb_array_elements(tiers) y where (y->>'price_minor')::bigint = public.taager_minor(seen->'one', digits))
    union all select 'second', 'no_second_price_here', sku from li where section = 'list:second-in-placement' and known and second is null
    union all select 'second', 'other_price', sku from li where section = 'list:second-in-placement' and second is not null and jsonb_typeof(seen->'second') = 'number' and public.taager_minor(seen->'second', digits) <> (second->>'price_minor')::bigint
    union all select 'second', 'not_in_list', h.sku from held h where h.second and exists (select 1 from r where r.section = 'list:second-in-placement' and r.state in ('empty', 'read') and r.complete) and not exists (select 1 from li where li.section = 'list:second-in-placement' and li.sku = h.sku)
    union all select case section when 'list:offers' then 'offers' when 'list:discount-on-quantities' then 'quantity' else 'second' end, 'not_in_catalogue', sku from li where not known)
  , shown as materialized (select t.sku, t.listing->'financials'->>'discountType' as kind, public.taager_minor(t.listing->'financials'->'discountedPrice', d.digits) as price, t.sale, public.taager_discount(t.detail, 'second_placement', d.digits) as second
      from public.taager_catalog t cross join d where t.market = p_store and t.orderable and t.synced_at > p_now - interval '3 days' and t.listing->'financials'->>'discountType' in ('sale', 'second_placement') and jsonb_typeof(t.listing->'financials'->'discountedPrice') = 'number'),
  every_diff as (select * from diff
    union all select 'listing', 'no_sale_here', sku from shown where kind = 'sale' and sale is null
    union all select 'listing', 'no_second_price_here', sku from shown where kind = 'second_placement' and second is null
    union all select 'listing', 'other_price', sku from shown where price <> (case kind when 'sale' then sale else second end->>'price_minor')::bigint)
  select jsonb_build_object(
    'lists', coalesce((select jsonb_object_agg(section, jsonb_build_object('state', state, 'products', products, 'pages', pages, 'complete', complete)) from r), '{}'::jsonb),
    'diff', coalesce((select jsonb_object_agg(list, k) from (select list, jsonb_object_agg(kind, jsonb_build_object('n', n, 'skus', skus)) as k
              from (select list, kind, count(*) as n, to_jsonb((array_agg(sku order by sku))[1:20]) as skus from every_diff group by 1, 2) a group by list) b), '{}'::jsonb))
$function$;
CREATE OR REPLACE FUNCTION public.taager_order_expect()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_digits smallint; v_types text[] := '{}'; v_sum bigint := 0; v_full bigint := 0; i record; v_cost bigint; v_line bigint; v_seen text[] := '{}';
begin
  -- An order must never fail because of this note.
  begin
    select s.minor_digits into v_digits from public.stores s where s.code = new.store_code;
    for i in select x.value->>'sku' as sku, greatest((x.value->>'quantity')::integer, 1) as n, nullif(x.value->>'set', '') as pair, x.ordinality as ord,
                    t.financials, t.sale, t.detail, t.item_type
               from jsonb_array_elements(new.items) with ordinality x left join public.taager_catalog t on (t.market, t.sku) = (new.store_code, x.value->>'sku') order by x.ordinality loop
      v_cost := public.taager_minor(i.financials->'originalPrice', v_digits);
      if v_cost is null then v_sum := null; exit; end if;
      v_line := i.n * v_cost; v_full := v_full + v_line;
      if i.item_type = 'bundle' then v_types := v_types || 'bundle'::text; end if;
      if i.pair is not null and i.pair = any(v_seen) then
        -- The second product of a pair, at Taager's price for another product in the cart.
        v_line := i.n * coalesce((public.taager_discount(i.detail, 'second_placement', v_digits)->>'cost_minor')::bigint, v_cost); v_types := v_types || 'second_product'::text;
      elsif i.n > 1 and exists (select 1 from jsonb_array_elements(public.taager_tiers(i.financials, v_digits)) r where (r->>'quantity')::integer = i.n and (r->>'cost_minor')::bigint < i.n * v_cost) then
        select (r->>'cost_minor')::bigint into v_line from jsonb_array_elements(public.taager_tiers(i.financials, v_digits)) r where (r->>'quantity')::integer = i.n limit 1; v_types := v_types || 'quantity'::text;
      elsif public.taager_sale_on(i.sale, now()) and (i.sale->>'cost_minor')::bigint < v_cost then
        v_line := i.n * (i.sale->>'cost_minor')::bigint; v_types := v_types || 'sale'::text;
      end if;
      if i.pair is not null then v_seen := v_seen || i.pair; end if;
      v_sum := v_sum + v_line;
    end loop;
    if cardinality(v_types) > 0 then
      insert into public.taager_order_charges(store_code, order_number, types, expected_minor, listed_minor)
      values (new.store_code, new.order_number, array(select distinct k from unnest(v_types) k order by k), v_sum, case when v_sum is not null then v_full end) on conflict do nothing;
      -- The fifth uncompared order stops a watched kind: the pages must follow (the mark is on this table).
      update public.taager_offer_trust set note = note where store_code = new.store_code and offer_type = any(v_types) and state = 'watching';
    end if;
  exception when others then
    insert into public.taager_order_charges(store_code, order_number, types, note) values (new.store_code, new.order_number, array['sale', 'quantity', 'second_product', 'bundle'], left('not worked out: ' || sqlerrm, 400)) on conflict do nothing;
  end;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.taager_sync_check(p_store text, p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v jsonb;
begin
  if exists (select 1 from public.taager_list_checks c where c.market = p_store and c.checked_at = '-infinity') then
    update public.taager_list_checks set checked_at = p_now, result = public.taager_list_check(p_store, p_now) where market = p_store;
  end if;
  v := public.taager_in_sync(p_store, p_now);
  if v is null then return null; end if;
  insert into public.taager_sync_checks(market, checked_at, ok, result) values (p_store, p_now, (v->>'ok')::boolean, v) on conflict (market) do update set checked_at = excluded.checked_at, ok = excluded.ok, result = excluded.result;
  return v;
end $function$;
alter table public.taager_catalog drop column if exists offers_over;
update public.taager_list_checks set checked_at = '-infinity' where checked_at > '-infinity';
insert into public.public_snapshot_changes(soft, store_code) select false, s.code from public.stores s;
