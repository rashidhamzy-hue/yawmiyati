-- Taager deals, part 1 (owner, 27 Dec 2026; docs/handoff/TAAGER-DEALS-2026-12-27.md): every change Taager makes is noticed at the
-- next sync, and a product whose figures moved against us is not shown at its old price while it waits for a new one.
--   1. taager_changes: one private row per change, written by the import itself. The same file twice writes nothing.
--   2. The import counts products once, refuses a file already imported or older than the last sync, and never makes old figures look new.
--   3. brain_listing_state_base hides at once a price under Taager's minimum, over its maximum or keeping less than 12.5%, and a set
--      whose contents changed until its page is confirmed.
-- Private: these tables hold supplier figures. No visitor or signed-in role can read them.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

-- ------------------------------------------------------------------ 1. what changed
create table public.taager_changes (
  id bigint generated always as identity primary key,
  market text not null references public.stores(code), sku text not null check (sku ~ '^[A-Za-z0-9_-]{1,80}$'),
  batch_id uuid references public.taager_sync_batches(id) on delete set null, at timestamptz not null default now(),
  kind text not null check (kind in ('cost_up', 'cost_down', 'minimum_up', 'minimum_down', 'maximum_up', 'maximum_down', 'sale_started', 'sale_changed', 'sale_ended',
    'tiers_changed', 'addon_changed', 'contents_changed', 'new_product', 'back_in_stock', 'nearly_out', 'out_of_stock', 'gone', 'returned', 'new_best_seller', 'new_featured', 'new_in_list')),
  -- True when the change makes the product cheaper for us, false when dearer; null when it is neither.
  better boolean, was jsonb, now jsonb);
create unique index taager_changes_once on public.taager_changes(market, batch_id, sku, kind);
create index taager_changes_sku on public.taager_changes(market, sku, id);
create index taager_changes_at on public.taager_changes(at);
alter table public.taager_changes enable row level security;
revoke all on public.taager_changes from public, anon, authenticated;
grant select on public.taager_changes to service_role;
comment on table public.taager_changes is 'Private. What each Taager sync changed (supplier figures inside). Kept 60 days.';

create function public.taager_max(p_financials jsonb, p_digits smallint) returns bigint language sql immutable set search_path = '' as $$
  select coalesce(public.taager_minor(p_financials->'pricingRange'->'max', p_digits), public.taager_minor(p_financials->'maxPrice', p_digits))
$$;
-- What a set holds, in one fixed order: [{"id": "...", "n": 2}]. [] for a single product.
create function public.taager_contents(p_detail jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'n', x.n) order by x.id, x.n), '[]'::jsonb)
    from (select coalesce(nullif(e->>'sku', ''), e->>'productId', '?') as id, sum(case when jsonb_typeof(e->'quantity') = 'number' then (e->>'quantity')::numeric else 1 end) as n
            from jsonb_array_elements(case when jsonb_typeof(p_detail->'variant'->'bundleItems') = 'array' then p_detail->'variant'->'bundleItems' else '[]'::jsonb end) e
           where jsonb_typeof(e) = 'object' group by 1) x
$$;
-- Nearly out: Taager says so, or its stock band starts under 20 pieces. Only for a product that can still be ordered.
create function public.taager_nearly_out(p_listing jsonb, p_detail jsonb) returns boolean language sql immutable set search_path = '' as $$
  select public.taager_row_orderable(p_listing, p_detail)
     and (coalesce(p_detail->'variant'->>'availability', '') = 'available_with_low_qty' or coalesce(public.taager_stock_low(p_listing->'stockAvailability'->>'stockBucket'), 1000) < 20)
$$;
revoke all on function public.taager_max(jsonb, smallint), public.taager_contents(jsonb), public.taager_nearly_out(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.taager_max(jsonb, smallint), public.taager_contents(jsonb), public.taager_nearly_out(jsonb, jsonb) to service_role;

-- Taager's sale on a product, beside the row, so that "on sale at Taager" can be asked of the whole catalogue without opening every detail.
alter table public.taager_catalog add column sale jsonb;
comment on column public.taager_catalog.sale is 'Taager''s own sale on this product (price, cost, start, end), kept by a trigger from detail.';
create function public.taager_catalog_sale() returns trigger language plpgsql set search_path = '' as $$
begin
  new.sale := case when new.detail is null then null else public.taager_discount(new.detail, 'sale', (case when new.market in ('om', 'iq') then 3 else 2 end)::smallint) end;
  return new;
end $$;
create trigger taager_catalog_sale before insert or update of detail, sale on public.taager_catalog for each row execute function public.taager_catalog_sale();
update public.taager_catalog set sale = null where jsonb_typeof(detail->'variant'->'financials'->'discounts') = 'array' and jsonb_array_length(detail->'variant'->'financials'->'discounts') > 0;
-- Is that sale on now, and does it last until p_until?
create function public.taager_sale_on(p_sale jsonb, p_now timestamptz, p_until timestamptz default null) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_sale is not null and p_sale <> 'null'::jsonb
     and (p_sale->>'starts_at' is null or public.taager_utc(p_sale->>'starts_at') <= p_now)
     and (p_sale->>'expires_at' is null or public.taager_utc(p_sale->>'expires_at') > p_now and public.taager_utc(p_sale->>'expires_at') >= coalesce(p_until, p_now)), false)
$$;
revoke all on function public.taager_sale_on(jsonb, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.taager_sale_on(jsonb, timestamptz, timestamptz) to service_role;

create function public.taager_record_changes() returns trigger language plpgsql security definer set search_path = '' as $$
declare d smallint := case when new.market in ('om', 'iq') then 3 else 2 end; a bigint; b bigint; x jsonb; y jsonb; v_end timestamptz; v_was timestamptz; v_last text;
begin
  if tg_op = 'INSERT' then
    -- The first import of a country is not a thousand new products.
    if exists (select 1 from public.taager_sync_batches s where s.market = new.market and s.completed_at is not null and s.id is distinct from new.batch_id) then
      insert into public.taager_changes(market, sku, batch_id, kind) values (new.market, new.sku, new.batch_id, 'new_product') on conflict do nothing;
    end if;
    return null;
  end if;
  if old.financials is not null and new.financials is distinct from old.financials then
    a := public.taager_minor(old.financials->'originalPrice', d); b := public.taager_minor(new.financials->'originalPrice', d);
    if a <> b then insert into public.taager_changes(market, sku, batch_id, kind, better, was, now) values (new.market, new.sku, new.batch_id, case when b > a then 'cost_up' else 'cost_down' end, b < a, to_jsonb(a), to_jsonb(b)) on conflict do nothing; end if;
    a := public.taager_minor(old.financials->'price', d); b := public.taager_minor(new.financials->'price', d);
    if a <> b then insert into public.taager_changes(market, sku, batch_id, kind, was, now) values (new.market, new.sku, new.batch_id, case when b > a then 'minimum_up' else 'minimum_down' end, to_jsonb(a), to_jsonb(b)) on conflict do nothing; end if;
    a := public.taager_max(old.financials, d); b := public.taager_max(new.financials, d);
    if a is distinct from b then insert into public.taager_changes(market, sku, batch_id, kind, was, now) values (new.market, new.sku, new.batch_id, case when b is null or b > a then 'maximum_up' else 'maximum_down' end, to_jsonb(a), to_jsonb(b)) on conflict do nothing; end if;
    x := public.taager_tiers(old.financials, d); y := public.taager_tiers(new.financials, d);
    if x <> y then
      insert into public.taager_changes(market, sku, batch_id, kind, better, was, now) values (new.market, new.sku, new.batch_id, 'tiers_changed',
        (select case when bool_or(coalesce(n.c, 9e15) > coalesce(o.c, 9e15)) then false when bool_or(coalesce(n.c, 9e15) < coalesce(o.c, 9e15)) then true end
           from (select (e->>'quantity')::integer as q, (e->>'cost_minor')::numeric as c from jsonb_array_elements(x) e) o
           full join (select (e->>'quantity')::integer as q, (e->>'cost_minor')::numeric as c from jsonb_array_elements(y) e) n on n.q = o.q), x, y) on conflict do nothing;
    end if;
  end if;
  if old.detail is not null and new.detail is distinct from old.detail then
    x := public.taager_discount(old.detail, 'second_placement', d); y := public.taager_discount(new.detail, 'second_placement', d);
    if (x->'price_minor', x->'cost_minor') is distinct from (y->'price_minor', y->'cost_minor') then
      insert into public.taager_changes(market, sku, batch_id, kind, better, was, now) values (new.market, new.sku, new.batch_id, 'addon_changed',
        case when y is null then false when x is null then true when (y->>'cost_minor')::bigint <> (x->>'cost_minor')::bigint then (y->>'cost_minor')::bigint < (x->>'cost_minor')::bigint end, x, y) on conflict do nothing;
    end if;
    x := public.taager_contents(old.detail); y := public.taager_contents(new.detail);
    if x <> y then insert into public.taager_changes(market, sku, batch_id, kind, was, now) values (new.market, new.sku, new.batch_id, 'contents_changed', x, y) on conflict do nothing; end if;
  end if;
  if new.sale is distinct from old.sale then
    v_end := public.taager_utc(new.sale->>'expires_at'); v_was := public.taager_utc(old.sale->>'expires_at');
    -- A sale that had already ended by the last sync was reported then.
    if new.sale is null or v_end <= now() then
      if old.sale is not null and (v_was is null or v_was > old.synced_at) then
        insert into public.taager_changes(market, sku, batch_id, kind, better, was, now) values (new.market, new.sku, new.batch_id, 'sale_ended', false, old.sale, jsonb_build_object('early', v_was is null or v_was > now())) on conflict do nothing;
      end if;
    elsif old.sale is null or v_was <= now() then
      insert into public.taager_changes(market, sku, batch_id, kind, better, was, now) values (new.market, new.sku, new.batch_id, 'sale_started', true, null, new.sale) on conflict do nothing;
    else
      insert into public.taager_changes(market, sku, batch_id, kind, better, was, now) values (new.market, new.sku, new.batch_id, 'sale_changed',
        case when coalesce(v_end, 'infinity') < coalesce(v_was, 'infinity') or (new.sale->>'cost_minor')::bigint > (old.sale->>'cost_minor')::bigint then false
             when coalesce(v_end, 'infinity') > coalesce(v_was, 'infinity') or (new.sale->>'cost_minor')::bigint < (old.sale->>'cost_minor')::bigint then true end,
        old.sale, new.sale || jsonb_build_object('shorter', coalesce(v_end, 'infinity') < coalesce(v_was, 'infinity'))) on conflict do nothing;
    end if;
  end if;
  if new.listing is distinct from old.listing or new.detail is distinct from old.detail then
    if public.taager_row_orderable(new.listing, new.detail) <> public.taager_row_orderable(old.listing, old.detail) then
      insert into public.taager_changes(market, sku, batch_id, kind) values (new.market, new.sku, new.batch_id, case when public.taager_row_orderable(new.listing, new.detail) then 'back_in_stock' else 'out_of_stock' end) on conflict do nothing;
    end if;
    if public.taager_nearly_out(new.listing, new.detail) and not public.taager_nearly_out(old.listing, old.detail) then
      insert into public.taager_changes(market, sku, batch_id, kind) values (new.market, new.sku, new.batch_id, 'nearly_out') on conflict do nothing;
    end if;
  end if;
  select c.kind into v_last from public.taager_changes c where c.market = new.market and c.sku = new.sku and c.kind in ('gone', 'returned') order by c.id desc limit 1;
  if v_last = 'gone' and new.batch_id is distinct from old.batch_id then
    insert into public.taager_changes(market, sku, batch_id, kind) values (new.market, new.sku, new.batch_id, 'returned') on conflict do nothing;
  end if;
  return null;
end $$;
revoke all on function public.taager_record_changes(), public.taager_catalog_sale() from public, anon, authenticated;
create trigger taager_catalog_changes after insert or update on public.taager_catalog for each row execute function public.taager_record_changes();

-- ------------------------------------------------------------------ 2. the import
alter table public.taager_sync_batches
  add column handled_at timestamptz, add column after jsonb not null default '{}'::jsonb, add column tries integer not null default 0,
  add column lease_until timestamptz, add column reported_at timestamptz;
-- What was imported before today was handled by the nightly runs.
update public.taager_sync_batches set handled_at = now(), reported_at = now();
create index taager_sync_batches_open on public.taager_sync_batches(imported_at) where handled_at is null or reported_at is null;

-- Only a missing page of the LIST makes a read partial. A single product whose own page did not answer says nothing about the others.
select pg_temp.swap('public.taager_import_begin(text, jsonb)', $o$jsonb_typeof(v_errors) = 'array' and jsonb_array_length(v_errors) > 0 then$o$, $n$jsonb_typeof(v_errors) = 'array' and exists (select 1 from jsonb_array_elements(v_errors) e where jsonb_typeof(e.value) <> 'object' or not e.value ? 'productId') then$n$);
select pg_temp.swap('public.taager_import_begin(text, jsonb)', $o$  insert into public.taager_sync_batches ($o$, $n$  -- The same file again would show old figures as new; an older one would put them back. A clock set in the future is not trusted.
  if exists (select 1 from public.taager_sync_batches s where s.market = p_store and s.completed_at is not null
              and s.started_at = nullif(p_meta->>'started_at', '')::timestamptz and s.finished_at = nullif(p_meta->>'finished_at', '')::timestamptz) then
    raise exception 'already_imported' using errcode = '22023';
  end if;
  if nullif(p_meta->>'finished_at', '')::timestamptz < (select max(s.finished_at) from public.taager_sync_batches s where s.market = p_store and s.completed_at is not null and s.finished_at <= now() + interval '10 minutes') then
    raise exception 'older_than_last_sync' using errcode = '22023';
  end if;
  insert into public.taager_sync_batches ($n$);

select pg_temp.swap('public.taager_import_rows(text, uuid, jsonb)', $o$  v_n integer;
begin$o$, $n$  v_n integer;
  -- When the figures were read, not when the file was opened: a file kept for a day is a day old.
  v_read timestamptz;
begin$n$);
select pg_temp.swap('public.taager_import_rows(text, uuid, jsonb)', $o$  select country, is_full into v_country, v_full from$o$, $n$  select country, is_full, case when finished_at < now() - interval '1 hour' then finished_at else now() end into v_country, v_full, v_read from$n$);
select pg_temp.swap('public.taager_import_rows(text, uuid, jsonb)', $o$    p_batch, now(), case when jsonb_typeof(r->'detail') = 'object' then now() end,$o$, $n$    p_batch, v_read, case when jsonb_typeof(r->'detail') = 'object' then v_read end,$n$);
select pg_temp.swap('public.taager_import_rows(text, uuid, jsonb)', $o$    synced_at = now(),$o$, $n$    synced_at = excluded.synced_at,$n$);
select pg_temp.swap('public.taager_import_rows(text, uuid, jsonb)', $o$  update public.taager_sync_batches set rows_received = rows_received + v_n where id = p_batch;$o$, $n$  -- Products, not messages: a part sent twice after a broken connection counts once.
  update public.taager_sync_batches set rows_received = (select count(*) from public.taager_catalog c where c.market = p_store and c.batch_id = p_batch) where id = p_batch;$n$);

create or replace function public.taager_import_finish(p_store text, p_batch uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_rows integer; v_last record; v_full boolean; v_prev timestamptz;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  select id, rows_received, completed_at into v_last from public.taager_sync_batches
   where market = p_store and is_full and completed_at is not null and id <> p_batch order by completed_at desc limit 1;
  select max(completed_at) into v_prev from public.taager_sync_batches where market = p_store and completed_at is not null and id <> p_batch;
  update public.taager_sync_batches set completed_at = clock_timestamp(), imported_at = clock_timestamp(),
    -- A "full" read far smaller than the last full one is a partial read.
    is_full = is_full and (v_last.id is null or rows_received >= v_last.rows_received * 0.9)
   where id = p_batch and market = p_store and completed_at is null returning rows_received, is_full into v_rows, v_full;
  if v_rows is null then raise exception 'unknown_or_closed_batch' using errcode = '22023'; end if;
  -- Gone: Taager listed it at the last full read (or since) and a new full read does not hold it. Half a file never says so.
  if v_full and v_last.id is not null then
    insert into public.taager_changes(market, sku, batch_id, kind)
    select p_store, t.sku, p_batch, 'gone' from public.taager_catalog t
     where t.market = p_store and t.batch_id is distinct from p_batch and (t.seen_in_full_batch = v_last.id or t.synced_at >= v_last.completed_at)
       and coalesce((select c.kind from public.taager_changes c where c.market = p_store and c.sku = t.sku and c.kind in ('gone', 'returned') order by c.id desc limit 1), 'returned') = 'returned'
    on conflict do nothing;
  end if;
  -- A sale that ran out by its own date since the last sync.
  if v_prev is not null then
    insert into public.taager_changes(market, sku, batch_id, kind, better, was, now)
    select p_store, t.sku, p_batch, 'sale_ended', false, t.sale, '{"early": false}'::jsonb from public.taager_catalog t
     where t.market = p_store and t.batch_id = p_batch and t.sale is not null and public.taager_utc(t.sale->>'expires_at') > v_prev and public.taager_utc(t.sale->>'expires_at') <= now()
    on conflict do nothing;
  end if;
  delete from public.taager_changes where at < now() - interval '60 days';
  return public.taager_catalog_summary(p_store);
end $$;

-- Taager's lists: the two known ones, and any other product list the sync button meets (key "list:<name>").
alter table public.taager_sections drop constraint taager_sections_section_check;
alter table public.taager_sections add constraint taager_sections_section_check check (section in ('best_seller', 'featured') or section ~ '^list:[a-z0-9_-]{1,60}$');
select pg_temp.swap('public.taager_sections_import(text, jsonb)', $o$declare s text; v jsonb; n integer; v_out jsonb := '{}'::jsonb;$o$, $n$declare s text; v jsonb; n integer; v_out jsonb := '{}'::jsonb; v_batch uuid; v_lists integer := 0;$n$);
select pg_temp.swap('public.taager_sections_import(text, jsonb)', $o$    if s not in ('best_seller', 'featured') then continue; end if;$o$, $n$    if s not in ('best_seller', 'featured') then
      if s !~ '^list:[a-z0-9_-]{1,60}$' or v_lists >= 20 then continue; end if;
      v_lists := v_lists + 1;
    end if;$n$);
select pg_temp.swap('public.taager_sections_import(text, jsonb)', $o$    delete from public.taager_sections where market = p_store and section = s;$o$, $n$    -- An older file never replaces a newer list.
    if nullif(v->>'read_at', '')::timestamptz < (select max(t.read_at) from public.taager_sections t where t.market = p_store and t.section = s) then v_out := v_out || jsonb_build_object(s, 'kept'); continue; end if;
    -- New in a list we already knew: the first reading of a list is not news.
    if exists (select 1 from public.taager_sections t where t.market = p_store and t.section = s) then
      select b.id into v_batch from public.taager_sync_batches b where b.market = p_store and b.completed_at is not null order by b.completed_at desc limit 1;
      insert into public.taager_changes(market, sku, batch_id, kind, now)
      select p_store, x.sku, v_batch, case s when 'best_seller' then 'new_best_seller' when 'featured' then 'new_featured' else 'new_in_list' end, jsonb_build_object('list', s, 'rank', min(x.n))
        from jsonb_array_elements_text(v->'skus') with ordinality as x(sku, n)
       where x.sku ~ '^[A-Za-z0-9_-]{1,80}$' and not exists (select 1 from public.taager_sections t where t.market = p_store and t.section = s and t.sku = x.sku)
       group by x.sku on conflict do nothing;
    end if;
    delete from public.taager_sections where market = p_store and section = s;$n$);

-- Every other list, banner, offers or campaign page the sync button meets: its name and address, nothing of its content.
create table public.taager_places (
  market text not null references public.stores(code), path text not null check (path ~ '^/[A-Za-z0-9\u0600-\u06FF/_.~-]{1,200}$'),
  kind text not null check (kind in ('list', 'banner', 'offers', 'page')), name text check (length(name) <= 160),
  products integer not null default 0, first_seen_at timestamptz not null default now(), last_seen_at timestamptz not null default now(), primary key (market, path));
alter table public.taager_places enable row level security;
revoke all on public.taager_places from public, anon, authenticated;
grant select on public.taager_places to service_role;
create function public.taager_places_import(p_store text, p_places jsonb) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_places) is distinct from 'array' or jsonb_array_length(p_places) > 200 then raise exception 'invalid_payload' using errcode = '22023'; end if;
  insert into public.taager_places as t (market, path, kind, name, products)
  select distinct on (x->>'path') p_store, x->>'path', x->>'kind', nullif(left(regexp_replace(coalesce(x->>'name', ''), '\s+', ' ', 'g'), 160), ''),
         case when jsonb_typeof(x->'products') = 'number' then least(greatest((x->>'products')::numeric, 0), 10000)::integer else 0 end
    from jsonb_array_elements(p_places) x
   where x->>'path' ~ '^/[A-Za-z0-9\u0600-\u06FF/_.~-]{1,200}$' and x->>'kind' in ('list', 'banner', 'offers', 'page')
     -- The same words the button itself never touches: nothing about the account, the money or the login.
     and x->>'path' !~* '(auth|token|login|logout|otp|password|wallet|payout|withdraw|payment|bank|transaction|kyc|profile|account|user|phone|email|notification|order)'
   order by x->>'path', length(coalesce(x->>'name', '')) desc
  on conflict (market, path) do update set last_seen_at = now(), kind = excluded.kind, name = coalesce(excluded.name, t.name), products = greatest(excluded.products, 0);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.taager_places_import(text, jsonb) from public, anon;
grant execute on function public.taager_places_import(text, jsonb) to authenticated;

-- ------------------------------------------------------------------ 3. safety: what is shown
-- What a set held when its page was written. A set whose contents moved is hidden until its page is confirmed, or Taager puts them back.
create table public.brain_bundle_pages (
  store_code text not null, listing_id uuid not null, contents jsonb not null, confirmed_at timestamptz not null default now(),
  primary key (store_code, listing_id), foreign key (store_code, listing_id) references public.brain_listings(store_code, listing_id) on delete cascade);
alter table public.brain_bundle_pages enable row level security;
revoke all on public.brain_bundle_pages from public, anon, authenticated;
grant select on public.brain_bundle_pages to service_role;
insert into public.brain_bundle_pages(store_code, listing_id, contents)
select b.store_code, b.listing_id, public.taager_contents(t.detail) from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
 where t.item_type = 'bundle' or public.taager_contents(t.detail) <> '[]'::jsonb;
create function public.brain_bundle_page_first() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.brain_bundle_pages(store_code, listing_id, contents)
  select new.store_code, new.listing_id, public.taager_contents(t.detail) from public.taager_catalog t
   where t.market = new.store_code and t.sku = new.sku and (t.item_type = 'bundle' or public.taager_contents(t.detail) <> '[]'::jsonb) on conflict do nothing;
  return null;
end $$;
revoke all on function public.brain_bundle_page_first() from public, anon, authenticated;
create trigger brain_listings_bundle_page after insert on public.brain_listings for each row execute function public.brain_bundle_page_first();
-- After a session corrected the page: it must have been changed since the contents did. Service role only.
create function public.brain_bundle_page_confirm(p_store text, p_listing uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare b record; v_at timestamptz;
begin
  select l.sku, l.page_changed_at, public.taager_contents(t.detail) as contents, p.contents as was into b
    from public.brain_listings l join public.taager_catalog t on (t.market, t.sku) = (l.store_code, l.sku) left join public.brain_bundle_pages p on (p.store_code, p.listing_id) = (l.store_code, l.listing_id)
   where l.store_code = p_store and l.listing_id = p_listing;
  if not found then raise exception 'unknown_listing' using errcode = '22023'; end if;
  if b.contents = coalesce(b.was, '[]'::jsonb) then return false; end if;
  select max(c.at) into v_at from public.taager_changes c where c.market = p_store and c.sku = b.sku and c.kind = 'contents_changed';
  if v_at is not null and b.page_changed_at <= v_at then raise exception 'page_not_changed_since' using errcode = '22023'; end if;
  insert into public.brain_bundle_pages(store_code, listing_id, contents) values (p_store, p_listing, b.contents) on conflict (store_code, listing_id) do update set contents = excluded.contents, confirmed_at = now();
  return true;
end $$;
revoke all on function public.brain_bundle_page_confirm(text, uuid) from public, anon, authenticated;
grant execute on function public.brain_bundle_page_confirm(text, uuid) to service_role;

select pg_temp.swap('public.brain_listing_state_base(text)', $o$else f.margin_floor_minor end
        then 'margin_below_floor'
    end$o$, $n$else f.margin_floor_minor end
        then 'margin_below_floor'
      -- The old price is never shown while it waits for the new one: under what Taager allows, over it (a maximum under the minimum
      -- is supplier noise), or keeping less than every order needs (offer-rules.ts ORDER_MIN_MARGIN_BPS).
      when b.price_minor < public.taager_minor(t.financials->'price', s.minor_digits) then 'under_supplier_minimum'
      when b.price_minor > public.taager_max(t.financials, s.minor_digits)
       and public.taager_max(t.financials, s.minor_digits) >= coalesce(public.taager_minor(t.financials->'price', s.minor_digits), 0) then 'over_supplier_maximum'
      when f.store_code is not null
       and public.store_profit(b.price_minor, public.taager_minor(t.financials->'originalPrice', s.minor_digits),
             public.taager_minor(t.financials->'price', s.minor_digits), f.vat_added_profit_bps)::numeric * 10000 < public.store_offer_share_bps(p_store)::numeric * b.price_minor then 'margin_below_share'
      when (t.item_type = 'bundle' or bp.listing_id is not null) and public.taager_contents(t.detail) <> coalesce(bp.contents, '[]'::jsonb) then 'bundle_contents_changed'
    end$n$);
select pg_temp.swap('public.brain_listing_state_base(text)', $o$  left join full_sync fs on true$o$, $n$  left join full_sync fs on true
  left join public.brain_bundle_pages bp on (bp.store_code, bp.listing_id) = (b.store_code, b.listing_id)$n$);
-- Hidden by its price or its contents is still one of our products: the order site must keep it.
select pg_temp.swap('public.woo_site_apply(text, text[], jsonb)', $o$'margin_below_floor', 'below_supplier_cost', 'stale_sync'))$o$, $n$'margin_below_floor', 'below_supplier_cost', 'stale_sync', 'under_supplier_minimum', 'over_supplier_maximum', 'margin_below_share', 'bundle_contents_changed'))$n$);
