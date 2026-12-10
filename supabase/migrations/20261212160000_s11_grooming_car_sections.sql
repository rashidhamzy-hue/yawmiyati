-- Session 11 (10 Dec 2026): men's grooming and car accessories get their sections in Saudi. Wave 10 published 6
-- grooming and 2 car products; these live products are what the section names say, so they move there
-- (same two updates as 20261212120000_sections_by_use.sql: the published row and the page it came from, so a
-- republish keeps the section). Each move names its listing and the section it must still be in; a listing that is
-- not there (another database, or already moved) is skipped. Also: a kids' ride-on car sold under the Lamborghini
-- name is a brand look-alike (owner, 10 Dec: never sold) and is retired.
do $$
declare
  moves text[][] := array[
    ['sa', '34fb8479-dbda-4733-aacf-ff412493854b', 'beauty',   'grooming'],  -- heated hair and beard comb
    ['sa', 'be86716e-af16-4ed0-85c9-eb4d359d8c2d', 'beauty',   'grooming'],  -- portable 3-in-1 razor
    ['sa', '947d1f0f-a30b-47d0-8c03-094d8ee7c39d', 'beauty',   'grooming'],  -- nose and ear hair trimmer
    ['sa', '4b7ffb05-a509-4fad-b654-9986cb923366', 'beauty',   'grooming'],  -- men's herbal cream, 3 jars
    ['sa', '782de08c-f3fd-49ea-aef0-06943f9ba8ee', 'wellness', 'car'],       -- car massage cushion
    ['sa', '54b25434-efc4-4e5b-98f2-35cb9ab83463', 'tools',    'car'],       -- car dent repair puller
    ['sa', '0f5862f2-866d-4540-a616-3b67c4cfb972', 'home',     'car']        -- heating and cooling car cup holder
  ];
  i int; r public.brain_listings%rowtype; moved int := 0; l uuid;
begin
  for i in 1 .. array_length(moves, 1) loop
    select * into r from public.brain_listings where store_code = moves[i][1] and listing_id = moves[i][2]::uuid and category = moves[i][3];
    continue when not found;
    update public.brain_listings set category = moves[i][4], updated_at = now() where store_code = r.store_code and listing_id = r.listing_id;
    update public.brain_product_analysis a
       set category = moves[i][4],
           content = case when jsonb_typeof(a.content) = 'object' then jsonb_set(a.content, '{category}', to_jsonb(moves[i][4])) else a.content end
     where a.run_id = r.run_id and a.product_id = r.taager_product_id and a.variation_id = r.taager_variant_id;
    moved := moved + 1;
  end loop;
  raise notice 's11 sections: % products moved', moved;
  select listing_id into l from public.brain_listings where store_code = 'sa' and listing_id = '53ec425a-f71f-47f3-8a35-fb0fd36aa27a' and coalesce(paused->>'kind', '') <> 'retired';
  if l is not null then
    perform public.brain_retire_listing('sa', array[l], 'Session 11: a kids'' ride-on car sold under the Lamborghini name is a brand look-alike; never sold (owner, 10 Dec 2026).');
  end if;
end $$;
