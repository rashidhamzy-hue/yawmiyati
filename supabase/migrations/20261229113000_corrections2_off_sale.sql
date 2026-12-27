-- Second page corrections session, 27 December 2026: products found unsafe, not proven genuine, or impossible to describe honestly
-- (docs/handoff/CORRECTIONS-2-2026-12-27.md). Most are mains heating devices for which nobody states or shows 220 to 240 volts.
-- Apply on 29 December, after the owner's message to start. Running it twice changes nothing.
do $$
declare r record; v uuid[];
begin
  for r in select * from (values
      ('iq', array[18568], 'page corrections 2, 27 Dec 2026: electric pressure cooker, no voltage stated or shown, and another make in the video'),
      ('iq', array[20223], 'page corrections 2, 27 Dec 2026: steam mop heating from the mains, no voltage stated or shown'),
      ('eg', array[12158], 'page corrections 2, 27 Dec 2026: electric water heater and dispenser, no voltage stated or shown'),
      ('eg', array[17194], 'page corrections 2, 27 Dec 2026: electric hob, no voltage stated or shown'),
      ('ae', array[5572], 'page corrections 2, 27 Dec 2026: bag sealer with a heating wire, no voltage stated or shown'),
      ('ae', array[9614], 'page corrections 2, 27 Dec 2026: blender printed Silver Crest, not proven genuine'),
      ('ae', array[17270], 'page corrections 2, 27 Dec 2026: food warming mat, no voltage stated or shown'),
      ('ae', array[19490], 'page corrections 2, 27 Dec 2026: steam cleaner with a flat US plug and no voltage stated'),
      ('ae', array[22570], 'page corrections 2, 27 Dec 2026: set with steam cleaner 19490, no voltage stated'),
      ('om', array[11517], 'page corrections 2, 27 Dec 2026: electric grill, no voltage stated or shown'),
      ('om', array[11697], 'page corrections 2, 27 Dec 2026: electric cooking pot, no voltage stated or shown'),
      ('om', array[16044], 'page corrections 2, 27 Dec 2026: ice cream maker printed yonanas, not proven genuine'),
      ('sa', array[6094], 'page corrections 2, 27 Dec 2026: copy of the Egg Sitter brand'),
      ('sa', array[7920], 'page corrections 2, 27 Dec 2026: pictures of the Looft Lighter while a DLC lighter is sold'),
      ('sa', array[14017], 'page corrections 2, 27 Dec 2026: drill: two different machines in photos and video, one printed BOSGH'),
      ('sa', array[15956], 'page corrections 2, 27 Dec 2026: vertical grill whose box prints Silver Crest, not proven genuine'),
      ('sa', array[17939], 'page corrections 2, 27 Dec 2026: electric heater, no voltage stated or shown'),
      ('sa', array[17940], 'page corrections 2, 27 Dec 2026: electric heater, no voltage stated or shown'),
      ('sa', array[18340], 'page corrections 2, 27 Dec 2026: hair iron for the mains, no voltage stated or shown'),
      ('sa', array[19051], 'page corrections 2, 27 Dec 2026: sold as shampoo while the bottle says conditioner'),
      ('sa', array[21344], 'page corrections 2, 27 Dec 2026: heating brush, no voltage stated or shown'),
      ('sa', array[22242], 'page corrections 2, 27 Dec 2026: heating brush, no voltage stated or shown')) as t(store, ids, why) loop
    select array_agg(listing_id) into v from public.brain_listings
     where store_code = r.store and taager_product_id = any(r.ids) and coalesce(paused->>'kind', '') <> 'retired';
    if coalesce(cardinality(v), 0) > 0 then perform public.brain_retire_listing(r.store, v, r.why); end if;
    raise notice 'corrections 2 %: % retired of %', r.store, coalesce(cardinality(v), 0), cardinality(r.ids);
  end loop;
end $$;
