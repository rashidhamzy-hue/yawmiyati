-- Card and product page must agree (session M13, 2 Jan 2027). READ-ONLY: counts, per store, the products whose public row states a price
-- for several pieces that the product's own page does not hold, and the other way round. Every figure except the first three must be 0.
-- Run it after any change to quantity prices, the public row or the prepared pages (Staging SQL, or read-only SQL of a session).
with c as (select s.store_code, x.listing_id, x.offer, x.from_quantity, x.from_price_minor
             from public.public_snapshot s, jsonb_to_recordset(s.catalog) as x(listing_id uuid, offer boolean, from_quantity int, from_price_minor bigint)),
     p as (select store_code, listing_id, jsonb_array_length(coalesce(page->'quantity_offers','[]'::jsonb)) n,
                  (page->'quantity_offers'->0->>'quantity')::int q0, (page->'quantity_offers'->0->>'price_minor')::bigint p0 from public.public_snapshot_pages)
select c.store_code, count(*) products, count(*) filter (where c.from_quantity is not null) cards_with_a_price_for_several, count(*) filter (where p.n>0) pages_with_one,
       count(*) filter (where c.from_quantity is not null and coalesce(p.n,0)=0) card_says_page_does_not,
       count(*) filter (where c.from_quantity is null and p.n>0) page_says_card_does_not,
       count(*) filter (where c.from_quantity is not null and p.n>0 and (c.from_quantity<>p.q0 or c.from_price_minor<>p.p0)) different_figures,
       count(*) filter (where coalesce(c.offer,false) and c.from_quantity is null) offer_without_figures,
       count(*) filter (where p.listing_id is null) rows_without_a_page
  from c left join p on p.store_code=c.store_code and p.listing_id=c.listing_id group by 1 order by 1;
