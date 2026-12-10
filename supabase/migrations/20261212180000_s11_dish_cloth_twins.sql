-- Session 11 (10 Dec 2026): the store check found three mesh dish-cloth listings of one product: 11 pieces and 20
-- pieces at the same price (US$21.07), and 2 x 11 pieces at US$29.07. The 20-piece pack is kept (most pieces for the
-- money); the other two are retired. A listing that is not there or already retired is skipped.
do $$
declare l uuid;
begin
  for l in select listing_id from public.brain_listings
            where store_code = 'sa' and listing_id in ('52407a54-68e2-49e2-a9ed-a1bd017c16f4', '1b857e97-db31-4ac3-901f-67ff13c9e100')
              and coalesce(paused->>'kind', '') <> 'retired' loop
    perform public.brain_retire_listing('sa', array[l], 'Session 11: the same mesh dish cloths as the 20-piece pack, which gives more pieces for the same or a lower price.');
  end loop;
end $$;
