-- Session 18 (20 Dec 2026), UAE step 3. 14732 (28 L desert cooler) was held as a possible duplicate of 14974 (20 L);
-- side by side on Taager's photos they are different models (beige louvred body vs white with a black grille), so it
-- was published with "not_duplicates". This shows it with the photo judged under the owner's fill-week rule 2 (overlay
-- photo, the only one Taager has). It also records the store's one twin candidate as different: a foldable clothes
-- dryer (15140) and a foldable washing machine (6257), both shown again in this session.
update public.brain_listings b
   set extras = coalesce(b.extras, '{}'::jsonb)
                || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', 'dcf68b1e-179c-4e6d-9045-c476403b498a.jpeg',
                     'gallery_ok', to_jsonb(array['dcf68b1e-179c-4e6d-9045-c476403b498a.jpeg']), 'section_ok', b.category,
                     'main_picture_s18', jsonb_build_object('rule', 'owner fill-week rule 2, 20 Dec 2026', 'kind', 'overlay',
                       'was_hidden', b.paused, 'at', now())),
       media = jsonb_build_array((select m from jsonb_array_elements(b.media) m where m->>'id' = 'dcf68b1e-179c-4e6d-9045-c476403b498a.jpeg' limit 1)),
       paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
 where b.store_code = 'ae' and b.listing_id = '6667a12c-48ac-401a-bb93-978129d3a3b4'
   and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = 'dcf68b1e-179c-4e6d-9045-c476403b498a.jpeg');

insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'ae', '249df240-941d-48fe-bfd8-b4f8e23ebfab', '938a08e5-d2ae-40dc-a68a-8b2df9b082de', 'different',
       'session 18: a foldable electric clothes dryer with a hanging bag vs a foldable mini washing machine, compared on Taager photos', now()
 where exists (select 1 from public.brain_listings where listing_id = '249df240-941d-48fe-bfd8-b4f8e23ebfab')
on conflict do nothing;

select public.brain_daily_rerun('ae');
