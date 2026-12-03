-- Session 8 (3 Dec 2026): the price audit, the supplier-data guard and two money rules.
-- 1. Saudi: at least US$5 per delivered order (owner). The database hides a product under the floor and refuses an
--    approval that would go under it; the brain's own figure is MARKETS.sa.marginFloorUsd.
-- 2. price_audit_input_core / price_audit_save / price_audit_latest: the daily loop audits every live price with the
--    pricing rules themselves (functions/_shared/brain/price-audit.ts) and stores the findings; the store check shows
--    them per product ("price_<flag>") so a wrong price is in /admin the next morning.
-- 3. supplier_data_issues: Taager rows whose figures cannot be right (placeholder costs, no room at the minimum, a
--    quantity price dearer per piece than singles, a cost far from its category). Reported by the store check.
-- 4. A quantity deal's "full cost" is the unit cost of every piece or Taager's own cost for that many when HIGHER.

update public.store_commerce_facts set margin_floor_minor = 1875, free_delivery_keep_minor = 1875 where store_code = 'sa';
-- The live free-delivery rule keeps counting only products whose margin pays the fee AND the new floor at the
-- threshold (raising the bar is the safe direction; without this the stricter keep would switch the rule off).
update public.store_offers o
   set meta = jsonb_set(coalesce(o.meta, '{}'::jsonb), '{min_margin_bps}',
         to_jsonb(greatest(coalesce(nullif(o.meta->>'min_margin_bps', '')::integer, 0), ceil((f.delivery_fee_minor + f.free_delivery_keep_minor) * 10000.0 / o.price_minor)::integer)))
  from public.store_commerce_facts f
 where o.store_code = 'sa' and f.store_code = 'sa' and o.kind = 'free_delivery' and o.status = 'approved' and o.price_minor > 0;

create table public.price_audit_runs (
  store_code text not null references public.stores(code) on delete cascade,
  audited_at timestamptz not null default now(),
  products integer not null, flagged integer not null,
  result jsonb not null,
  primary key (store_code, audited_at)
);
alter table public.price_audit_runs enable row level security;
revoke all on public.price_audit_runs from public, anon, authenticated;

create function public.supplier_data_issues(p_store text) returns table(sku text, issues text[])
language sql stable security definer set search_path = '' as $$
  with s as (select minor_digits from public.stores where code = p_store),
  t as (select c.sku, public.taager_minor(c.financials->'originalPrice', s.minor_digits) as cost, public.taager_minor(c.financials->'price', s.minor_digits) as floor,
               c.detail->>'categoryId' as cat, case when jsonb_typeof(c.financials->'tieredPricing') = 'array' then c.financials->'tieredPricing' else '[]'::jsonb end as tiers, s.minor_digits
          from public.taager_catalog c cross join s where c.market = p_store),
  cs as (select cat, count(*) as n, percentile_disc(0.5) within group (order by cost) as med from t where cost > 0 group by cat),
  x as (select t.sku, array_remove(array[
            case when t.floor is not null and t.floor < t.cost then 'minimum_under_cost'
                 when t.floor is not null and t.floor > t.cost and (t.floor - t.cost) * 10000 < 300 * t.floor then 'no_room_at_minimum' end,
            case when exists (select 1 from jsonb_array_elements(t.tiers) e
                               where (e->>'quantity')::integer >= 2
                                 and (public.taager_minor(e->'price', t.minor_digits) - public.taager_minor(e->'profit', t.minor_digits)) * 10000 > (e->>'quantity')::integer * t.cost * 10500) then 'tier_dearer_than_singles' end,
            -- Similar = the same Taager category; a category with fewer than 8 products is judged against the whole market.
            case when t.cost > 8 * (case when cs.n >= 8 then cs.med else (select percentile_disc(0.5) within group (order by a.cost) from t a where a.cost > 0) end) then 'cost_far_from_similar' end]::text[], null) as issues
          from t left join cs on cs.cat is not distinct from t.cat where t.cost > 0)
  select x.sku, x.issues from x where cardinality(x.issues) > 0
$$;
revoke all on function public.supplier_data_issues(text) from public, anon, authenticated;
grant execute on function public.supplier_data_issues(text) to service_role;

create function public.price_audit_input_core(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with s as (select minor_digits from public.stores where code = p_store),
  c as materialized (select * from public.store_listing_costs(p_store) where visible),
  st as materialized (select * from public.store_offer_state(p_store) where status = 'approved'),
  di as (select listing_id from st where kind = 'delivery_included' and problem is null)
  select jsonb_build_object(
    'delivery_rate_bps', (select bs.delivery_rate_bps from public.brain_settings bs where bs.store_code = p_store),
    'listings', coalesce((select jsonb_agg(jsonb_build_object(
        'listing_id', c.listing_id, 'sku', c.sku, 'slug', c.slug, 'title', c.title, 'category', c.category,
        'price_minor', c.price_minor, 'cost_minor', c.cost_minor, 'floor_minor', c.floor_minor,
        'max_minor', public.taager_minor(coalesce(t.financials->'pricingRange'->'max', t.financials->'maxPrice'), s.minor_digits),
        'tiers', case when jsonb_typeof(c.tiers) = 'array' then c.tiers else '[]'::jsonb end, 'is_bundle', coalesce(c.is_bundle, false),
        'delivery_included', c.listing_id in (select di.listing_id from di),
        'priced_with_delivery', coalesce((coalesce(b.pricing, a.decision)->>'delivery_included')::boolean, false),
        'band_exception', jsonb_typeof(coalesce(b.pricing, a.decision)->'band_exception') = 'object',
        'price_since', c.price_since, 'synced_at', t.synced_at) order by c.sku)
      from c cross join s
      join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, c.listing_id)
      left join public.taager_catalog t on (t.market, t.sku) = (p_store, c.sku)
      left join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id)), '[]'::jsonb),
    'offers', coalesce((select jsonb_agg(jsonb_build_object('id', st.id, 'kind', st.kind, 'listing_id', st.listing_id, 'quantity', st.quantity, 'price_minor', st.price_minor, 'title', st.title,
        'problem', st.problem, 'separate_minor', st.separate_minor, 'profit_full_minor', st.profit_full_minor, 'was_price_minor', st.was_price_minor, 'ends_at', st.ends_at,
        'items', case when st.kind = 'bundle' then st.items end))
      from st where st.kind <> 'free_delivery' and coalesce(st.problem, '') not in ('product_not_shown', 'piece_not_shown', 'not_started', 'ended')
        and (st.listing_id is null or st.listing_id in (select c.listing_id from c))), '[]'::jsonb),
    'daily_offers', coalesce((select jsonb_agg(jsonb_build_object('listing_id', o.listing_id, 'kind', o.kind, 'quantity', o.quantity, 'price_minor', o.price_minor, 'offer_day', o.offer_day,
        'regular_minor', nullif(o.meta->>'regular_minor', '')::bigint, 'starts_at', public.store_day_start(p_store, o.offer_day)))
      from public.store_daily_offers o where o.store_code = p_store and o.status = 'approved' and o.offer_day >= public.store_day(p_store)
        and o.listing_id in (select c.listing_id from c)), '[]'::jsonb),
    'evidence', coalesce((select jsonb_agg(jsonb_build_object('sku', e.sku, 'retailer', e.retailer, 'url', e.url, 'price_minor', e.price_minor, 'delivery_minor', e.delivery_minor,
        'match', e.match, 'confidence', e.confidence, 'credible', e.credible, 'source', e.source, 'seen_at', e.seen_at))
      from public.market_price_evidence e where e.store_code = p_store and e.sku in (select c.sku from c)), '[]'::jsonb))
$$;
revoke all on function public.price_audit_input_core(text) from public, anon, authenticated;
grant execute on function public.price_audit_input_core(text) to service_role;

create function public.price_audit_save(p_store text, p_result jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(p_result->'rows') <> 'array' then raise exception 'price_audit_rows_required'; end if;
  insert into public.price_audit_runs(store_code, products, flagged, result)
    values (p_store, coalesce((p_result->>'products')::integer, 0), coalesce((p_result->>'flagged')::integer, 0), p_result);
  delete from public.price_audit_runs where store_code = p_store and audited_at < now() - interval '30 days';
end $$;
revoke all on function public.price_audit_save(text, jsonb) from public, anon, authenticated;
grant execute on function public.price_audit_save(text, jsonb) to service_role;

-- Owner: the latest audit, whole (the /admin store check shows its flags per product; this is the full table).
create function public.price_audit_latest(p_store text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_build_object('audited_at', r.audited_at, 'products', r.products, 'flagged', r.flagged, 'result', r.result)
            from public.price_audit_runs r where r.store_code = p_store order by r.audited_at desc limit 1);
end $$;
revoke all on function public.price_audit_latest(text) from public, anon;
grant execute on function public.price_audit_latest(text) to authenticated;

-- A quantity deal at "full cost": every piece at the unit cost, or Taager's own cost for that many when higher.
do $$
declare s text := pg_get_functiondef('public.store_offer_state(text)'::regprocedure);
  a text := $a$public.store_profit(o.price_minor, o.quantity * c.cost_minor, null::bigint, f.vat_added_profit_bps) as p_full,$a$;
  b text := $b$public.store_profit(o.price_minor, greatest(o.quantity * c.cost_minor,
               coalesce((select (x->>'cost_minor')::bigint from jsonb_array_elements(c.tiers) x where (x->>'quantity')::integer = o.quantity limit 1), 0)), null::bigint, f.vat_added_profit_bps) as p_full,$b$;
begin
  if (length(s) - length(replace(s, a, ''))) / length(a) <> 1 then raise exception 'store_offer_state_full_cost_anchor'; end if;
  execute replace(s, a, b);
end $$;

-- The store check: the latest price audit's flags and the supplier-data guard, per product, and the audit's summary.
do $$
declare s text := pg_get_functiondef('public.store_check_core(text)'::regprocedure);
  a1 text := $a$  issues as (
    select p.*, array_remove(array[$a$;
  b1 text := $b$  sd as materialized (select d.sku, d.issues from public.supplier_data_issues(p_store) d where d.sku in (select st.sku from st)),
  pa as materialized (select r.audited_at, r.result from public.price_audit_runs r where r.store_code = p_store order by r.audited_at desc limit 1),
  paf as materialized (select (x->>'listing_id')::uuid as listing_id, array_agg('price_' || f.flag) as flags
                         from pa, jsonb_array_elements(pa.result->'rows') x, jsonb_array_elements_text(x->'flags') f(flag)
                        where pa.audited_at > now() - interval '36 hours' group by 1),
  issues as (
    select p.*, array_remove(array[$b$;
  a2 text := $a$    ]::text[], null) as problems$a$;
  b2 text := $b$    ]::text[], null)
      || coalesce((select paf.flags from paf where paf.listing_id = p.listing_id), '{}'::text[])
      || coalesce((select array_agg('supplier_' || i) from sd, unnest(sd.issues) i where sd.sku = p.sku), '{}'::text[]) as problems$b$;
  a3 text := $a$    'store', p_store, 'checked_at', now(),$a$;
  b3 text := $b$    'store', p_store, 'checked_at', now(),
    'price_audit', (select jsonb_build_object('audited_at', pa.audited_at, 'stale', pa.audited_at <= now() - interval '36 hours', 'products', pa.result->'products', 'flagged', pa.result->'flagged',
                      'counts', pa.result->'counts', 'dearer_at_lowest_allowed', pa.result->'dearer_at_lowest_allowed', 'no_exact_seller', pa.result->'no_exact_seller',
                      'sets', (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements(pa.result->'sets') x where jsonb_array_length(x->'flags') > 0)) from pa),$b$;
begin
  if (length(s) - length(replace(s, a1, ''))) / length(a1) <> 1 then raise exception 'store_check_audit_anchor_1'; end if;
  if (length(s) - length(replace(s, a2, ''))) / length(a2) <> 1 then raise exception 'store_check_audit_anchor_2'; end if;
  if (length(s) - length(replace(s, a3, ''))) / length(a3) <> 1 then raise exception 'store_check_audit_anchor_3'; end if;
  execute replace(replace(replace(s, a1, b1), a2, b2), a3, b3);
end $$;

-- 5. A brain pause says what KIND it is. Until now any brain pause (a refusal-rate pause too) was lifted as soon as a
--    rewritten page passed the shopper review; only page pauses may come back that way.
drop function public.brain_pause_listing(text, uuid, text);
create function public.brain_pause_listing(p_store text, p_listing uuid, p_reason text, p_kind text default 'page') returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.brain_listings set paused = jsonb_build_object('by', 'brain', 'kind', coalesce(nullif(p_kind, ''), 'page'), 'reason', left(p_reason, 400), 'at', now()), updated_at = now()
   where store_code = p_store and listing_id = p_listing and paused is null;
  return found;
end $$;
revoke all on function public.brain_pause_listing(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.brain_pause_listing(text, uuid, text, text) to service_role;

create or replace function public.brain_unpause_listing(p_store text, p_listing uuid, p_note text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.brain_listings
     set paused = null, updated_at = now(),
         extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('last_unpause', jsonb_build_object('at', now(), 'was', paused, 'note', left(coalesce(p_note, ''), 300)))
   where store_code = p_store and listing_id = p_listing and paused is not null and paused->>'by' = 'brain' and coalesce(paused->>'kind', 'page') = 'page';
  return found;
end $$;

-- 6. Products on the store whose Taager figures cannot be right are hidden (a brain pause of kind "supplier_data") and
--    come back by themselves once the figures are sane again. A dearer quantity tier alone is only reported: the single
--    price does not depend on it, and deals now count the dearer figure.
create function public.supplier_data_apply(p_store text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_hidden integer; v_back integer; v_suspect integer;
begin
  create temporary table _sd on commit drop as select d.sku, d.issues from public.supplier_data_issues(p_store) d;
  select count(*) into v_suspect from _sd;
  with up as (
    update public.brain_listings b
       set paused = jsonb_build_object('by', 'brain', 'kind', 'supplier_data', 'at', now(),
             'reason', 'Taager''s figures for this product cannot be right (' || array_to_string(d.issues, ', ') || '): hidden until they are.'), updated_at = now()
      from _sd d
     where b.store_code = p_store and b.sku = d.sku and b.paused is null and d.issues && array['minimum_under_cost', 'no_room_at_minimum', 'cost_far_from_similar']
    returning 1)
  select count(*) into v_hidden from up;
  with back as (
    update public.brain_listings b set paused = null, updated_at = now()
     where b.store_code = p_store and b.paused->>'by' = 'brain' and b.paused->>'kind' = 'supplier_data'
       and not exists (select 1 from _sd d where d.sku = b.sku and d.issues && array['minimum_under_cost', 'no_room_at_minimum', 'cost_far_from_similar'])
    returning 1)
  select count(*) into v_back from back;
  drop table _sd;
  return jsonb_build_object('suspect', v_suspect, 'hidden', v_hidden, 'back', v_back);
end $$;
revoke all on function public.supplier_data_apply(text) from public, anon, authenticated;
grant execute on function public.supplier_data_apply(text) to service_role;
