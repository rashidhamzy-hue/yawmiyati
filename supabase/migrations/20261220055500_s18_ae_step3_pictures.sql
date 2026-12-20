-- Session 18 (20 Dec 2026), UAE step 3. Build 3968da37 (picture passes under the owner's fill-week rule 2) was published
-- hidden with `publish_for_studio` (its reused pages carried an old picture verdict). This puts the photo judged at full
-- size in session 18 first, records it, and shows the products: 6512, 6987, 10723, 12217, 14495, 15069, 19486, 19491, 20068, 22064, 22762.
-- Kept back: 5840 and 12216 (priced up, over 1.40x Taager's minimum: to Duet), 11266 and 14732 (held as possible
-- duplicates of 11268 and 14974), 15245 (the judged photo is not in its listing's media), 9350 and 14459 (refused).
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('3c42f447-e0de-419c-9a2f-308b417201dd', '5db69f82-3d1c-4c4f-88da-aa3a0d27ef09.jpg', 'clean'),
    ('5501ec24-3336-403c-94c3-870bde056274', 'b4c34665-1447-47bd-8f46-fbb8b82386e5.jpg', 'clean'),
    ('446956a4-40a4-4be5-880e-e34b370b4682', 'd74d6570-009d-4e22-9d00-ca9c815a4803.jpg', 'overlay'),
    ('9391ad3b-ae74-4ea9-a2e8-05479f3bbb30', '46505efc-3f72-46c7-9052-ed4ac170cd11.jpg', 'overlay'),
    ('7bc0bd0a-9a9f-4aaf-bf08-47bb8f18db80', '5bfc6c4d-a6d1-4948-a60e-cb7a7d35c327.jpg', 'overlay'),
    ('b8b4ad96-40a7-4359-aaaf-2c4c40af1e6d', '0bae206c-3686-4966-9446-2599703e9002.png', 'clean'),
    ('0a355ce2-77f1-40e8-86a7-17c75fc88b0d', '6092119c-382a-4b3a-9cf8-e9dcf2e124d5.png', 'overlay'),
    ('9ef6b209-3bd5-4e7d-948b-36c6db53b020', '7861feef-76c9-41fd-8333-a4b074ea5d22.jpg', 'overlay'),
    ('c8f2aa0f-9914-4346-a4c1-62e4cae10b3f', '71f93956-7ff6-490a-9170-181d8c7ec94d.webp', 'overlay'),
    ('012acf8b-39da-4a05-a21d-0af4b8b7815f', '0911cdc6-8e9c-4150-82d0-96a05ca116bb.jpg', 'overlay'),
    ('76f78579-950b-4de1-87a5-408aad48e457', 'b51bc15c-8949-4a40-8797-2ab803f4ec0a.png', 'overlay')
  ) as t(listing, lead, kind) loop
    update public.brain_listings b
       set media = jsonb_build_array((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'owner fill-week rule 2, 20 Dec 2026',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'ae' and b.listing_id = r.listing::uuid
       and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead);
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 ae step 3: listing % not updated', r.listing; end if;
    done := done + n;
  end loop;
  raise notice 's18 ae step 3 pictures: % listings', done;
end $$;

select public.brain_daily_rerun('ae');
