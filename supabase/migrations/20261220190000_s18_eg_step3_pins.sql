-- Session 18 (20 Dec 2026), Egypt steps 3 and 4: build 74f3e1fd published 38 pages, 6 with their main picture and 32
-- hidden for their picture. Each picture was looked at full size under the owner's fill-week rule 2 of 20 Dec 2026
-- (Taager's own photo with sales text, badges or a collage may lead when it shows the product received and makes no
-- medical claim, says no "original", shows no other brand's logo and no price).
--   * 27 hidden products come back with the photo judged here first (21 from the step-3 re-judging, 6 new picks).
--     Six step-3 leads are Taager photos of the product that the page did not carry; they are added only when the
--     product's Taager record names that photo.
--   * The 6 shown pages keep only their clean photos (sales-text photos leave the gallery) and get looked-at records.
--   * Still hidden (no photo shows what the customer receives): 1070 (dent collages only), 11168 (an extra battery
--     shown), 11828 (one battery of two shown), 13464 (no photo with the two polish bottles), 16814 (no photo with
--     the headlight restorer).
-- Then Egypt is rerun.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (9440,  '53c2ec2d-1599-4ae0-a89e-117b6e70ae54.png', 'overlay'),
    (9658,  '7cbeeca0-c167-4854-87a6-a1cfab07ae2c.png', 'overlay'),
    (11050, 'da3b5d86-6040-4330-a79f-e41511930008.png', 'overlay'),
    (11178, '56a3a59e-1fe2-44f8-96ca-33ede6af938b.jpg', 'overlay'),
    (12246, '4d62ed33-f8a1-4905-a2de-5d340862699a.png', 'overlay'),
    (12721, '4121b00e-87cc-47d7-b33f-57b077012a71.jpg', 'overlay'),
    (13163, '056568f7-44a3-4f12-928a-1936d25642d2.jpg', 'overlay'),
    (13577, '67e4f781-952f-4366-8a72-9a3e5ec8fbee.png', 'overlay'),
    (13701, '0442acf3-65e5-4f7b-9c6d-5d5431c7a52e.jpg', 'overlay'),
    (13813, '726d303c-149b-450a-88ee-ad2317fdd0a0.png', 'overlay'),
    (13936, 'c513ad50-a7dd-4991-9a5a-5900dec91564.png', 'overlay'),
    (14719, '7fc6cb24-9151-4811-ab35-5aaa8e653fcc.png', 'overlay'),
    (15599, '7f90eb1e-f6c0-4769-95a1-2adde4b6415b.jpg', 'clean'),
    (15693, '8994295c-ea28-46be-a9a0-f7dc44aa896d.png', 'overlay'),
    (15826, '772ea305-95e0-4eb1-aea2-d555718433e0.png', 'overlay'),
    (16055, '701254dc-18ad-4ee4-b3b6-a58949645133.jpg', 'overlay'),
    (18220, 'f12fb2a8-bab6-4767-906e-ff9d5bd17d0a.jpg', 'clean'),
    (19622, '2834ac8f-8a63-4c61-87d7-aa566ee73f2f.jpg', 'overlay'),
    (20582, '2a649237-bb3c-4717-9d1e-f6a7ac7cf02a.png', 'overlay'),
    (20976, 'e4a3b2e7-7782-4d88-90c7-deb3a66c75ad.jpg', 'overlay'),
    (22272, '0eeab408-e89b-4edb-be8c-1ce6d3a3c37c.png', 'overlay'),
    -- New picks (step 4): TOTAL drill with its battery and TOTAL's own badges; car hand light with its remote in a rear
    -- window; TOTAL drill with a "10mm" badge; the 129-piece TOTAL set held in a hand with its piece count; the whole
    -- open 750 W drill case; every piece of the 3-camera dash cam with labels.
    (9383,  '3345a4e0-daac-4ce0-8b64-4089222ed1e6.jpg', 'overlay'),
    (10018, 'ce6b84d9-a3e8-4948-b551-818d728e5ea0.jpg', 'clean'),
    (14005, '5fd5e60e-dddf-4a82-a4c8-3f1ea93ca6cc.png', 'overlay'),
    (18141, 'd053893a-098f-4f2f-840a-a33175c6109c.jpg', 'overlay'),
    (19154, '17bb8296-59cb-4c75-b1d0-b373af77ad44.png', 'clean'),
    (21804, 'd6835f32-9efa-4b01-8327-4142e9eb9e01.png', 'overlay')
  ) as t(pid, lead, kind) loop
    update public.brain_listings b
       set media = jsonb_build_array(coalesce(
                     (select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1),
                     jsonb_build_object('id', r.lead, 'alt', b.page->>'title'))),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'owner fill-week rule 2, 20 Dec 2026',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when jsonb_typeof(b.extras->'bundle') = 'array' and jsonb_array_length(b.extras->'bundle') > 0
                            then jsonb_build_object('bundle_picture_ok', r.lead) else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'eg'
       and b.sku = (select t.sku from public.taager_catalog t where t.market = 'eg' and t.product_id = r.pid limit 1)
       and (exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead)
            or exists (select 1 from public.taager_catalog t where t.market = 'eg' and t.product_id = r.pid
                        and position(r.lead in t::text) > 0));
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 eg step 3: product % not updated', r.pid; end if;
    done := done + n;
  end loop;

  -- The six pages shown with their main picture: keep the clean photos only, in this order, and record them.
  for r in select * from (values
    (7612,  array['72c12dde-d609-4844-ba7c-a8faccf87e8f.jpg', 'ff00b880-10dc-477f-9345-4b51268704e7.jpg']),
    (8069,  array['e913fce1-469b-4660-852c-1e910ecb06f2.jpg']),
    (9104,  array['ab28215e-3ad3-444c-b180-7c0d359aa21a.jpg', 'ea3cb72f-c00b-4cb8-b3c2-f7a04ca15d1a.jpeg']),
    (13702, array['705166b8-cba9-4c5b-bcf8-aaa0e1b3cc94.jpg', 'ac385623-0c37-44b6-8c51-0cacf015e6e5.jpg']),
    (17194, array['ae05a14a-d68f-4823-87d2-6068d15d96f1.jpg', '74bf2ee9-3fbf-40f8-a438-fe71a4539f9c.jpg',
                  '0018f653-1900-4605-bd50-53d16903db00.jpg', '5c45f09a-cd6e-4a32-8027-31ac728a7827.jpg']),
    (23036, array['f076f041-49c0-4c6a-83ff-ede6d490c269.png'])
  ) as t(pid, ids) loop
    update public.brain_listings b
       set media = (select jsonb_agg(m order by array_position(r.ids, m->>'id'))
                      from jsonb_array_elements(b.media) m where m->>'id' = any(r.ids)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.ids[1],
                         'gallery_ok', to_jsonb(r.ids), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'main picture rule of 15 Dec 2026',
                           'kind', 'clean', 'was_hidden', b.paused, 'at', now())),
           updated_at = now()
     where b.store_code = 'eg'
       and b.sku = (select t.sku from public.taager_catalog t where t.market = 'eg' and t.product_id = r.pid limit 1)
       and (select count(*) from jsonb_array_elements(b.media) m where m->>'id' = any(r.ids)) = cardinality(r.ids);
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 eg step 3 shown: product % not updated', r.pid; end if;
    done := done + n;
  end loop;
  raise notice 's18 eg step 3: % listings', done;
end $$;

select public.brain_daily_rerun('eg');
