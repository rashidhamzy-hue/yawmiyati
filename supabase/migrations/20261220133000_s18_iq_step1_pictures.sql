-- Session 18 (20 Dec 2026), Iraq step 1: the pages held in session 17 (run fdf7930a) are published
-- (`control/iq-s18-1-publish*.json`). Each now leads with the photo approved at full size in session 17. Three were
-- meant for studio pictures that were never made (9815, 11295, 15936): their Taager photo passes under fill-week rule 2
-- (owner, 20 Dec 2026) and leads instead. 14216 (another shop's watermark) and 10713 (a blood-circulation claim on the
-- photo) stay unpublished. 10806 stays out: the same mirror phone holder as 22191.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('0734bb5f-e0de-484a-91a7-f422f7e80fd8', 'bf0b6a1b-100f-4167-b04b-b3487ca45d90.png', 'overlay', 'مكيّف صحراوي بخزان 25 لترًا على أرضية خشبية'),  -- 15936,
    ('6afd2379-fc46-47a8-afa6-da79a4b784be', '30ef0871-8054-46d2-a066-c637be79db06.jpg', 'clean', null),  -- 8313,
    ('7c7132b7-6f0d-4e85-80d0-9b7062942f92', 'dcc918f9-9843-42a3-be8e-d83acc8bf995.png', 'overlay', null),  -- 9815,
    ('042bd412-93d0-45d7-bc09-bbb8c6a87c2c', 'ad6fb995-c71f-48da-87ed-78a478c8eda0.jpg', 'clean', null),  -- 10151,
    ('18127235-448e-46e5-b3dc-d9a093c0f7d3', '7a121235-0baf-4936-be93-ce6496aaab73.jpg', 'clean', null),  -- 10211,
    ('b1017f37-8d3c-49a3-a258-d63d9160183b', 'fd8bceb8-3788-49e0-a8af-d750fa94ce05.jpg', 'clean', null),  -- 10212,
    ('9a9e7e8b-2172-48f4-8a18-0bb527152c52', '2f96784a-e9e7-464d-93c1-93974026d043.png', 'clean', null),  -- 10214,
    ('2a2f4923-c212-4bb7-adf5-259cff006169', '9f7c74c6-b771-49ef-9ffa-43b398e399b2.jpg', 'clean', null),  -- 10336,
    ('c781171a-a0c1-4e98-abbd-98938fd9b24e', '9bca409b-aab7-466e-aaae-4e9063fd5f1e.jpg', 'clean', null),  -- 10425,
    ('5e46da37-6f26-4afe-871f-e51c89f097a5', '9081944f-4b1f-4023-bc4d-89d68cae25b4.jpg', 'clean', null),  -- 10886,
    ('b149892e-a491-49c6-8c43-16c979d59087', '9b6c35ec-e890-41f9-b2b0-a906cab8b2d8.png', 'overlay', null),  -- 11295,
    ('b8143cdd-1fef-4811-82be-303e0285bbc4', '42008038-bd59-436a-a053-0c9400a69124.png', 'clean', null),  -- 12072,
    ('378a1e35-cfa0-4f44-a797-99d7e75a806d', '92d62144-5d9a-42c2-8d4e-b2ecf0068b80.jpg', 'clean', null),  -- 12875,
    ('841b3c02-89a6-41fd-a54d-8d492edfcc9e', 'b510ff21-23b7-4c95-bff5-9d2b3cc4bd78.jpg', 'clean', null),  -- 12948,
    ('3f83458e-f942-43db-adc2-84b385a4e487', '9d0b951c-1c0b-44c2-b86c-f63a63210df4.jpg', 'clean', null),  -- 13914,
    ('dca82795-1466-45e4-a208-9a71620c9af7', '20c23600-0150-41d7-9fd7-fb1e9261a6e3.jpg', 'clean', null),  -- 13923,
    ('a0dff33c-5027-460d-aa4f-44b354323a03', '1dc57e8f-30d6-4b46-b5d0-bb7798fa2a71.jpg', 'clean', null),  -- 14335,
    ('a3d343c9-d25b-4c33-a84c-cd98e0728536', '6bc8501f-dbc6-4f28-9a3f-d028f7599244.jpg', 'clean', null),  -- 14544,
    ('11cfbf13-b8ca-4e33-bfb5-783099c41581', '69a6c787-6a42-415b-b294-dd7cafe52185.jpeg', 'clean', null),  -- 15397,
    ('7669510e-8e85-497e-a367-8dc75e736c8e', 'ca4d449e-ad8e-4e3c-b65f-575dd7adca6d.png', 'clean', null),  -- 15691,
    ('30dc04c5-f0cb-4cf3-8076-0ad51546ab76', 'd639f7e4-7e3c-48db-b441-a1b6e4f5264e.jpg', 'clean', null),  -- 17005,
    ('1821a083-f7f3-441b-8913-c2bb88a107ec', '4f4fae02-6108-4565-8e05-a61ddf5b311b.webp', 'clean', null),  -- 17240,
    ('0dbb5d30-0c75-4265-96bd-2f3bb5887604', '129d699e-8c98-4f57-aa4d-7d2b3801eae0.png', 'clean', null),  -- 17622,
    ('ba48a2e9-e877-4264-a3ac-3f788e4439f3', '2e696640-ad8a-48a9-995e-69a36e45fa3f.jpg', 'clean', null),  -- 18869,
    ('bb0e3825-ff32-4e36-abd9-4fb4aff471a1', '1613245f-afa3-4067-880e-46b393db4aac.jpg', 'clean', null),  -- 19012,
    ('e08c9d55-1048-4c16-bf2e-f2f9fefcc5a8', '1ea5f1fa-5360-405f-a376-074664674ac4.jpg', 'clean', null),  -- 19150,
    ('e5acdb60-4748-4226-9302-6c3b54ce8afc', 'db0f9be2-731d-48b8-b244-707d99b0d11f.jpg', 'clean', null),  -- 19189,
    ('f29a0fd1-ab6b-446f-8593-74b883783c16', '4fe9f42b-8b91-4cde-af11-3225a6818097.jpg', 'clean', null),  -- 19454,
    ('12235434-d489-4914-a077-22a333988581', '51556fef-d638-4d3a-af90-fe5d82587993.jpg', 'clean', null),  -- 20135,
    ('48852ce4-bd77-4c49-93e2-4b44d07eb1ff', '9696fb62-9ac2-4123-9d2e-221e8747ca2f.jpg', 'clean', null),  -- 20862,
    ('b791426a-17ce-470f-aac7-83156dad9dfc', '02a773a0-1c32-46ed-95e8-497c60b58ed1.png', 'clean', null)  -- 21301
  ) as t(listing, lead, kind, alt) loop
    update public.brain_listings b
       set media = jsonb_build_array(coalesce(
                     (select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1),
                     jsonb_build_object('id', r.lead, 'alt', r.alt))),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'session 17 approval; owner fill-week rule 2, 20 Dec 2026',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'iq' and b.listing_id = r.listing::uuid
       and (r.alt is not null or exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead));
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 iq step 1: listing % not updated', r.listing; end if;
    done := done + n;
  end loop;
  raise notice 's18 iq step 1 pictures: % listings', done;
end $$;

select public.brain_daily_rerun('iq');
