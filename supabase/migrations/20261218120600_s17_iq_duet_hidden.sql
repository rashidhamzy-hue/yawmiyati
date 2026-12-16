-- Session 17: Iraq hidden queue (Duet verdicts of 16 Dec in market-check-verdicts-iq-2026-12-16-hidden.md). 3 products that pass picture and market shown again after a full-size look; 10497 stays hidden (its photo does not show the bubble liquid in the title); 2 market fails retired; 10708 (car strobe lights, vehicle part) and 13696 (breo-branded scalp brush, a brand look-alike: Taager describes a generic Chinese brush) retired (owner, 16 Dec).
do $$
declare r record; n integer; restored integer := 0; kept integer := 0;
begin
  for r in select * from (values
    ('b88add59-b8df-47c2-b7f4-ebbea87c9c98', '27892803-b1e2-4e8e-834e-035db858e1e3.jpg', 'Bucket, flat mop and 2 spare pads on white, no added text'),
    ('db000142-0ccd-4610-8a51-439218dd4119', '38b88860-da81-4a25-ba9c-dea2c1dce776.jpeg', 'Robot with brushes, cable, cleaning brush and mop pad on white, no added text'),
    ('886d9bc0-11f2-46b4-9e5d-8774909f1914', 'bb6c7018-257f-4efc-bd63-ac8bdea85b4b.jpg', 'Whole trampoline with handle, child jumping in a living room, no added text')
  ) as t(listing, lead, note) loop
    update public.brain_listings b
       set media = jsonb_build_array(coalesce((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1),
                                              jsonb_build_object('id', r.lead, 'alt', coalesce(b.page->>'title', '')))),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s17', jsonb_build_object('rule', 'owner 15 Dec 2026', 'note', r.note, 'was_hidden', b.paused, 'at', now())),
           paused = null, updated_at = now()
     where b.store_code = 'iq' and b.listing_id = r.listing::uuid and b.paused->>'kind' = 'main_picture';
    get diagnostics n = row_count; restored := restored + n;
  end loop;
  update public.brain_listings b
     set paused = b.paused || jsonb_build_object('rejudged', 'session-17', 'reason',
           'Session 17, judged under the owner''s rule of 15 Dec 2026 with all of Taager''s photos: market pass (Duet, 16 Dec) but the only clean photo shows the gun without the bubble liquid the title includes. Returns when Taager adds a photo that passes.'),
         updated_at = now()
   where b.store_code = 'iq' and b.listing_id = 'f6aff998-43be-4310-b181-b7e54f913800'::uuid and b.paused->>'kind' = 'main_picture';
  get diagnostics n = row_count; kept := kept + n;
  raise notice 's17 iq hidden queue: % restored, % still hidden', restored, kept;
end $$;

select public.brain_retire_listing('iq', array['6406aa68-9b30-4dbe-b7ca-3517d8cafa98'::uuid], 'dearer than market: Miswag IQD 20,500 for the same item; our lowest allowed door total is more than 15% above it plus IQD 7,000 delivery (Duet, 16 Dec 2026). https://miswag.com/products/1756591350');
select public.brain_retire_listing('iq', array['be55daf2-fb8e-4621-8662-b241ba2454bf'::uuid], 'dearer than market: Miswag IQD 16,000 for the same item; our lowest allowed door total is more than 15% above it plus IQD 7,000 delivery (Duet, 16 Dec 2026). https://miswag.com/products/1756610151');
select public.brain_retire_listing('iq', array['65c641ac-d7f8-489d-90e0-dcb5c294263c'::uuid], 'never sold: vehicle part (car strobe lights) (owner, 16 Dec 2026)');
select public.brain_retire_listing('iq', array['2613da57-4c9d-46b6-a93b-048d29552f78'::uuid], 'never sold: brand look-alike (every photo carries the breo brand; Taager describes a generic Chinese scalp brush) (owner, 16 Dec 2026)');
select public.brain_daily_rerun('iq');
