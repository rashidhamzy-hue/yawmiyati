-- Pictures session: the owner's decision of 27 December 2026. One product in the UAE and one in Egypt come off sale.
-- Apply on 29 December or later, after the egress reset (by hand, workflow Staging SQL). Running it twice changes nothing.
do $$
declare r record; v uuid[];
begin
  for r in select * from (values
      ('ae', 22826, 'owner, 27 Dec 2026: sold as a skin mister, but its own box describes a sprayer for pest control and chemicals'),
      ('eg', 10018, 'owner, 27 Dec 2026: the remote control has a button for an offensive hand gesture')) as t(store, id, why) loop
    select array_agg(listing_id) into v from public.brain_listings
     where store_code = r.store and taager_product_id = r.id and coalesce(paused->>'kind', '') <> 'retired';
    if coalesce(cardinality(v), 0) > 0 then perform public.brain_retire_listing(r.store, v, r.why); end if;
    raise notice 'pictures %: % retired', r.store, coalesce(cardinality(v), 0);
  end loop;
end $$;
