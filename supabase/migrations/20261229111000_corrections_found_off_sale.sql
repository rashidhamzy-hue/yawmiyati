-- Page corrections session, 27 December 2026: products this session found unsafe, not proven genuine, or impossible to show honestly
-- (docs/handoff/CORRECTIONS-2026-12-27.md). Apart from the eight decided by the owner's advisor (20261229110000).
-- Apply on 29 December, after the owner's message to start. Running it twice changes nothing.
do $$
declare r record; v uuid[];
begin
  for r in select * from (values
      ('sa', array[15543], 'page corrections, 27 Dec 2026: hot comb for mains use, only 110 volts stated: unsafe here'),
      ('eg', array[13497], 'page corrections, 27 Dec 2026: corded hot-air brush with a flat US plug and no voltage stated'),
      ('om', array[22231], 'page corrections, 27 Dec 2026: mains oven and coffee maker with a flat US plug and no voltage stated'),
      ('ae', array[11156], 'page corrections, 27 Dec 2026: Bestway pool shown only in the brands own adverts, not proven genuine'),
      ('iq', array[14365], 'page corrections, 27 Dec 2026: GiiKER game shown only in the brands own adverts, not proven genuine'),
      ('sa', array[21630], 'page corrections, 27 Dec 2026: set of 4 wrenches with no photo that shows what arrives')) as t(store, ids, why) loop
    select array_agg(listing_id) into v from public.brain_listings
     where store_code = r.store and taager_product_id = any(r.ids) and coalesce(paused->>'kind', '') <> 'retired';
    if coalesce(cardinality(v), 0) > 0 then perform public.brain_retire_listing(r.store, v, r.why); end if;
    raise notice 'corrections %: % retired of %', r.store, coalesce(cardinality(v), 0), cardinality(r.ids);
  end loop;
end $$;
