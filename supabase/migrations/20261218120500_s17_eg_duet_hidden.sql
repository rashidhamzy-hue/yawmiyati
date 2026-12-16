-- Session 17: Egypt hidden queue (Duet verdicts of 16 Dec in market-check-verdicts-eg-2026-12-16-hidden.md). 4 products that pass picture and market shown again after a full-size look; 5 market fails retired as dearer than market. The 16 with no picture stay hidden.
do $$
declare r record; n integer; restored integer := 0; kept integer := 0;
begin
  for r in select * from (values
    ('0ca8ecd2-9c6b-4ce4-b9d7-18aa76426106', 'ee833a0c-30eb-4ff6-b671-c97f223f8e09.jpg', 'Throw draped over a sofa in a room, whole product, no added text'),
    ('f9be4097-5d28-4ab9-82c5-abf76df1e959', 'a08fb9a3-2e24-45c5-9210-b7385e3da4a6.jpg', 'Crystal diffuser misting on a side table, no added text'),
    ('2a8b88a3-0443-45ff-a6cc-5ea8a7cfc58d', 'dc669516-8b73-47bd-a916-70254845b979.jpg', 'Whole racing toy on a table, child playing, no added text'),
    ('1b051acb-2ae7-4b7f-b2d4-a0dacc5a1c61', 'e539fb01-4e7e-4c63-8baf-96bf41dba770.png', 'Flat lay of every piece of the cutter set, no added text')
  ) as t(listing, lead, note) loop
    update public.brain_listings b
       set media = jsonb_build_array(coalesce((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1),
                                              jsonb_build_object('id', r.lead, 'alt', coalesce(b.page->>'title', '')))),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s17', jsonb_build_object('rule', 'owner 15 Dec 2026', 'note', r.note, 'was_hidden', b.paused, 'at', now())),
           paused = null, updated_at = now()
     where b.store_code = 'eg' and b.listing_id = r.listing::uuid and b.paused->>'kind' = 'main_picture';
    get diagnostics n = row_count; restored := restored + n;
  end loop;
  raise notice 's17 eg hidden queue: % restored, % still hidden', restored, kept;
end $$;

select public.brain_retire_listing('eg', array['4bcf1160-b4b8-4f2b-bae4-863676b3c235'::uuid], 'dearer than market: Noon Egypt EGP 74.99 for the same item; our lowest allowed door total is more than 15% above it plus delivery (Duet, 16 Dec 2026). https://www.noon.com/egypt-en/a-c-air-conditioner-deflector-wall-air-conditioner-diffuser-for-home-windscreen-deflector-retractable-wind-guide-deflector-anti-blowing-picture-may-vary/Z2EDC9804FE561301067FZ/p/?o=z2edc9804fe561301067fz-1');
select public.brain_retire_listing('eg', array['9e012f76-08b7-40cc-be1a-9117546ab21b'::uuid], 'dearer than market: Jumia EGP 195 for the same item; our lowest allowed door total is more than 15% above it plus delivery (Duet, 16 Dec 2026). https://www.jumia.com.eg/ar/generic-this-set-of-magnetic-sticks-balls-and-rods-is-an-ideal-educational-tool-to-foster-creativity-and-imagination-in-children.-the-set-includes-25-colorful-pieces.-135502138.html');
select public.brain_retire_listing('eg', array['a46d5043-2dc1-4ee7-9ad2-0c5ad81567cc'::uuid], 'dearer than market: Noon Egypt EGP 250 for the same item; our lowest allowed door total is more than 15% above it plus delivery (Duet, 16 Dec 2026). https://www.noon.com/egypt-en/hi-reeke-toddler-musical-talking-toy-parrot-repeating-what-you-say-interactive-bird-kid-gift-electronic-kids-watch-for-2-year-old-boy-girl-green/ZC58A026D99836DF23A93Z/p/?o=zc58a026d99836df23a93z-1');
select public.brain_retire_listing('eg', array['865efee7-0f1f-4b96-bc58-cb707442fb1a'::uuid], 'dearer than market: Jumia EGP 440 for the same item; our lowest allowed door total is more than 15% above it plus delivery (Duet, 16 Dec 2026). https://www.jumia.com.eg/ar/generic-space-ship-arcade-game-kids-arcade-game-arcade-game-for-kids-135329934.html');
select public.brain_retire_listing('eg', array['35b68d10-6bab-4830-af71-d4e49bc55ada'::uuid], 'dearer than market: Jumia EGP 230 for the same item; our lowest allowed door total is more than 15% above it plus delivery (Duet, 16 Dec 2026). https://www.jumia.com.eg/ar/generic-resistance-bands-set-for-home-and-gym-11-pieces-129972291.html');
select public.brain_daily_rerun('eg');
