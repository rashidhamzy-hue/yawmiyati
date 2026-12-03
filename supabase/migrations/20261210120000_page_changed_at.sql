-- Session 8 (3 Dec 2026): when the PAGE last changed, kept apart from "anything about the listing changed".
--
-- brain_listings.updated_at moves on every write: a new price, a pause, a publish. Three things read it as "the page
-- changed" and were wrong each time the price moved:
--   * the hourly shopper review reviewed the page again (61 pages after one re-pricing, about US$0.85, and every new
--     review is a new roll of the dice, so pages that had passed could fail: the loop never settled);
--   * the rewrite job waited for that new review before fixing a page it already had findings for;
--   * the store check dropped the "shopper_review" problem (the review looked older than the "change"), so pages with
--     known findings vanished from the list without being fixed.
-- page_changed_at moves only when what the shopper reads or sees changes: the page text, its pictures, its set pieces.
alter table public.brain_listings add column if not exists page_changed_at timestamptz;

-- Backfill. A listing whose latest write was only a price change or a pause keeps its latest review as current;
-- every other listing counts as changed at its last write (exactly what the old rule assumed).
update public.brain_listings b
   set page_changed_at = case
         when r.reviewed_at is not null and r.reviewed_at < b.updated_at
              and ((b.price_since is not null and abs(extract(epoch from (b.updated_at - b.price_since))) < 5)
                   or (b.paused ? 'at' and abs(extract(epoch from (b.updated_at - (b.paused->>'at')::timestamptz))) < 5))
           then r.reviewed_at
         else b.updated_at end
  from (select x.store_code, x.listing_id,
               (select max(v.reviewed_at) from public.listing_reviews v where v.store_code = x.store_code and v.listing_id = x.listing_id) as reviewed_at
          from public.brain_listings x) r
 where r.store_code = b.store_code and r.listing_id = b.listing_id and b.page_changed_at is null;
update public.brain_listings set page_changed_at = updated_at where page_changed_at is null;
alter table public.brain_listings alter column page_changed_at set default now();
alter table public.brain_listings alter column page_changed_at set not null;

create or replace function public.brain_listings_page_changed()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.page_changed_at := coalesce(new.page_changed_at, clock_timestamp());
  elsif new.page is distinct from old.page or new.media is distinct from old.media
        or (new.extras -> 'bundle') is distinct from (old.extras -> 'bundle') then
    new.page_changed_at := clock_timestamp();
  else
    new.page_changed_at := old.page_changed_at;
  end if;
  return new;
end $$;
drop trigger if exists brain_listings_page_changed on public.brain_listings;
create trigger brain_listings_page_changed before insert or update on public.brain_listings
  for each row execute function public.brain_listings_page_changed();

-- The store check names a product whose latest review found a problem and whose PAGE has not changed since.
do $$
declare
  s text := pg_get_functiondef('public.store_check_core(text)'::regprocedure);
  a constant text := 'rv.reviewed_at >= bl.updated_at';
begin
  if position('rv.reviewed_at >= bl.page_changed_at' in s) > 0 then return; end if;
  if (length(s) - length(replace(s, a, ''))) / length(a) <> 1 then raise exception 'store_check_anchor'; end if;
  execute replace(s, a, 'rv.reviewed_at >= bl.page_changed_at');
end $$;
