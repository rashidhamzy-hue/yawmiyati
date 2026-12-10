-- 10 Dec 2026: the store check's "same product twice" (same Taager name under two SKUs) found three Saudi pairs. The second
-- copy of each was published from an older build's waiting pages, analysed before the same-name rule existed. One of each
-- pair is retired for good with brain_retire_listing (also refuses every offer that sells it); the older, cheaper card stays.
do $$
declare
  retire text[][] := array[
    ['sa', '073a09a8-a57f-4363-b44f-b99d76432a39', 'Same product twice (10 Dec 2026): Indian herbal hair oil 1 L is already on the store (product 19572, 139 SAR).'],
    ['sa', 'b25100ea-a3ea-4f04-b52b-740fe449d592', 'Same product twice (10 Dec 2026): the neck and shoulder massager is already on the store (product 17992).'],
    ['sa', 'c59bef59-0a3d-412f-ade7-5c5bb0644ccd', 'Same product twice (10 Dec 2026): Taager sells product 19910 as the IRON MUM wrinkle spray (already on the store as 20889), while its page describes a 2200 W steam iron.']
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
