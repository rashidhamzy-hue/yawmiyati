-- After each sync: do the five stores show what Taager has? (owner, 28 Dec 2026; docs/handoff/ADS-SOCIAL-2026-12-28.md, section 12)
--   What a shopper reads is compared with Taager's own rows, product by product, not with our own rules' answer. Kept per store, looked at again every
--   hour (a sale can end between two syncs), told in the one message after a sync and on /admin: "all in sync", or what is not and why.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

create table public.taager_sync_checks (market text primary key references public.stores(code), checked_at timestamptz not null, ok boolean not null, result jsonb not null check (jsonb_typeof(result) = 'object'));
alter table public.taager_sync_checks enable row level security;
revoke all on public.taager_sync_checks from public, anon, authenticated;
comment on table public.taager_sync_checks is 'Private. Whether each store shows what Taager has: counts and reasons, never a supplier figure.';

/* Counts and reasons only. "resting": rightly not on sale (sold out, gone, no price that earns), which is being in sync. */
create function public.taager_in_sync(p_store text, p_now timestamptz default now()) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb; v_digits smallint; v_full record; v_last record; v_built timestamptz; v_released boolean; v_proven boolean; v_lists integer;
begin
  select st.minor_digits, st.catalog_release_enabled into v_digits, v_released from public.stores st where st.code = p_store;
  if v_digits is null then return null; end if;
  select b.id, b.completed_at into v_full from public.taager_sync_batches b where b.market = p_store and b.is_full and b.completed_at is not null order by b.completed_at desc limit 1;
  select b.* into v_last from public.taager_sync_batches b where b.market = p_store and (b.completed_at is not null or b.rows_received > 0) order by b.imported_at desc, b.id limit 1;
  select s.built_at into v_built from public.public_snapshot s where s.store_code = p_store and s.built_at > '-infinity';
  select f.taager_discounts_proven into v_proven from public.store_commerce_facts f where f.store_code = p_store;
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
    union all select 'lists', v_lists where v_lists > 0)
  select jsonb_build_object('store', p_store, 'at', p_now, 'shown', (select count(*) from seen), 'open', coalesce(v_released, false),
    'why', coalesce((select jsonb_object_agg(why.code, why.n) from why where why.n > 0), '{}'::jsonb),
    'resting', coalesce((select jsonb_object_agg(q.k, q.n) from (select case when state.hidden_reason in ('out_of_stock', 'missing_from_catalogue') then state.hidden_reason else 'no_price' end as k, count(*) as n from state
       where state.hidden_reason in ('out_of_stock', 'missing_from_catalogue', 'no_supplier_cost', 'below_supplier_cost', 'margin_below_floor', 'margin_below_share', 'under_supplier_minimum', 'over_supplier_maximum') group by 1) q), '{}'::jsonb)) into v;
  return v || jsonb_build_object('ok', v->'why' = '{}'::jsonb);
end $$;

create function public.taager_sync_check(p_store text, p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb := public.taager_in_sync(p_store, p_now);
begin
  if v is null then return null; end if;
  insert into public.taager_sync_checks(market, checked_at, ok, result) values (p_store, p_now, (v->>'ok')::boolean, v) on conflict (market) do update set checked_at = excluded.checked_at, ok = excluded.ok, result = excluded.result;
  return v;
end $$;

/* The owner's page: the last check of every store the reader belongs to. */
create function public.owner_sync_state() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(c.result order by array_position(array['sa', 'ae', 'om', 'eg', 'iq'], c.market)), '[]'::jsonb) from public.taager_sync_checks c where public.brain_is_member(c.market)
$$;

-- The message after a sync says it for all five stores, also for one that this sync did not bring. It goes out four minutes after the last import, so the
-- shoppers' copy has been renewed by then; a copy that is still old is exactly what must be told.
select pg_temp.swap('public.taager_sync_report(timestamptz)', $o$  n := public.owner_channel_put($o$, $n$  v := v || jsonb_build_object('in_sync', (select coalesce(jsonb_agg(public.taager_sync_check(s.code, p_now) order by array_position(array['sa', 'ae', 'om', 'eg', 'iq'], s.code)), '[]'::jsonb) from public.stores s where s.catalog_release_enabled));
  n := public.owner_channel_put($n$);
-- Between two syncs: one store a minute, each at most once an hour, and only while nothing else waits.
select pg_temp.swap('public.taager_after_sync_tick(timestamptz)', $o$then return 0; end if;
  -- The nightly run does$o$, $n$then
    if not (t >= time '03:10' and t <= time '04:06') then
      perform public.taager_sync_check(c.market, p_now) from (select x.market from public.taager_sync_checks x where x.checked_at < p_now - interval '1 hour' order by x.checked_at limit 1) c;
    end if;
    return 0;
  end if;
  -- The nightly run does$n$);

revoke all on function public.taager_in_sync(text, timestamptz), public.taager_sync_check(text, timestamptz), public.owner_sync_state() from public, anon, authenticated, service_role;
grant execute on function public.taager_in_sync(text, timestamptz), public.taager_sync_check(text, timestamptz) to service_role;
grant execute on function public.owner_sync_state() to authenticated;
