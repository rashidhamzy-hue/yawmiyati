-- What happens to a product that runs out or disappears, and how many people arrive (session M3, 1 Jan 2027; docs/handoff/SYNC-RHYTHM.md, part 7).
-- 1. Visits: the storefront tells how many people arrived at a store (a number, nothing of the person), for the rhythm "Automatic"; and that a product's page was once
--    opened from a search engine or another site. Such a page waits 90 counted days instead of 60 before it moves or ends.
-- 2. A product Taager removed does not wait at all: its page moves to a very close product or ends. It is written down at the first rebuild after the reading, only while the
--    store's sync is fresh, and taken back when Taager has it again. Many at once is a wrong reading: then nothing is written down.
-- 3. A page that ended says its section (and, where its own words were not the problem, its name), so that products in its place can be shown.
-- 4. Product feeds: a product that ran out stays in them for 7 counted days as "out of stock".
-- 5. The work after a sync begins 20 seconds after the reading instead of 2 minutes, so that a changed price shows sooner. A store that is still being read waits, as before.
-- Undo: docs/handoff/undo/gone-and-visits-undo.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

-- ---- 1. visits
create table public.listing_outside (store_code text not null, listing_id uuid not null, first_at timestamptz not null default now(), primary key (store_code, listing_id),
  foreign key (store_code, listing_id) references public.country_listings(store_code, id) on delete cascade);
alter table public.listing_outside enable row level security;
revoke all on public.listing_outside from public, anon, authenticated;
comment on table public.listing_outside is 'Product pages that were opened at least once from a search engine or another site. Nothing about who opened them.';

-- Anyone may call it, so it can only count up, in small steps and to a fair ceiling, and only for what exists.
create function public.public_visit_note(p_store text, p_visits integer, p_slug text default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.stores s where s.code = p_store and s.catalog_release_enabled) then return; end if;
  if coalesce(p_visits, 0) between 1 and 50 then
    insert into public.store_visits as v (store_code, day, visits) values (p_store, (now() at time zone 'UTC')::date, p_visits)
      on conflict (store_code, day) do update set visits = least(v.visits + excluded.visits, 1000000);
  end if;
  if p_slug is not null and length(p_slug) <= 200 then
    insert into public.listing_outside(store_code, listing_id)
      select l.store_code, l.id from public.country_listings l where l.store_code = p_store and l.slug = p_slug and l.status = 'published' on conflict do nothing;
  end if;
end $$;
revoke all on function public.public_visit_note(text, integer, text) from public;
grant execute on function public.public_visit_note(text, integer, text) to anon, authenticated;

-- ---- 2. removed by Taager
alter table public.listing_absence add column removed_at timestamptz;
comment on column public.listing_absence.removed_at is 'Since when Taager no longer has the product. Empty: it is only out of stock.';
select pg_temp.swap('public.listing_absence_count(text)', $o$  get diagnostics n = row_count;
$o$, $n$  get diagnostics n = row_count;
  with g as materialized (
    select a.listing_id, b.sku is not null and public.taager_gone(p_store, b.sku) as gone, a.removed_at is not null as known
      from public.listing_absence a join public.brain_listings b on (b.store_code, b.listing_id) = (a.store_code, a.listing_id) where a.store_code = p_store),
  -- A reading that loses more than a tenth of the store at once (and more than a few) is not believed: those pages wait like the others.
  f as (select count(*) filter (where g.gone and not g.known) <= greatest(5, (select count(*) from public.public_snapshot_pages p where p.store_code = p_store) / 10) as believed from g)
  update public.listing_absence a set removed_at = case when g.gone then now() end
    from g, f where a.store_code = p_store and a.listing_id = g.listing_id and g.gone <> g.known and (not g.gone or f.believed);
$n$);

-- How long this page waits before it moves or ends.
create function public.listing_wait(p_store text, p_listing uuid) returns interval language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.listing_outside o where o.store_code = p_store and o.listing_id = p_listing) then interval '90 days' else interval '60 days' end $$;

-- ---- 3. what the address answers
select pg_temp.swap('public.public_product_status(text,text)', $o$if public.is_recalled(p_store, b.sku) then return jsonb_build_object('state', 'gone'); end if;$o$,
  $n$if public.is_recalled(p_store, b.sku) then return jsonb_build_object('state', 'gone', 'category', b.category); end if;$n$);
select pg_temp.swap('public.public_product_status(text,text)', $o$is distinct from 'ended') then return jsonb_build_object('state', 'gone'); end if;$o$,
  $n$is distinct from 'ended') then return jsonb_build_object('state', 'gone', 'category', b.category); end if;$n$);
select pg_temp.swap('public.public_product_status(text,text)', $o$and a.counted > interval '60 days') then$o$, $n$and (a.removed_at is not null or a.counted > public.listing_wait(p_store, v_id))) then$n$);
select pg_temp.swap('public.public_product_status(text,text)', $o$case when v_to is null then jsonb_build_object('state', 'gone') else$o$,
  $n$case when v_to is null then jsonb_build_object('state', 'gone', 'category', b.category, 'title', b.page->>'title') else$n$);

-- ---- 4. the feeds
create function public.public_feed_absent(p_store text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('listing_id', b.listing_id, 'slug', l.slug, 'title', b.page->>'title', 'category', b.category, 'price_minor', b.price_minor, 'image', b.media->0->>'id') order by l.slug), '[]'::jsonb)
    from public.listing_absence a
    join public.brain_listings b on (b.store_code, b.listing_id) = (a.store_code, a.listing_id)
    join public.country_listings l on (l.store_code, l.id) = (a.store_code, a.listing_id) and l.status = 'published'
    join public.stores s on s.code = a.store_code and s.catalog_release_enabled
   where a.store_code = p_store and a.removed_at is null and a.counted <= interval '7 days' and b.price_minor > 0
     and (b.paused is null or public.listing_pause_class(b.paused) = 'hold') and not public.is_recalled(p_store, b.sku) $$;
revoke all on function public.public_feed_absent(text) from public;
grant execute on function public.public_feed_absent(text) to anon, authenticated;
revoke all on function public.listing_wait(text, uuid) from public, anon, authenticated;

-- ---- 5. sooner after a sync
select pg_temp.swap('public.taager_after_sync_take(timestamptz)', $o$s.completed_at < p_now - interval '2 minutes'$o$, $n$s.completed_at < p_now - interval '20 seconds'$n$);
drop function pg_temp.swap(text, text, text);
