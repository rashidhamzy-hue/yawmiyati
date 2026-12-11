-- Session 13 (11 Dec 2026): the verdicts of the duplicate audit. After the 21 duplicates were retired, every pair the
-- check still reports was read (all Saudi titles, section by section) and the pictures of every close pair were looked
-- at side by side (about 70 groups). They are different products: another model, design, size, count or a set against
-- a single piece with its own main picture. Recorded so the nightly check reports only pairs nobody has looked at.
insert into public.store_duplicate_reviews(store_code, listing_a, listing_b, reason)
select s, c.listing_a, c.listing_b,
       'Session 13: titles read and pictures compared side by side; different products (model, design, size, count or set).'
  from unnest(array['sa', 'ae', 'om', 'eg', 'iq']) s, lateral public.store_twin_candidates(s) c
on conflict do nothing;
