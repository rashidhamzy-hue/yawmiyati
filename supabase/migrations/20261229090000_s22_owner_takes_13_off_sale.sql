-- Session 22: the owner's decision of 26 December 2026. Twelve products in Saudi Arabia and one in Oman come off sale.
-- Apply on 29 December, after the owner's message to start. Running it twice changes nothing.
do $$
declare r record; v uuid[];
begin
  for r in select * from (values
      ('sa', array[11017, 13077, 16132, 17112, 17772, 17889, 21036, 21415], 'owner, 26 Dec 2026: hair or lash care whose own label or name promises more than the store may say'),
      ('sa', array[12837, 16697], 'owner, 26 Dec 2026: sold for fuller lips, a claim the store does not make'),
      ('sa', array[15944], 'owner, 26 Dec 2026: corded heated foot massager with no voltage stated'),
      ('sa', array[9869], 'owner, 26 Dec 2026: another brand name (Silver Crest) printed on the heater'),
      ('om', array[16633], 'owner, 26 Dec 2026: another brand name (Silver Crest) printed on the meat grinder')) as t(store, ids, why) loop
    select array_agg(listing_id) into v from public.brain_listings
     where store_code = r.store and taager_product_id = any(r.ids) and coalesce(paused->>'kind', '') <> 'retired';
    if coalesce(cardinality(v), 0) > 0 then perform public.brain_retire_listing(r.store, v, r.why); end if;
    raise notice 's22 %: % retired of %', r.store, coalesce(cardinality(v), 0), cardinality(r.ids);
  end loop;
end $$;
