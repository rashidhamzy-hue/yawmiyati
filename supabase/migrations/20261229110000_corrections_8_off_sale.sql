-- Page corrections session, 27 December 2026: eight products come off sale (decided by the owner's advisor; docs/handoff/CORRECTIONS-2026-12-27.md).
-- Apply on 29 December, after the owner's message to start. Running it twice changes nothing.
do $$
declare r record; v uuid[];
begin
  for r in select * from (values
      ('ae', array[22826], 'advisor, 27 Dec 2026: a sprayer for pest control and general liquids, sold as a skin mister'),
      ('eg', array[10018], 'advisor, 27 Dec 2026: the remote control has a button with an offensive gesture'),
      ('eg', array[21374], 'advisor, 27 Dec 2026: shown with figures that look like licensed cartoon characters'),
      ('sa', array[10949], 'advisor, 27 Dec 2026: label closely imitates another brand (Egyptian Magic)'),
      ('sa', array[11887], 'advisor, 27 Dec 2026: jar and box closely imitate another brand (Laneige)'),
      ('sa', array[11996], 'advisor, 27 Dec 2026: printed Mielle, not proven genuine'),
      ('sa', array[14524], 'advisor, 27 Dec 2026: child car seat, the photos contradict the page on which way it faces'),
      ('sa', array[10568], 'advisor, 27 Dec 2026: baby swim float in two sizes sold as one size for all ages')) as t(store, ids, why) loop
    select array_agg(listing_id) into v from public.brain_listings
     where store_code = r.store and taager_product_id = any(r.ids) and coalesce(paused->>'kind', '') <> 'retired';
    if coalesce(cardinality(v), 0) > 0 then perform public.brain_retire_listing(r.store, v, r.why); end if;
    raise notice 'corrections %: % retired of %', r.store, coalesce(cardinality(v), 0), cardinality(r.ids);
  end loop;
end $$;
