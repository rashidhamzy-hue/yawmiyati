-- Session 20 (22 Dec 2026), Iraq: the last two pictures.
-- 9177 furniture mover set: Taager's photo with its own title is the only one that shows the whole set (fill-week rule 2 lets it
-- lead: no price, discount, brand, warranty or medical claim). The photo filter had already dropped it, so it is put back.
-- 11958 multi-tool pen (build 4ec1d025): two clean photos looked at.
update public.brain_listings b
   set media = jsonb_build_array(jsonb_build_object('id', '03ea597a-c52e-4a22-9e27-390f1980f526.jpg',
                 'alt', 'أربع قواعد حمراء بعجلات مع ذراع رفع لتحريك الأثاث')),
       extras = coalesce(b.extras, '{}'::jsonb)
                || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', '03ea597a-c52e-4a22-9e27-390f1980f526.jpg',
                     'gallery_ok', jsonb_build_array('03ea597a-c52e-4a22-9e27-390f1980f526.jpg'), 'section_ok', b.category,
                     'main_picture_s20', jsonb_build_object('kind', 'overlay', 'was_hidden', b.paused, 'at', now())),
       paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
 where b.store_code = 'iq' and b.taager_product_id = 9177;

update public.brain_listings b
   set media = (select jsonb_agg(m order by m->>'id' <> 'de8bf4d1-2522-4f1d-a36a-a078eae6e1e3.jpg')
                  from jsonb_array_elements(b.media) m
                 where m->>'id' in ('de8bf4d1-2522-4f1d-a36a-a078eae6e1e3.jpg', '0bc44310-b5b7-448b-a926-4620e0d748b4.jpg')),
       extras = coalesce(b.extras, '{}'::jsonb)
                || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', 'de8bf4d1-2522-4f1d-a36a-a078eae6e1e3.jpg',
                     'gallery_ok', (select jsonb_agg(m->'id' order by m->>'id' <> 'de8bf4d1-2522-4f1d-a36a-a078eae6e1e3.jpg')
                        from jsonb_array_elements(b.media) m
                       where m->>'id' in ('de8bf4d1-2522-4f1d-a36a-a078eae6e1e3.jpg', '0bc44310-b5b7-448b-a926-4620e0d748b4.jpg')),
                     'section_ok', b.category),
       updated_at = now()
 where b.store_code = 'iq' and b.taager_product_id = 11958
   and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = 'de8bf4d1-2522-4f1d-a36a-a078eae6e1e3.jpg');

select public.brain_daily_rerun('iq');
