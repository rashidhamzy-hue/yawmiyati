-- The stock of a Taager bundle (owner, 28 Dec 2026; docs/handoff/ADS-SOCIAL-2026-12-28.md, section 12).
--   Taager gives a bundle no count of its own: its band says "not_available" and its remaining quantity 0 while its own "orderable" flag is true. The rule
--   for ordinary products therefore hid every bundle. A bundle now follows Taager's flag and availability AND its pieces: each one orderable, with enough
--   for its quantity. Pieces left = the smallest number the pieces allow. A piece we do not have on file: Taager's flag is trusted, the bundle is marked
--   "pieces unknown" and is never advertised. Unknown is null here: never 0, never "out of stock". The rule for ordinary products is unchanged.
--   The answer depends on other rows, so it is stored and worked out again whenever a piece changes. "preorderable" is never read: it is not stock.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

-- ------------------------------------------------------------------ 1. three stored answers
alter table public.taager_catalog alter column orderable drop expression;
alter table public.taager_catalog add column stock_pieces integer check (stock_pieces >= 0), add column pieces_unknown boolean not null default false;
comment on column public.taager_catalog.stock_pieces is 'Pieces left at Taager; null = not known. A bundle: the smallest number its pieces allow.';
comment on column public.taager_catalog.pieces_unknown is 'A bundle with a piece we do not have on file (or contents never read): sold on Taager''s flag, never advertised.';
create index taager_catalog_bundles on public.taager_catalog (market) where item_type = 'bundle';

/* The most there can be: the count itself where Taager gives one, else the upper end of the band. Null = no upper end known. */
create function public.taager_pieces_most(p_listing jsonb, p_detail jsonb) returns integer language sql immutable set search_path = '' as $$
  select case when b.v = 'not_available' then 0
              when jsonb_typeof(p_detail->'variant'->'merchantInfo'->'remainingQuantity') = 'number' and (p_detail->'variant'->'merchantInfo'->>'remainingQuantity')::numeric between 1 and coalesce(b.high, 10000000)
              then floor((p_detail->'variant'->'merchantInfo'->>'remainingQuantity')::numeric)::integer else b.high end
    from (select v, case when v ~ '^from_[0-9]{1,8}_to_[0-9]{1,8}$' then substring(v from '_to_([0-9]+)$')::integer when v ~ '^less_than_[0-9]{1,8}$' then greatest(substring(v from '([0-9]+)$')::integer - 1, 0) end as high
            from (select p_listing->'stockAvailability'->>'stockBucket' as v) a) b
$$;

/* What a bundle's pieces allow. A piece Taager's latest full list no longer holds is not on file any more. */
create function public.taager_bundle_stock(p_market text, p_sku text, p_detail jsonb, out orderable boolean, out pieces integer, out unknown boolean) language plpgsql stable security definer set search_path = '' as $$
declare v_contents jsonb := public.taager_contents(p_detail); v_flag boolean; v_missing integer; v_stop boolean; v_low integer; v_no_count integer; v_most integer;
begin
  v_flag := p_detail is not null and coalesce(p_detail->>'active', 'true') <> 'false' and coalesce(p_detail->'variant'->'merchantInfo'->>'orderable', 'true') <> 'false'
    and coalesce(p_detail->'variant'->>'availability', 'available') in ('available', 'limited', 'available_with_low_qty');
  with fs as (select b.id, b.completed_at from public.taager_sync_batches b where b.market = p_market and b.is_full and b.completed_at is not null order by b.completed_at desc limit 1),
  it as (select e->>'id' as id, greatest(ceil((e->>'n')::numeric), 1)::integer as n from jsonb_array_elements(v_contents) e),
  pc as (select it.n, t.sku, t.orderable, t.pieces_unknown, t.stock_pieces, case when t.item_type = 'bundle' then t.stock_pieces else public.taager_pieces_most(t.listing, t.detail) end as most
           from it left join lateral (select c.* from public.taager_catalog c left join fs on true
             where c.market = p_market and c.sku <> p_sku and (c.sku = it.id or c.product_id = case when it.id ~ '^[0-9]{1,12}$' then it.id::bigint end)
               and not (fs.id is not null and c.seen_in_full_batch is distinct from fs.id and c.synced_at < fs.completed_at)
             order by (c.sku = it.id) desc, c.orderable desc, c.sku limit 1) t on true)
  select count(*) filter (where pc.sku is null or pc.pieces_unknown), bool_or(pc.sku is not null and not pc.orderable), min(greatest(pc.stock_pieces, 1) / pc.n), count(*) filter (where pc.stock_pieces is null), min(pc.most / pc.n)
    into v_missing, v_stop, v_low, v_no_count, v_most from pc;
  unknown := v_contents = '[]'::jsonb or v_missing > 0;
  orderable := v_flag and not coalesce(v_stop, false) and coalesce(v_most, 1) >= 1;
  -- "Less than 10" for a piece that is needed twice: perhaps enough, perhaps not. Taager's flag decides, and no number is claimed.
  pieces := case when not orderable then 0 when unknown or v_no_count > 0 or v_low < 1 then null else v_low end;
end $$;

create function public.taager_catalog_stock() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.item_type = 'bundle' then select s.orderable, s.pieces, s.unknown into new.orderable, new.stock_pieces, new.pieces_unknown from public.taager_bundle_stock(new.market, new.sku, new.detail) s;
  else new.orderable := public.taager_row_orderable(new.listing, new.detail); new.stock_pieces := public.taager_pieces(new.listing, new.detail); new.pieces_unknown := false; end if;
  return new;
end $$;

/* Bundles worked out again: those holding one of these products, or all of the store's (null). Returns how many changed. */
create function public.taager_bundles_recount(p_market text, p_skus text[] default null, p_batch uuid default null) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer; v_ids text[];
begin
  if not exists (select 1 from public.taager_catalog b where b.market = p_market and b.item_type = 'bundle') then return 0; end if;
  if p_skus is not null then select array_agg(distinct x) into v_ids from (select unnest(p_skus) union all select c.product_id::text from public.taager_catalog c where c.market = p_market and c.sku = any(p_skus)) q(x); end if;
  -- What changes now is news of the sync that brought the piece, not of the bundle's own last reading.
  perform set_config('yawmiyati.stock_batch', coalesce(p_batch::text, ''), true);
  with want as materialized (select b.sku, s.* from public.taager_catalog b cross join lateral public.taager_bundle_stock(b.market, b.sku, b.detail) s
      where b.market = p_market and b.item_type = 'bundle' and (v_ids is null or exists (select 1 from jsonb_array_elements(public.taager_contents(b.detail)) e where e->>'id' = any(v_ids))))
  update public.taager_catalog t set orderable = w.orderable, stock_pieces = w.pieces, pieces_unknown = w.unknown from want w
   where t.market = p_market and t.sku = w.sku and (t.orderable, t.stock_pieces, t.pieces_unknown) is distinct from (w.orderable, w.pieces, w.unknown);
  get diagnostics n = row_count;
  perform set_config('yawmiyati.stock_batch', '', true);
  return n;
end $$;

create function public.taager_catalog_pieces_moved() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  -- A bundle may hold a bundle, so this runs again for what it changed itself; two that hold each other stop at the fifth round.
  if pg_trigger_depth() > 5 then return null; end if;
  if tg_op = 'INSERT' then
    for r in select n.market, array_agg(n.sku) as skus, max(n.batch_id::text) as batch from new_rows n group by 1 loop perform public.taager_bundles_recount(r.market, r.skus, r.batch::uuid); end loop;
  elsif tg_op = 'DELETE' then
    -- Its number is gone with it, so the store's bundles are all looked at.
    for r in select distinct o.market from old_rows o loop perform public.taager_bundles_recount(r.market); end loop;
  else
    for r in select n.market, array_agg(n.sku) as skus, max(n.batch_id::text) as batch from new_rows n join old_rows o using (market, sku)
              where (n.orderable, n.stock_pieces, n.pieces_unknown) is distinct from (o.orderable, o.stock_pieces, o.pieces_unknown) or public.taager_pieces_most(n.listing, n.detail) is distinct from public.taager_pieces_most(o.listing, o.detail) group by 1
    loop perform public.taager_bundles_recount(r.market, r.skus, coalesce(nullif(current_setting('yawmiyati.stock_batch', true), ''), r.batch)::uuid); end loop;
  end if;
  return null;
end $$;

-- What is on file now. The change log still compares with the old rule here, so this correction is not told as "back in stock".
update public.taager_catalog t set stock_pieces = public.taager_pieces(t.listing, t.detail) where t.item_type is distinct from 'bundle';
update public.taager_catalog t set orderable = coalesce(t.orderable, false) where t.orderable is null;
alter table public.taager_catalog alter column orderable set default false, alter column orderable set not null;
do $$ declare m text; begin for m in select distinct market from public.taager_catalog loop for i in 1..3 loop exit when public.taager_bundles_recount(m) = 0; end loop; end loop; end $$;

create trigger taager_catalog_stock before insert or update of listing, detail, item_type on public.taager_catalog for each row execute function public.taager_catalog_stock();
create trigger taager_catalog_pieces_ins after insert on public.taager_catalog referencing new table as new_rows for each statement execute function public.taager_catalog_pieces_moved();
create trigger taager_catalog_pieces_upd after update on public.taager_catalog referencing old table as old_rows new table as new_rows for each statement execute function public.taager_catalog_pieces_moved();
create trigger taager_catalog_pieces_del after delete on public.taager_catalog referencing old table as old_rows for each statement execute function public.taager_catalog_pieces_moved();
-- A full list that no longer holds a piece: its bundles become "pieces unknown".
select pg_temp.swap('public.taager_import_finish(text, uuid)', $o$  delete from public.taager_changes where at < now() - interval '60 days';$o$, $n$  if v_full then perform public.taager_bundles_recount(p_store, null, p_batch); end if;
  delete from public.taager_changes where at < now() - interval '60 days';$n$);

-- ------------------------------------------------------------------ 2. every reader takes the stored answer
drop function public.taager_nearly_out(jsonb, jsonb) cascade;
create function public.taager_nearly_out(t public.taager_catalog) returns boolean language sql immutable set search_path = '' as $$
  select t.orderable and (coalesce(t.detail->'variant'->>'availability', '') = 'available_with_low_qty'
     or coalesce(case when t.item_type = 'bundle' then t.stock_pieces else public.taager_stock_low(t.listing->'stockAvailability'->>'stockBucket') end, 1000) < 20)
$$;
select pg_temp.swap('public.brain_listing_state_base(text)', 'when not public.taager_row_orderable(t.listing, t.detail) then ''out_of_stock''', 'when not t.orderable then case when t.item_type = ''bundle'' and t.detail is null then ''bundle_contents_changed'' else ''out_of_stock'' end');
select pg_temp.swap('public.brain_deal_allowed(text)', 'and not public.taager_nearly_out(t.listing, t.detail)', 'and not public.taager_nearly_out(t) and not t.pieces_unknown');
select pg_temp.swap('public.brain_deal_inputs(text)', $o$'stock_low', public.taager_stock_low(t.listing->'stockAvailability'->>'stockBucket')$o$, $n$'stock_low', case when t.item_type = 'bundle' then t.stock_pieces else public.taager_stock_low(t.listing->'stockAvailability'->>'stockBucket') end$n$);
select pg_temp.swap('public.product_facts(text)', $o$'stock', t.listing->'stockAvailability'->>'stockBucket', 'orderable', case when t.sku is not null then public.taager_row_orderable(t.listing, t.detail) end,$o$,
  $n$'stock', case when t.item_type is distinct from 'bundle' then t.listing->'stockAvailability'->>'stockBucket' end, 'orderable', t.orderable, 'bundle', case when t.item_type = 'bundle' then true end, 'pieces_unknown', nullif(t.pieces_unknown, false),$n$);
select pg_temp.swap('public.product_facts(text)', $o$'stock_low', public.taager_stock_low(t.listing->'stockAvailability'->>'stockBucket'), 'pieces', public.taager_pieces(t.listing, t.detail),$o$,
  $n$'stock_low', case when t.item_type = 'bundle' then t.stock_pieces else public.taager_stock_low(t.listing->'stockAvailability'->>'stockBucket') end, 'pieces', t.stock_pieces,$n$);
select pg_temp.swap('public.product_facts(text)', $o$public.taager_nearly_out(t.listing, t.detail)$o$, $n$public.taager_nearly_out(t)$n$);
select pg_temp.swap('public.ads_stock_watch(timestamptz)', 'public.taager_pieces(t.listing, t.detail) as pieces', 't.stock_pieces as pieces');
select pg_temp.swap('public.ads_blocker(public.ad_campaigns, timestamptz)', $o$and public.taager_nearly_out(t.listing, t.detail)) then return 'nearly_out'; end if;$o$, $n$and public.taager_nearly_out(t)) then return 'nearly_out'; end if;
  if exists (select 1 from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) where b.store_code = c.store_code and b.listing_id = c.listing_id and t.pieces_unknown) then return 'pieces_unknown'; end if;$n$);
-- A free post is an ad too.
select pg_temp.swap('public.social_facts(timestamptz)', 'where not coalesce(b.not_featured, false)', 'where not coalesce(b.not_featured, false) and not exists (select 1 from public.taager_catalog t where (t.market, t.sku) = (s.code, b.sku) and t.pieces_unknown)');
select pg_temp.swap('public.social_facts(timestamptz)', 'from public.store_daily_live(s.code) d where d.quantity = 1)', 'from public.store_daily_live(s.code) d where d.quantity = 1 and not exists (select 1 from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) where (b.store_code, b.listing_id) = (s.code, d.listing_id) and t.pieces_unknown))');
select pg_temp.swap('public.social_fault(public.social_posts, timestamptz)', $o$              when p.price_minor is not null and$o$, $n$              when exists (select 1 from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) where (b.store_code, b.listing_id) = (p.store_code, p.listing_id) and t.pieces_unknown) then 'pieces_unknown'
              when p.price_minor is not null and$n$);

-- What a sync changed: from the stored answers, also when only a piece of the bundle moved.
select pg_temp.swap('public.taager_record_changes()', $o$v_last text;
begin$o$, $n$v_last text;
  v_batch uuid := case when new.batch_id is not distinct from old.batch_id then nullif(current_setting('yawmiyati.stock_batch', true), '')::uuid end;
begin$n$);
select pg_temp.swap('public.taager_record_changes()', $o$  if new.listing is distinct from old.listing or new.detail is distinct from old.detail then
    if public.taager_row_orderable(new.listing, new.detail) <> public.taager_row_orderable(old.listing, old.detail) then
      insert into public.taager_changes(market, sku, batch_id, kind) values (new.market, new.sku, new.batch_id, case when public.taager_row_orderable(new.listing, new.detail) then 'back_in_stock' else 'out_of_stock' end) on conflict do nothing;
    end if;
    if public.taager_nearly_out(new.listing, new.detail) and not public.taager_nearly_out(old.listing, old.detail) then
      insert into public.taager_changes(market, sku, batch_id, kind) values (new.market, new.sku, new.batch_id, 'nearly_out') on conflict do nothing;
    end if;
  end if;$o$, $n$  if new.orderable <> old.orderable then
    insert into public.taager_changes(market, sku, batch_id, kind) values (new.market, new.sku, coalesce(v_batch, new.batch_id), case when new.orderable then 'back_in_stock' else 'out_of_stock' end) on conflict do nothing;
  end if;
  if public.taager_nearly_out(new) and not public.taager_nearly_out(old) then
    insert into public.taager_changes(market, sku, batch_id, kind) values (new.market, new.sku, coalesce(v_batch, new.batch_id), 'nearly_out') on conflict do nothing;
  end if;$n$);
-- A bundle's own band is no stock reading.
select pg_temp.swap('public.taager_record_stock()', $o$  if v_low is null then return new; end if;$o$, $n$  if v_low is null or new.item_type = 'bundle' then return new; end if;$n$);
delete from public.taager_stock_history h using public.taager_catalog t where (t.market, t.sku) = (h.market, h.sku) and t.item_type = 'bundle' and h.stock_bucket = 'not_available';

-- ------------------------------------------------------------------ 3. an empty list is not news
-- One product or twenty: a list that held something in the last 7 days and now comes back empty is "not sure", and the old one stays.
select pg_temp.swap('public.taager_sections_import(text, jsonb)', $o$count(*) >= 4 and count(*) > 2 * jsonb_array_length(v->'skus')$o$, $n$(count(*) >= 4 or (count(*) > 0 and jsonb_array_length(v->'skus') = 0)) and count(*) > 2 * jsonb_array_length(v->'skus')$n$);

revoke all on function public.taager_pieces_most(jsonb, jsonb), public.taager_bundle_stock(text, text, jsonb), public.taager_catalog_stock(), public.taager_bundles_recount(text, text[], uuid), public.taager_catalog_pieces_moved(), public.taager_nearly_out(public.taager_catalog) from public, anon, authenticated, service_role;
grant execute on function public.taager_nearly_out(public.taager_catalog) to service_role;
