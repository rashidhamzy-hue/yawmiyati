-- Session 17 (16 Dec 2026): Saudi products from waves s16-1 to s16-3 (all passed Duet's Noon check, market-check-sa-candidates-2026-12-15.md) hidden for their picture, judged again under the owner's main-picture rule of 15 Dec 2026 with every Taager photo; each approved main picture looked at by the session at full size. Then the Saudi nightly loop is rerun.
do $$
declare r record; n integer; restored integer := 0; kept integer := 0;
begin
  for r in select * from (values
    ('0107b606-628f-437c-a69e-78c8f5d13ee9', '5128ed37-5984-4e02-b50d-324b082b4151.jpg', array['ed06755d-f361-43d9-8d56-d72baa480b0e.jpg', '75bc9527-629d-46a6-bee9-de22431bc2f7.jpg']::text[], false, 'Clean studio shot of whole lamp, no added text; gallery: lit view, box'),
    ('176eccdd-3e61-4465-9c2f-8377c0e61deb', '612b6dcd-a74c-48f7-b9d5-30ae088bc655.jpg', array[]::text[], false, 'Whole ear cleaner with box, cable, tips, manual on plain blue; only print on box; #0 includes a phone not in box, #2 has text'),
    ('4775c6cb-8011-4bab-bccd-e130e862b811', 'ccf513b0-be00-4db4-baf0-fc3690ad9708.jpg', array[]::text[], false, 'Clean white-background shot of touchscreen A2 Pro; others are a different non-touch model or have added text/badges/icons'),
    ('5546fea9-c082-4dc2-9c84-d75a32eece97', '5d470b79-05ba-4ca8-9550-a5c7280caa83.jpg', array['163f5416-0d6b-42b1-b003-b5def7bf7643.jpg']::text[], false, 'Whole mat, pillow, pump, hose, remote, cable on marble; no added text; #5 has sales graphics'),
    ('85b5652d-2e72-4384-bf99-3d8ee0e2fa72', '60b9fe58-0b7e-4fb4-b785-36ffcb417cfb.jpg', array['06e08918-0e44-4a67-961a-9d3ae6f789de.jpg', 'b1ffd909-22ba-4666-9e8a-66ab78f07ed7.jpg', '3e3028f7-a123-4f0c-a8bd-aee9a309b785.jpg']::text[], false, 'Whole cooler with two ice packs, no text; gallery: front, back, with box'),
    ('98373598-a009-4ffd-9418-f66694604b10', 'c74c51b8-657a-4528-80d7-5a0f88f27e5b.png', array['4b1fc5a5-6a2b-4296-b640-f069516ecd58.png']::text[], false, 'Clean shot of lamp with hook and USB cable; #1 close-up'),
    ('a99f20bd-ebae-49b0-91e7-9032c8da6836', 'c70ed859-49b7-4056-b6eb-e02e83e75aba.png', array[]::text[], false, 'Whole counter, display, brush, manual, cable; no added text; others have text/icons'),
    ('bfed1f03-7ba8-4dd0-b699-f717cabe9a8b', '7c6ee319-c21f-46fc-b017-ac0b6077c718.jpg', array['58403903-2e13-4805-b06f-8fd8f458f941.jpg']::text[], false, 'Clean speaker front; #1 speaker with cable, carabiner, manual'),
    ('d24972af-bfca-474d-826f-779d02fabe00', 'd95355a3-2c0c-47c6-b4d7-ada745811dae.webp', array['2d2e65db-4f6f-43f5-a64a-5858232d6b78.webp', 'd29a8012-ce58-4144-bca2-a15e62e200d5.webp', '07e61661-3b45-4775-b572-4b498f839d88.webp', 'fc6c7d1a-b459-4b93-ba41-201ac469c803.jpg']::text[], false, 'Whole fridge with cables and manuals on white; gallery: angle, closed, open interior, box'),
    ('e2128372-ed00-44b9-b8c3-7180c829de01', '69ae3162-553a-4351-a3c2-3cfa6b9bc23e.jpg', array['39e599b1-cb3f-4088-a03a-45b19a985842.jpg', 'db848738-32a7-4571-9084-06def3f06a62.jpg', '42e88109-0c66-4298-9709-3685fafe6cf1.jpg', '11f36df9-2f94-4b32-9d9e-a8773203beb9.jpg']::text[], false, 'Whole socket set open in case, no text; gallery: with box, box+case, extra tools outside, closed case'),
    ('017a2429-cf6a-41e9-9c58-1bb016df9d5c', 'bc774007-eb3a-40a6-9b21-0148ce0dfea9.png', array[]::text[], false, 'Lantern with USB-C cable on clean surface; all others have drawn text/icons'),
    ('1f3a283b-59ad-4726-a030-2735a60338a7', 'd1267688-b9b8-429c-a31a-3d568aebfc44.jpg', array['54cb6b4a-b045-4152-bba4-75bbfbaf8c59.jpg', '5b683e41-3b70-40e1-b2fd-6ef86e13f834.jpg']::text[], false, 'Front of regulator on plinth, whole, no overlay'),
    ('4df5710c-cdad-4eb4-9c39-016dc95ab5a5', '0c6ce4aa-1938-4181-bd32-470ebdbfc5a4.jpg', array[]::text[], false, 'Whole cooler on white; #2 has text/badge'),
    ('6aa4cc48-0eac-409d-be38-68522456b03b', 'e0aa12d4-3a9d-4ff1-b998-97bbe882e346.png', array[]::text[], false, 'Whole fur seat cover flat on plain background'),
    ('88bcf628-f33f-4c69-bcb3-21a3a56a8a82', '603e0fa0-7f7d-4c99-81e4-19d162264b13.jpg', array['31b6efba-ce01-496b-a444-1511c86b9bba.jpg', 'ad43b716-b5a2-4e52-a2a5-94d0da4a5790.jpg', 'a60bd4e6-1854-4d0e-9dca-debba9d6a5e2.jpg']::text[], false, 'Clean bottle front, plain bg'),
    ('947b9497-1b22-48c5-bb90-34d0180de4ed', 'ab64535b-dedb-49d2-b345-1010f5738b6b.jpg', array[]::text[], false, 'Holder on white, whole; others text/cut-off/ in-box'),
    ('98ad9484-6c8f-4904-8587-17cc8cfe4c82', '11d049a0-8081-453e-ab4d-68d05e01aa19.jpg', array[]::text[], false, 'Cooler with remote and 2 ice packs on white; others have text'),
    ('a36611d8-dd69-4f49-bb81-123f4729f9e3', '17b5cfab-b704-492c-8631-0e2061db084e.jpg', array[]::text[], false, 'Whole fan on tank with remote and manual; others text/diagrams'),
    ('c088af1a-9a5a-4928-a5aa-09d08a82500b', '56f8936e-aabc-45e5-b3de-4eb64546f53a.jpg', array['9694bba4-07cb-428a-8c2e-701e35cc8482.jpg', '9457616c-e752-4592-8d92-01dd9b976272.jpg', '1f495b70-3cce-4085-8f83-e402a1dd1057.jpg']::text[], false, 'Whole cooler with cord on white'),
    ('cb102e95-0b26-4e01-92f0-0ae7965b8570', 'e8e968f3-75f1-4d19-b71c-79b7067ffa5e.jpg', array['301c9fa6-7ad3-4f49-b815-09db0a67123e.jpg']::text[], false, 'Case on bathroom wall with phone in use, no overlay'),
    ('d300e0c0-5430-4cf6-836d-629bf8e8631f', '9e176f1d-c2ff-4697-b82a-ba8663163644.jpg', array[]::text[], false, 'Cushion with its box and remote on white'),
    ('d95779d5-63bd-4239-b7e2-4c269f41eb5e', 'a1e02ed1-e05f-49b3-a508-531bee693f39.jpg', array['d0c8cf8f-2db4-495a-a0a9-1ca3d80d63c1.jpg']::text[], false, 'Car vacuum with hose, nozzles and plug on white'),
    ('ed34b226-7b80-433d-b734-9e6c6aaee6e4', 'c1fe640f-c4e7-4298-a92d-80589adddbd8.png', array[]::text[], false, 'Whole pink tower fan, plain bg; others text/diagrams'),
    ('0623c53d-88fb-4994-809d-3f510d69be26', '10876dda-b824-489f-ad8d-85e3649d7869.jpg', array[]::text[], false, 'two tubes with boxes, clean'),
    ('24c793a2-d7a9-4975-a208-520d6c792c6e', '559bf5c9-ec9e-48ef-99bd-b9369c7f51f3.jpg', array['00251ca3-62ab-4662-9774-1a7952cc30ec.jpg', '1ece8a6f-7862-403d-ae2a-b779e53c7048.jpg']::text[], false, 'fridge with cable, strap, manual; clean'),
    ('62e6215e-0a50-49f4-91cc-085d046d2621', '00f91eac-1709-4cd2-80ca-3dee4de807e1.jpg', array['53e302d9-1c31-40a3-96d2-6d9b3ad9bac1.jpg']::text[], false, 'whole tool, clean'),
    ('78252356-3cb4-478d-bae6-9ac46d215908', '00bb9944-ce9a-4709-bd22-5527bdc2fad1.jpg', array['ba18431d-7b4c-4fca-b7f9-aec43133769a.jpg']::text[], false, 'inverter whole with car plug; native print only'),
    ('894c45e4-6eb1-4e3f-bdb0-e3cf2958d210', 'b88dbde2-1d53-4353-addd-6da40dd47b38.jpg', array['1b2e52c6-9c9e-4b31-abe5-f5e556f8a15d.jpg']::text[], true, 'all pieces laid out incl. pump, vacuum, accessories'),
    ('958857ef-4ba6-41eb-9ed3-57be132df13e', '4f609a26-df2b-4d2a-bd12-1b83433228c7.jpg', array['6a6d6c2b-e21a-4ee0-9454-31efde4bbb5d.jpg']::text[], false, 'three-head fan with USB, clean white bg'),
    ('a821c885-a8ca-4ab9-bc24-b9853f9e8ce8', 'cafedb62-cd1f-4d7c-8810-d89088f558fd.jpg', array[]::text[], false, 'pliers whole, clean; others have added text'),
    ('c79f1269-a42a-447a-bde2-30736597821b', '24055e6d-92f5-4c52-b688-39ad91dfa0d1.jpg', array['6464fc05-b0bb-45f5-8705-3d2c3fab60dc.jpg', '30cad969-9057-402b-90e8-8a93641744c7.jpg']::text[], false, 'pad, gloves, mounts, cable all shown, clean'),
    ('cf7599ec-fd65-4590-80bf-0e2d81b54ae3', '68253c2c-450e-46a8-bbc0-50122261c6a1.jpg', array[]::text[], false, 'kettle whole, white bg; others have text'),
    ('dbcc98dd-273c-4a4b-b234-193cd6ae1ce5', '060718ac-a554-4bb7-9712-b7d1b0cdc2bf.jpg', array['c65b3ed3-59de-46fc-b68b-f8d9e4043b34.jpg', '1a1dd866-8b9d-4f84-a1f2-6a71b36a9cd2.png']::text[], false, 'fan whole on white; scene shots as gallery'),
    ('eb24d6b1-7248-43bf-8a2b-3deb92f12d7f', '5daf0014-9ed3-4a4c-b895-44e604ef90f1.jpg', array['27632a79-e0da-4907-8b4f-cc5ae86e4c72.jpg']::text[], false, 'microscope with box, cable, manual, strap; clean'),
    ('fa6e503a-47be-4204-aa35-d392c3fdb4cf', '97910d8a-1384-4869-b1b6-cdc645396bec.jpg', array[]::text[], false, 'rack whole with cord and plug; #1 has added caption')
  ) as t(listing, lead, gallery, bundle, note) loop
    update public.brain_listings b
       set media = jsonb_build_array(coalesce((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1),
                                              jsonb_build_object('id', r.lead, 'alt', coalesce(b.page->>'title', ''))))
                   || coalesce((select jsonb_agg(coalesce((select m from jsonb_array_elements(b.media) m where m->>'id' = g.id limit 1),
                                                          jsonb_build_object('id', g.id, 'alt', coalesce(b.page->>'title', ''))) order by g.n)
                                  from unnest(r.gallery) with ordinality as g(id, n) where g.id <> r.lead), '[]'::jsonb),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead] || r.gallery), 'section_ok', b.category,
                         'main_picture_s17', jsonb_build_object('rule', 'owner 15 Dec 2026', 'note', r.note, 'was_hidden', b.paused, 'at', now()))
                    || case when r.bundle then jsonb_build_object('bundle_picture_ok', r.lead) else '{}'::jsonb end,
           paused = null, updated_at = now()
     where b.store_code = 'sa' and b.listing_id = r.listing::uuid and b.paused->>'kind' = 'main_picture';
    get diagnostics n = row_count; restored := restored + n;
  end loop;
  for r in select * from (values
    ('2c1a2b0d-bdd3-4adc-8b24-1eb652e21f74', 'Every photo has added Arabic headlines or size lines/arrows'),
    ('3179227f-e2ad-42d8-b5d0-bd4c5feff188', 'Every photo has drawn Arabic/English text, callouts or dimension lines'),
    ('67b30b32-3de2-4279-bbcd-4cc46c28a5ff', 'session look: the only clean photo shows one wrench; the title sells four'),
    ('73754697-6aca-4dba-9bec-7ced3803fcf2', 'session look: main photo shows a phone charger and cables plugged in that are not included'),
    ('8cfc31de-ebb3-4a2b-a4e6-7b4a3faafb12', 'Bundle of 2 machines: no clean photo shows both; #0 has sales graphics, #2 single with warranty badge, #1 boxed in hand and single'),
    ('a0a7ccfd-063a-46ee-a681-f5f5599722de', 'Only photo is a text-covered collage with a person using it'),
    ('b49cf79a-3980-4725-85a8-49918baeedb7', 'Only photo has sales text, icons and collage panels'),
    ('ca8d033b-11e8-423c-bf6f-c5b56e04d4bf', 'Bundle table+soundbar: no clean photo shows both; #0/#1 have text, #2/#3 table only'),
    ('d4fd5f30-4013-4cfe-83e1-cc14748c0bfc', '#0 dimension lines, #1 box only, #2 cropped handle and doubled head inset, #3/#5/#4 cropped or text'),
    ('dd3d2610-0a90-4a96-b897-a33405a677bb', 'session look: title sells two mist sets; the photo shows one kit'),
    ('ebf57742-b316-4a7a-bf62-cb738cfe24aa', 'Bundle lunch boxes+heating mat: no clean photo shows both; #0 text, #1 boxes only, #2 mat cut off'),
    ('f06e5179-229e-49ba-ad40-0c80551a4767', 'Only photo is a collage with sales text and badges'),
    ('2d5ed52d-a6d3-4cf1-8103-c21a801d4828', 'session look: title names two lamps; no clean photo shows them with the fan and panel'),
    ('36332dde-5671-4da3-b9fa-6fe701c55426', 'Bundle (slicer+robot); only photo has heavy sales text and gifts graphics'),
    ('6180c298-fc32-4896-b27a-a752ab383191', 'Bundle (robot+Denx vac); no photo shows both clean; #0 vac only, #1/#2 text'),
    ('758468e6-77dd-465e-8487-9ccc2933ebc8', 'Bundle (dryer+shoe dryer); only photo has sales text/badges'),
    ('adbc1d54-f0af-43ff-a966-38aefd5c8e01', 'session look: title names a remote; no clean photo shows the light, panel and remote together'),
    ('bb644af5-adb6-4bb0-b33b-cb068732be87', 'Only photo is a text/icon-covered ad graphic with collage panels'),
    ('e1613345-652c-4585-8368-9ee04ffec13d', 'Bundle (neck massager+pillow); only photo is a sales ad with text, badge, cut-off'),
    ('e2550afd-74e0-4b92-b7e6-8c915e2ebbae', 'Bundle of 3; no clean photo shows projector, screen and power bank together; combo photos have text'),
    ('f73af245-d4b0-4d32-a91e-8e12e17b778f', 'Bundle (washer+brush); no clean photo with both; combo shots have text'),
    ('2f07f67b-c42b-4acd-8e8c-27c99e8c4b06', 'every photo has added text/spec boxes/collage/price badge'),
    ('43f7b37d-5eae-40b8-be7c-ae54f7f76152', 'only photo has added text ''6 pieces'' and arrows'),
    ('5524e290-f139-4a23-9073-513a9b62076c', 'all photos have added Arabic text/icons'),
    ('7095f1d2-edae-467a-8447-bb2e7c9c3dde', 'only photo is a sales graphic with text and icons'),
    ('9d10b64b-a13c-4c11-82da-656b9d4b9419', 'only photo is a sales graphic with text and badges'),
    ('b2b3ceb9-78e7-4117-84af-dfc2d391289c', '#0 is a dim blurry car interior where the shade is not clearly the product; #1,#2 have added text/collage'),
    ('bf80fddf-d57d-4678-bbae-93f3212adcb4', 'session look: title names a remote control; no clean photo shows it'),
    ('d4a67452-f58e-4eb8-85f6-7da8b9bc5038', 'all photos have added text/callouts'),
    ('e1da8b4b-c47e-4d8c-8326-add58c2a5522', 'all photos have added text/icons/spec graphics'),
    ('ee232555-f5a9-4b6b-81e1-c5d7dc2cdcba', 'bundle of cooker + slicer: no clean photo shows both; #0 cooker only, #2 slicer only, #1 has text')
  ) as t(listing, note) loop
    update public.brain_listings b
       set paused = b.paused || jsonb_build_object('rejudged', 'session-17', 'reason',
             'Session 17, judged under the owner''s rule of 15 Dec 2026 with all of Taager''s photos: ' || r.note || '. Returns when Taager adds a photo that passes.'),
           updated_at = now()
     where b.store_code = 'sa' and b.listing_id = r.listing::uuid and b.paused->>'kind' = 'main_picture';
    get diagnostics n = row_count; kept := kept + n;
  end loop;
  raise notice 's17 sa pictures: % restored, % still hidden', restored, kept;
end $$;
select public.brain_daily_rerun('sa');
