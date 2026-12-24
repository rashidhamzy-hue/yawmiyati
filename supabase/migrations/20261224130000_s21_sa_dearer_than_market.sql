-- Session 21 (24 Dec 2026): Duet part 5. Eight Saudi products on sale at raised prices are more than 1.30x the cheapest identical item
-- with delivery (docs/handoff/market-check-verdicts-eg-2026-12-23-part-5.md). The owner's rule for this list: a fail comes off sale.
do $$
declare v uuid[]; n integer;
begin
  select array_agg(listing_id) into v from public.brain_listings
   where store_code = 'sa' and taager_product_id in (15010, 15028, 15347, 16110, 19820, 20235, 21686, 21696)
     and coalesce(paused->>'kind', '') <> 'retired';
  n := coalesce(cardinality(v), 0);
  if n > 0 then
    perform public.brain_retire_listing('sa', v, 'dearer than market: over 1.30x the cheapest identical item with delivery (Duet, 24 Dec 2026)');
  end if;
  raise notice 's21 sa: % retired', n;
end $$;
