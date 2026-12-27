-- What a product's address answers when the product is not on sale (owner, 27 Dec 2026).
--
-- Before: a product that ran out answered 404 "page not found", and a supplier sync older than the stock limit did that to
-- a whole store at once. The storefront now asks this function when a product is not in the catalogue:
--   unknown       no such product was ever on sale here                                   → 404, as before
--   out_of_stock  off sale for now: out of stock, missing from a sync, a sync too old,
--                 or held back until its price or its order site is right                 → 200 "not available now", its page
--   moved         gone for good, or out for more than 60 days, and a very close product
--                 is on sale                                                              → 301 to that product
--   gone          the same, with no close product; or taken off sale for safety, a brand
--                 copy, a wrong page or a reason this file does not know                  → 410, never the old text
-- No price is ever in the answer. When a product returns to the catalogue its page returns by itself.
--
-- The 60 days are counted here (listing_absence), one step per snapshot rebuild, and only while the store's sync is fresh:
-- a sync that stops must not turn a store's pages into 301 or 410 while nobody knows what is in stock.

create table if not exists public.listing_absence (
  store_code text not null references public.stores(code),
  listing_id uuid not null,
  first_seen_at timestamptz not null default now(),
  counted interval not null default '0',
  counted_at timestamptz not null default now(),
  primary key (store_code, listing_id),
  foreign key (store_code, listing_id) references public.country_listings(store_code, id) on delete cascade
);
alter table public.listing_absence enable row level security;
revoke all on public.listing_absence from public, anon, authenticated;
grant select on public.listing_absence to service_role;
comment on table public.listing_absence is 'How long a published product has been missing from the catalogue, counted only while the store''s supplier sync is fresh.';

-- Why a product was taken off sale, in three words. Anything not recognised is 'never': 410 and no old text.
--   hold   back when the price or the order site is right: the page stays open
--   ended  a trading reason (dearer than the market, a duplicate, under the profit floor): may move to a close product
--   never  safety, a brand copy, a medical claim, a wrong page or picture, or unknown
create or replace function public.listing_pause_class(p_paused jsonb) returns text
language sql immutable parallel safe set search_path = '' as $$
  select case
    when p_paused is null then null
    when p_paused->>'kind' in ('market_price', 'order_site') then 'hold'
    when p_paused->>'kind' = 'retired'
     and p_paused->>'reason' ~* '(dearer|duplicate|same product twice|one of (two|three|four|five) |is kept|earns under|profit floor)'
     and p_paused->>'reason' !~* '(never sold|look-?alike|brand cop|counterfeit|fake|medic|claim|cure|unsafe|safety|danger|recall|licen[cs]|weapon|wrong|describes|warranty|fashion|not what)'
     and coalesce(p_paused->'was'->>'kind', '') not in ('page', 'main_picture', 'supplier_data', 'refusals') then 'ended'
    else 'never' end
$$;
revoke all on function public.listing_pause_class(jsonb) from public, anon, authenticated;
grant execute on function public.listing_pause_class(jsonb) to service_role;

-- Is the store's sync fresh? At least half of its products must have a supplier row younger than the stock limit, so one
-- hand-made partial sync, or a sync that lost most rows, does not start the clock for the rest.
create or replace function public.store_sync_known(p_store text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(count(*) filter (where t.synced_at > now() - make_interval(hours => bs.stock_max_age_hours)) * 2 >= count(*) and count(*) > 0, false)
    from public.brain_listings b
    join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id) and l.status = 'published'
    join public.brain_settings bs on bs.store_code = b.store_code
    left join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
   where b.store_code = p_store and b.paused is null
$$;
revoke all on function public.store_sync_known(text) from public, anon, authenticated;
grant execute on function public.store_sync_known(text) to service_role;

create or replace function public.listing_absence_count(p_store text) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  -- Back on sale (or folded into another product's card), or no longer waiting at all: the count starts again next time.
  delete from public.listing_absence a
   where a.store_code = p_store
     and (exists (select 1 from public.public_snapshot_pages p where p.store_code = p_store and p.listing_id = a.listing_id)
       or not exists (select 1 from public.brain_listings b join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id)
                       where b.store_code = p_store and b.listing_id = a.listing_id and l.status = 'published'
                         and (b.paused is null or public.listing_pause_class(b.paused) = 'hold')));
  if not public.store_sync_known(p_store) then
    update public.listing_absence set counted_at = now() where store_code = p_store;
    return 0;
  end if;
  insert into public.listing_absence as a (store_code, listing_id)
  select p_store, b.listing_id
    from public.brain_listings b
    join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id) and l.status = 'published'
   where b.store_code = p_store and (b.paused is null or public.listing_pause_class(b.paused) = 'hold')
     and not exists (select 1 from public.public_snapshot_pages p where p.store_code = p_store and p.listing_id = b.listing_id)
     and not exists (select 1 from public.public_snapshot_moves m where m.store_code = p_store and m.slug = l.slug)
  on conflict (store_code, listing_id) do update
     -- A long silence between two rebuilds counts as one day at most.
     set counted = a.counted + least(now() - a.counted_at, interval '1 day'), counted_at = now();
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.listing_absence_count(text) from public, anon, authenticated;
grant execute on function public.listing_absence_count(text) to service_role;

-- One step at the end of every rebuild that has products. A fault here never stops a rebuild.
create or replace function public.listing_absence_after_rebuild() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform public.listing_absence_count(new.store_code);
  exception when others then
    raise warning 'listing_absence_count(%): %', new.store_code, sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.listing_absence_after_rebuild() from public, anon, authenticated;
drop trigger if exists listing_absence_after_rebuild on public.public_snapshot;
create trigger listing_absence_after_rebuild after update of built_at on public.public_snapshot
  for each row when (new.products > 0 and new.built_at > '-infinity')
  execute function public.listing_absence_after_rebuild();

-- The very close product, or null: same section, on sale (as far as the last fresh sync knew), a price within half to
-- double, and either the same first picture or at least three title words shared that make up 60% of the longer title.
-- A pair a person looked at and called different never counts.
create or replace function public.listing_close_product(p_store text, p_listing uuid) returns text
language sql stable security definer set search_path = '' as $$
  with me as materialized (
    select b.listing_id, b.category, b.price_minor, b.media->0->>'id' as pic, public.title_words(b.page->>'title') as w
      from public.brain_listings b where b.store_code = p_store and b.listing_id = p_listing)
  select l.slug
    from me
    join public.brain_listings b on b.store_code = p_store and b.category = me.category and b.listing_id <> me.listing_id
     and b.paused is null and b.price_minor * 2 >= me.price_minor and b.price_minor <= me.price_minor * 2
    join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id) and l.status = 'published'
    cross join lateral (select public.title_words(b.page->>'title') as w) o
    cross join lateral (select count(*)::integer as n from unnest(me.w) u where u = any (o.w)) s
   where ((me.pic is not null and me.pic = b.media->0->>'id')
          or (s.n >= 3 and s.n * 10 >= 6 * greatest(cardinality(me.w), cardinality(o.w))))
     and not exists (select 1 from public.listing_absence a where a.store_code = p_store and a.listing_id = b.listing_id)
     and not exists (select 1 from public.store_duplicate_reviews r where r.store_code = p_store and r.verdict = 'different'
                      and r.listing_a = least(me.listing_id, b.listing_id) and r.listing_b = greatest(me.listing_id, b.listing_id))
   order by s.n::numeric / greatest(1, cardinality(me.w), cardinality(o.w)) desc, b.price_minor, l.slug
   limit 1
$$;
revoke all on function public.listing_close_product(text, uuid) from public, anon, authenticated;
grant execute on function public.listing_close_product(text, uuid) to service_role;

create or replace function public.public_product_status(p_store text, p_slug text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_id uuid; v_status text; b public.brain_listings%rowtype; v_class text; v_to text;
begin
  if not exists (select 1 from public.stores s where s.code = p_store and s.catalog_release_enabled) then return jsonb_build_object('state', 'unknown'); end if;
  select l.id, l.status into v_id, v_status from public.country_listings l where l.store_code = p_store and l.slug = p_slug;
  if v_id is null then return jsonb_build_object('state', 'unknown'); end if;
  select * into b from public.brain_listings x where x.store_code = p_store and x.listing_id = v_id;
  -- A draft that was never on sale is nobody's business.
  if b.listing_id is null or v_status in ('draft', 'approved') then return jsonb_build_object('state', 'unknown'); end if;
  v_class := public.listing_pause_class(b.paused);
  if v_class = 'never' or (v_status <> 'published' and v_class is distinct from 'ended') then return jsonb_build_object('state', 'gone'); end if;
  if v_class = 'ended' or exists (select 1 from public.listing_absence a where a.store_code = p_store and a.listing_id = v_id and a.counted > interval '60 days') then
    v_to := public.listing_close_product(p_store, v_id);
    return case when v_to is null then jsonb_build_object('state', 'gone') else jsonb_build_object('state', 'moved', 'to_slug', v_to) end;
  end if;
  return jsonb_build_object('state', 'out_of_stock', 'listing_id', v_id, 'page',
    jsonb_build_object('listing_id', v_id, 'market', p_store, 'release', 'public_approved', 'category', b.category, 'page', b.page, 'images', b.media,
      'videos', coalesce(b.extras->'videos', '[]'::jsonb), 'bundle', '[]'::jsonb, 'quantity_offers', '[]'::jsonb, 'sale', null, 'colours', null));
end $$;
revoke all on function public.public_product_status(text, text) from public;
grant execute on function public.public_product_status(text, text) to anon, authenticated, service_role;
comment on function public.public_product_status(text, text) is 'What the storefront answers for a product that is not in the catalogue: unknown, out_of_stock, moved or gone. Never a price.';
