-- Session 17, step 2a: Saudi products hidden for pictures that hold a market verdict from the 14 Dec Duet audits, re-judged under the owner's picture rule of 15 Dec 2026 (6 restored, 2 kept hidden)
do $$
declare r record; n integer; restored integer := 0; kept integer := 0;
begin
  for r in select * from (values
    ('e3bdac0f-c735-40cd-a31b-9b7191e5b747', '07022ecf-429d-4263-ab33-e8357735b8b5.png', array[]::text[], false, 'Fan with box, manual and fittings on a plain floor, no added text'),
    ('e0e8a3a5-a89e-4afe-bfe6-ff51739e9537', '4ff19f90-1a50-4c91-881b-ee7ce52a0d1d.png', array[]::text[], false, 'Seat with manual on marble, whole product, no added text'),
    ('2dcef444-453d-41b1-b6b2-8341bbe87667', '51802026-c670-4a77-a8f4-bd8da66937fa.jpg', array['7223ca72-d17a-4b25-83fa-57de917100a7.jpg', '4de200d5-689c-4cbf-bb3d-b3f2ed9f39a2.jpg', '4be1acf1-a00c-4ea1-811d-ed4d852a5e00.jpg']::text[], true, 'Brush with its 4 attachments on white; gallery: hand use, plain views'),
    ('14da5154-6ba4-4293-b45e-1cb9a49ff4b0', '827ee0cf-fdad-40ff-aafc-a0768f80631d.png', array[]::text[], false, 'The 24-sponge pack, whole, no added text'),
    ('0e8c924b-a4bb-40ea-88aa-d96cd78dd911', 'a7eaba39-a515-4c3f-b585-1f2831b4988e.png', array[]::text[], false, 'Brush, holder and box on white, no added text'),
    ('9b5ddf00-ab9f-44a5-aee6-4d80236d2062', '781e04a1-d62f-4872-bc4f-c28138ca2a27.jpg', array['542c9bb1-9b86-4985-bfa0-e907321d22d8.jpeg', '4dab06d4-37c3-45b3-9ad3-8cca641bcb90.jpeg']::text[], false, 'Whole set: box, blades, peeler on white; gallery: unboxed parts, assembled')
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
    ('9ecb37f3-6592-4061-9075-a9289cc32d57', 'Session 17, judged under the owner''s rule of 15 Dec 2026: every Taager photo adds graphics (ghosted parts, arcs, a second inset view) or text; no passing photo'),
    ('83854591-67ff-4937-9c02-c23d78942aeb', 'Session 17, judged under the owner''s rule of 15 Dec 2026: every photo shows a shirt or thobe that is not included, or added text and measurements; no passing Taager photo')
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
