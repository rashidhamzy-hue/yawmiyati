-- Taager's own bundles, prepared for a later publishing session (owner, 28 Dec 2026, item 5; brain/taager-bundles.ts chooses).
-- Before this, bundles went through the same short list as single products and only a few were ever considered. Now every
-- bundle Taager lets us order is judged every night, and the list is kept here. Nothing in this file publishes anything.
create table public.brain_bundle_queue (
  store_code text not null references public.stores(code), sku text not null,
  rank integer not null, state text not null check (state in ('ready', 'look', 'left_out')), score numeric not null default 0,
  title text not null, section text, reasons jsonb not null default '[]'::jsonb,
  price_minor bigint check (price_minor > 0), separate_minor bigint, page jsonb not null default '{}'::jsonb, figures jsonb not null default '{}'::jsonb,
  made_at timestamptz not null default now(), primary key (store_code, sku));
comment on table public.brain_bundle_queue is 'Taager bundles to publish next, best first. ready = beats its pieces and has pictures; a person still looks at the picture. Service role only (holds profit).';
alter table public.brain_bundle_queue enable row level security;
revoke all on public.brain_bundle_queue from public, anon, authenticated;

create function public.brain_bundle_inputs(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with b as (select t.* from public.taager_catalog t join public.brain_settings bs on bs.store_code = p_store
              where t.market = p_store and t.item_type = 'bundle' and t.orderable and t.synced_at > now() - make_interval(hours => bs.stock_max_age_hours)
                and not exists (select 1 from public.brain_listings l where (l.store_code, l.sku) = (p_store, t.sku))),
  mk as (select e.sku, min(e.price_minor + e.delivery_minor) as door from public.market_price_evidence e
          where e.store_code = p_store and e.match = 'exact' and e.credible and e.confidence >= 0.8 and e.delivery_minor is not null and e.source <> 'taager_reseller' and e.seen_at > now() - interval '45 days' group by e.sku)
  select coalesce(jsonb_agg(jsonb_build_object('market', b.market, 'sku', b.sku, 'product_id', b.product_id, 'variant_id', b.variant_id, 'item_type', b.item_type, 'name', b.name, 'listing', b.listing,
      'detail', b.detail, 'alternatives', b.alternatives, 'orderable', b.orderable, 'stock_per_day', coalesce(v.per_day, 0), 'pieces_left', b.stock_pieces, 'market_door_minor', mk.door,
      'best_seller_rank', (select s.rank from public.taager_sections s where (s.market, s.sku, s.section) = (p_store, b.sku, 'best_seller') limit 1),
      'featured', exists (select 1 from public.taager_sections s where (s.market, s.sku, s.section) = (p_store, b.sku, 'featured')),
      'pieces', (select coalesce(jsonb_agg(jsonb_build_object('sku', p.id, 'quantity', p.n, 'title', coalesce(l.title, t.name),
            'ours_minor', case when l.sku is not null then l.price_minor end, 'min_minor', case when t.sku is not null then public.taager_minor(t.financials->'price', s.minor_digits) end) order by p.id), '[]'::jsonb)
          from (select x->>'id' as id, (x->>'n')::numeric::integer as n from jsonb_array_elements(public.taager_contents(b.detail)) x) p
          left join public.taager_catalog t on (t.market, t.sku) = (p_store, p.id)
          left join (select bl.sku, c.title, c.price_minor from public.store_listing_costs(p_store) c join public.brain_listings bl on (bl.store_code, bl.listing_id) = (p_store, c.listing_id) where c.visible) l on l.sku = p.id))
      order by b.sku), '[]'::jsonb)
    from b join public.stores s on s.code = p_store left join public.taager_stock_velocity(p_store) v on v.sku = b.sku left join mk on mk.sku = b.sku
$$;
revoke all on function public.brain_bundle_inputs(text) from public, anon, authenticated;
grant execute on function public.brain_bundle_inputs(text) to service_role;

create function public.brain_bundle_queue_save(p_store text, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 5000 then raise exception 'invalid_rows' using errcode = '22023'; end if;
  delete from public.brain_bundle_queue where store_code = p_store;
  insert into public.brain_bundle_queue(store_code, sku, rank, state, score, title, section, reasons, price_minor, separate_minor, page, figures)
  select p_store, e.v->>'sku', e.n, e.v->>'state', (e.v->>'score')::numeric, left(e.v->>'title', 300), e.v->>'section', coalesce(e.v->'reasons', '[]'::jsonb), (e.v->>'price_minor')::bigint, (e.v->>'separate_minor')::bigint, coalesce(e.v->'page', '{}'::jsonb), coalesce(e.v->'figures', '{}'::jsonb)
    from jsonb_array_elements(p_rows) with ordinality as e(v, n)
   where exists (select 1 from public.taager_catalog t where (t.market, t.sku, t.item_type) = (p_store, e.v->>'sku', 'bundle'));
  return (select jsonb_build_object('ready', count(*) filter (where q.state = 'ready'), 'look', count(*) filter (where q.state = 'look'), 'left_out', count(*) filter (where q.state = 'left_out')) from public.brain_bundle_queue q where q.store_code = p_store);
end $$;
revoke all on function public.brain_bundle_queue_save(text, jsonb) from public, anon, authenticated;
grant execute on function public.brain_bundle_queue_save(text, jsonb) to service_role;
