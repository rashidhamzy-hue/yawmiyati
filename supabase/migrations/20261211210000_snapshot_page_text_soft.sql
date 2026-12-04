-- 4 Dec 2026: the live smoke test after a brain deploy failed with 5 visitor reads unanswered in 24 hours, all while
-- page rewrites were running. Every write to brain_listings counted as a change that must show at once, so the prepared
-- snapshot stood aside after each rewritten page and visitors were served the slow live computation (which can time
-- out cold) until the next rebuild. A new page text, picture order or note can wait for that rebuild (at most about a
-- minute: the scheduler rebuilds on any recorded change). What a visitor must never see late still counts at once:
-- price, pricing, pause, publication, the product behind the listing, its section.

create or replace function public.public_snapshot_mark_brain_listings()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from new_rows) then return null; end if;
  insert into public.public_snapshot_changes(soft)
  select not exists (
    select 1 from new_rows n left join old_rows o on (o.store_code, o.listing_id) = (n.store_code, n.listing_id)
     where o.listing_id is null
        or (o.price_minor, o.pricing, o.price_since, o.paused, o.published_at, o.published_by, o.sku, o.variant_id,
            o.taager_product_id, o.taager_variant_id, o.category)
           is distinct from
           (n.price_minor, n.pricing, n.price_since, n.paused, n.published_at, n.published_by, n.sku, n.variant_id,
            n.taager_product_id, n.taager_variant_id, n.category));
  return null;
end $$;
revoke all on function public.public_snapshot_mark_brain_listings() from public, anon, authenticated;

drop trigger if exists public_snapshot_mark on public.brain_listings;
create trigger public_snapshot_mark after insert or delete on public.brain_listings
  for each statement execute function public.public_snapshot_mark();
create trigger public_snapshot_mark_update after update on public.brain_listings
  referencing old table as old_rows new table as new_rows
  for each statement execute function public.public_snapshot_mark_brain_listings();
