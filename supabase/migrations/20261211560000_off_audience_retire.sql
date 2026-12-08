-- 8 Dec 2026: products that do not belong in a women's lifestyle store (owner rule 27 Nov: "women only — no men's
-- products, cars or other things women aren't interested in"), found while answering the owner's audit. Retired for
-- good with brain_retire_listing (also refuses every offer that sells them). Home appliances she buys for the house
-- (robot vacuums, washing machines, steam cleaners, air coolers) and children's ride-on toys stay.
do $$
declare
  retire text[][] := array[
    ['sa', '39ea132e-6881-44bb-b509-b2b897858987', 'Off-audience (8 Dec 2026): a solar CCTV camera is security hardware, not a women''s lifestyle product.'],
    ['sa', '40f0c3e7-0f9e-4bca-a71b-170635aec3b7', 'Off-audience (8 Dec 2026): a camping chair.'],
    ['sa', '3fd2091d-cafe-4bec-b1b1-f4a12d07abbc', 'Off-audience (8 Dec 2026): a camping floodlight.'],
    ['sa', 'dbab411a-bba8-446e-83d2-f7f373ba104b', 'Off-audience (8 Dec 2026): a cold-plunge recovery tub (sports recovery gear).'],
    ['iq', '3dbc92a5-f54e-4f49-8922-77904749bb7e', 'Off-audience (8 Dec 2026): an aluminium telescopic ladder.']
  ];
  i int;
begin
  for i in 1 .. array_length(retire, 1) loop
    if exists (select 1 from public.brain_listings where store_code = retire[i][1] and listing_id = retire[i][2]::uuid and coalesce(paused->>'kind', '') <> 'retired') then
      perform public.brain_retire_listing(retire[i][1], array[retire[i][2]::uuid], retire[i][3]);
      raise notice 'retired % %', retire[i][1], retire[i][2];
    end if;
  end loop;
end $$;
