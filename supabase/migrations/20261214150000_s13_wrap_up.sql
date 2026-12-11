-- Session 13 (11 Dec 2026), wrap-up.
-- 1. ae: the white nano sprayer is the colour twin of the black one and was not on the contact sheets (a colour twin
--    has no card of its own). Its first picture was looked at afterwards: the sprayer alone on white. Approved.
update public.brain_listings
   set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', '48f29783-4912-409b-8f20-8cb2b42f2a68.jpg'), updated_at = now()
 where store_code = 'ae' and listing_id = '710c6c10-e142-4382-b886-5f168cc60e2a' and media->0->>'id' = '48f29783-4912-409b-8f20-8cb2b42f2a68.jpg';

-- 2. sa: six listings of kinds that are never sold (CLAUDE.md section 3) were not shown but not retired either, so
--    they could come back. Retired.
do $$
declare x record;
begin
  for x in select * from (values
      ('b06b9772-9933-49ba-b1d5-77a8c0db3c4a', 'Session 13: a tablet; tablets are never sold.'),
      ('702c7d1c-e25e-46cb-a697-0abb45c79682', 'Session 13: a tablet; tablets are never sold.'),
      ('e23cbefa-a40e-4275-9044-c1454d63bc81', 'Session 13: a surveillance camera; CCTV is never sold.'),
      ('ee3b8166-0a7a-4610-b2de-bca9e43dfb00', 'Session 13: a remote camera robot; cameras for watching are never sold.'),
      ('0228ae89-601e-4364-9edc-4518c941c4de', 'Session 13: a cordless cutting and pruning tool set; power tools are never sold.'),
      ('b677ec24-b59f-4e0d-8eca-cd66cada230b', 'Session 13: a cordless grass trimmer; power tools are never sold.')
    ) as t(listing, reason)
  loop
    if exists (select 1 from public.brain_listings where store_code = 'sa' and listing_id = x.listing::uuid and coalesce(paused->>'kind', '') <> 'retired') then
      perform public.brain_retire_listing('sa', array[x.listing::uuid], x.reason);
    end if;
  end loop;
end $$;

-- 3. Set taglines written before 10 Dec still address a woman («شعركِ»). The store speaks to everyone: the kasra goes.
update public.store_offers
   set meta = jsonb_set(meta, '{tagline}', to_jsonb(replace(meta->>'tagline', 'كِ', 'ك')))
 where kind = 'bundle' and meta->>'tagline' like '%كِ%';
