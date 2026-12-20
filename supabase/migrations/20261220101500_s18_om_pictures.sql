-- Session 18 (20 Dec 2026), Oman steps 1 and 2 (fill-week rules, owner 20 Dec: publish first, Duet checks afterwards).
-- Step 1: the 12 held pages of run 45a84445 (om-s17-lo1) were published hidden (`control/om-s18-1-publish.json`; reused
-- pages carry `main_ok` false). Each now leads with the main picture approved at full size in session 17 (18988: the
-- studio photo already in its media). 19548 stays out (refused at the page step: another brand printed on the fryer).
-- Step 2: the 6 hidden Oman products whose photo passed in session 17 (`market-check-om-queue-2026-12-16-hidden.md`).
-- All 18 are priced 1.05-1.14x Taager's minimum: none is priced up, so none waits for Duet.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('9d6aa860-c65d-49d3-b484-13bde451d9b6', '77feba39-8605-4f15-a580-80a98b46f910.jpg'),   -- 11546
    ('9cea9c2b-9075-4107-8bc8-69398e48f7c4', '4f33ee4f-1d63-40d6-a60d-cb2186894af6.jpg'),   -- 11533
    ('b82e68a5-fd47-4a51-875f-d82a8dcb1531', 'ae943e5a-2ffc-4107-9a4d-f60e56d9d99a.jpg'),   -- 19391
    ('92f065e5-7c4b-4444-b40f-d5c73f31c55e', '9db3024b-e7c3-45b7-8edf-065414486baa.jpg'),   -- 21256
    ('97280622-7ce4-4380-a7a3-e7fe4e39a94c', 'dbb6ee88-c904-4aae-bca7-432d71412720.jpg'),   -- 19353
    ('c74ebb46-ecd1-44c9-94b1-42047aac0e18', '865f7870-719e-4c22-b9e3-aca7c6929e0b.jpg'),   -- 11401
    ('c8b6e247-03c8-4dfb-901b-7a13298b369e', '129b7e6b-5c46-438e-9397-bc04b31a8bfd.jpg'),   -- 18988 (studio)
    ('abf233e2-1841-458c-be5e-28aba3273d45', '59ba0b08-4909-4d0b-8372-0b202fc91164.webp'),  -- 21251
    ('4589aee9-2768-4764-bbbf-13a3a93f611e', '21ab1c44-6bad-48c9-970e-1c8892cdebcb.webp'),  -- 21288
    ('dcd6d253-105e-4aea-aa1d-2b8946ee6704', 'f2fafd85-4a2a-4631-b663-89b8e5b62ed8.jpg'),   -- 11637
    ('0be2af9f-d04c-447d-8ddf-eb71642d97c5', 'ce795b47-53de-42ae-a67a-5901c624b30a.jpg'),   -- 16574
    ('2fab53b1-5b8d-4265-8a44-c77dd7a61b7d', 'f261f920-0b04-4fe7-b83e-503a43fdc2c9.png'),   -- 17026
    ('ec168287-891b-4dcc-a6c8-cb9e12892b0f', '6084923e-31a2-4c85-9515-00c3eb792d7f.jpg'),   -- 11593 (step 2)
    ('c174c439-7370-4441-939d-556ae6bdd071', 'fec7bafc-234c-4f98-834c-30dadc51bbe0.jpg'),   -- 11678
    ('7d56c9a4-f21e-4633-a748-6c4eee74e539', '2d5e4c7d-825d-4d44-8626-8b2fa0c43a42.png'),   -- 14022
    ('b546273c-8468-42e7-8924-07188fbd37c2', '5c3ecef5-725f-4ec1-bd32-1a91df47066a.png'),   -- 17027
    ('be37f96d-1615-49bb-9fd5-0de97a52dd6f', 'ccdde812-a6c0-41d8-9edd-fb50d257feea.jpg'),   -- 19170
    ('539526eb-72c7-4fc2-83b9-d376c41cd711', '14443358-a751-415c-bf34-005594396483.webp')   -- 21254
  ) as t(listing, lead) loop
    update public.brain_listings b
       set media = jsonb_build_array((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'session 17 full-size verdict; owner fill-week rule 1, 20 Dec 2026',
                           'kind', 'clean', 'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'om' and b.listing_id = r.listing::uuid
       and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead);
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 om pictures: listing % not updated', r.listing; end if;
    done := done + n;
  end loop;
  raise notice 's18 om pictures: % listings', done;
end $$;

select public.brain_daily_rerun('om');
