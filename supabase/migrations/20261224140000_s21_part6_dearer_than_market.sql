-- Session 21 (24 Dec 2026): Duet part 6. Three products on sale are more than 1.30x the cheapest identical item with delivery
-- (docs/handoff/market-check-verdicts-eg-2026-12-23-part-6.md). The owner's rule for this list: a fail comes off sale.
do $$
declare r record; v uuid[];
begin
  for r in select * from (values ('ae', array[7653]), ('eg', array[8399, 8680])) as t(store, ids) loop
    select array_agg(listing_id) into v from public.brain_listings
     where store_code = r.store and taager_product_id = any(r.ids) and coalesce(paused->>'kind', '') <> 'retired';
    if coalesce(cardinality(v), 0) > 0 then
      perform public.brain_retire_listing(r.store, v, 'dearer than market: over 1.30x the cheapest identical item with delivery (Duet, 24 Dec 2026)');
    end if;
    raise notice 's21 %: % retired', r.store, coalesce(cardinality(v), 0);
  end loop;
end $$;
