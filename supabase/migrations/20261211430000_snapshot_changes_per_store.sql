-- Session 9 (7 Dec 2026): a change rebuilds only its own store's snapshot.
-- Until now public_snapshot_changes had no store: any change in any store made all five snapshots stand aside and all
-- five rebuild (6 Dec: parallel work on four stores pushed Saudi's rebuild from 3.5 s to 12 s). Each change now carries
-- the store it happened in (null = every store, kept for anything recorded without one).
alter table public.public_snapshot_changes add column if not exists store_code text;
create index if not exists public_snapshot_changes_store on public.public_snapshot_changes (store_code);

-- 1. Recording: one row per store touched by the statement (read from the statement's own rows), none for a
--    statement that touched no row. The store column is `store_code`, except stores.code and taager_catalog.market.
create or replace function public.public_snapshot_mark() returns trigger
language plpgsql security definer set search_path = '' as $$
declare col text := coalesce(tg_argv[0], 'store_code'); src text;
begin
  src := case tg_op
           when 'INSERT' then format('select %I::text as s from new_rows', col)
           when 'DELETE' then format('select %I::text as s from old_rows', col)
           else format('select %I::text as s from new_rows union select %I::text from old_rows', col, col) end;
  execute 'insert into public.public_snapshot_changes(soft, store_code) select $1, q.s from (' || src || ') q where q.s is not null group by q.s'
    using (tg_table_name = 'taager_catalog');
  return null;
end $$;

do $$
declare t record;
begin
  for t in select * from (values ('stores', 'code'), ('country_listings', 'store_code'), ('listing_variants', 'store_code'), ('store_offers', 'store_code'),
                                 ('store_daily_offers', 'store_code'), ('store_commerce_facts', 'store_code'), ('brain_settings', 'store_code'),
                                 ('taager_catalog', 'market'), ('catalog_release_log', 'store_code')) as v(tbl, col) loop
    execute format('drop trigger if exists public_snapshot_mark on public.%I', t.tbl);
    execute format('drop trigger if exists public_snapshot_mark_ins on public.%I', t.tbl);
    execute format('drop trigger if exists public_snapshot_mark_upd on public.%I', t.tbl);
    execute format('drop trigger if exists public_snapshot_mark_del on public.%I', t.tbl);
    execute format('create trigger public_snapshot_mark_ins after insert on public.%I referencing new table as new_rows for each statement execute function public.public_snapshot_mark(%L)', t.tbl, t.col);
    execute format('create trigger public_snapshot_mark_upd after update on public.%I referencing old table as old_rows new table as new_rows for each statement execute function public.public_snapshot_mark(%L)', t.tbl, t.col);
    execute format('create trigger public_snapshot_mark_del after delete on public.%I referencing old table as old_rows for each statement execute function public.public_snapshot_mark(%L)', t.tbl, t.col);
  end loop;
  -- brain_listings: inserts and deletes as above; updates keep their own function (page text alone is a soft change).
  drop trigger if exists public_snapshot_mark on public.brain_listings;
  drop trigger if exists public_snapshot_mark_ins on public.brain_listings;
  drop trigger if exists public_snapshot_mark_del on public.brain_listings;
  create trigger public_snapshot_mark_ins after insert on public.brain_listings referencing new table as new_rows for each statement execute function public.public_snapshot_mark('store_code');
  create trigger public_snapshot_mark_del after delete on public.brain_listings referencing old table as old_rows for each statement execute function public.public_snapshot_mark('store_code');
end $$;

create or replace function public.public_snapshot_mark_brain_listings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Per store: soft when every changed row of that store changed only its page text or notes.
  insert into public.public_snapshot_changes(soft, store_code)
  select not bool_or(o.listing_id is null
           or (o.price_minor, o.pricing, o.price_since, o.paused, o.published_at, o.published_by, o.sku, o.variant_id,
               o.taager_product_id, o.taager_variant_id, o.category)
              is distinct from
              (n.price_minor, n.pricing, n.price_since, n.paused, n.published_at, n.published_by, n.sku, n.variant_id,
               n.taager_product_id, n.taager_variant_id, n.category)), n.store_code
    from new_rows n left join old_rows o on (o.store_code, o.listing_id) = (n.store_code, n.listing_id)
   group by n.store_code;
  return null;
end $$;

-- 2. Reading: a store's snapshot stands aside (or is held) only for a change of its own, or one recorded for all.
create or replace function public.public_snapshot_ok(p_store text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.public_snapshot s join public.stores st on st.code = s.store_code
                  where s.store_code = p_store and st.catalog_release_enabled and s.built_at > now() - interval '15 minutes' and now() < s.valid_until)
     and not exists (select 1 from public.public_snapshot_changes c where not c.soft and (c.store_code is null or c.store_code = p_store))
$$;

create or replace function public.public_snapshot_held(p_store text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.public_snapshot_fresh(p_store)
     and exists (select 1 from public.public_snapshot s where s.store_code = p_store and s.products > 0)
     and exists (select 1 from public.public_snapshot_changes c where not c.soft and (c.store_code is null or c.store_code = p_store))
     and not exists (select 1 from public.public_snapshot_changes c where not c.soft and (c.store_code is null or c.store_code = p_store) and c.at < now() - interval '5 minutes')
$$;

-- 3. Rebuilding: a store is rebuilt for its own changes (or one recorded for all), or when its snapshot is old, as before.
--    A change is cleared once every store it concerns was rebuilt without error.
create or replace function public.public_snapshot_refresh_due() returns jsonb
language plpgsql security definer set search_path = '' set statement_timeout to '50s' as $$
declare r record; v_out jsonb := '[]'::jsonb; v_ids bigint[]; v_err text; v_failed text[] := '{}';
begin
  -- Only changes already committed now are counted as handled by this run; one committed while it works waits for the next.
  select array_agg(id) into v_ids from public.public_snapshot_changes;
  for r in select st.code, st.catalog_release_enabled as released, s.built_at, s.valid_until, s.products
             from public.stores st left join public.public_snapshot s on s.store_code = st.code order by st.code loop
    -- A store that is not visible keeps an empty snapshot; nothing to rebuild until it is switched on.
    continue when not r.released and r.products = 0 and r.built_at > '-infinity';
    if r.built_at is null or r.built_at = '-infinity' or now() >= r.valid_until - interval '90 seconds' or r.built_at < now() - interval '10 minutes'
       or exists (select 1 from public.public_snapshot_changes c where c.id = any(v_ids) and (c.store_code is null or c.store_code = r.code))
       or not r.released then
      begin
        v_out := v_out || public.public_snapshot_refresh(r.code);
      exception when others then
        get stacked diagnostics v_err = message_text;
        update public.public_snapshot set last_error = left(v_err, 300), last_error_at = now() where store_code = r.code;
        v_out := v_out || jsonb_build_object('store', r.code, 'error', left(v_err, 300));
        v_failed := v_failed || r.code;
      end;
    end if;
  end loop;
  if v_ids is not null then
    delete from public.public_snapshot_changes c
     where c.id = any(v_ids)
       and case when c.store_code is null then cardinality(v_failed) = 0 else not (c.store_code = any(v_failed)) end;
  end if;
  return v_out;
end $$;
