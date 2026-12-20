-- Session 18 (20 Dec 2026). 11665 (12 V car polisher, Oman) showed no main picture on the live store: its judged photo
-- is named `.PNG` and the storefront and the snapshot accept only lowercase photo names (Taager serves that file only
-- under `.PNG`). Its only lowercase Taager photo leads instead: the polisher in use on a car, with Taager's sales text
-- (no price, discount, claim, "original" or other brand), allowed by fill-week rule 2 (owner, 20 Dec 2026).
update public.brain_listings b
   set media = jsonb_build_array(jsonb_build_object('id', 'bb7ba684-b305-4db5-a3cd-5d1f7408b695.jpg',
                 'alt', 'ماكينة تلميع السيارة أثناء تلميع سطح سيارة سوداء')),
       extras = b.extras || jsonb_build_object('main_picture_ok', 'bb7ba684-b305-4db5-a3cd-5d1f7408b695.jpg',
                 'gallery_ok', to_jsonb(array['bb7ba684-b305-4db5-a3cd-5d1f7408b695.jpg']),
                 'main_picture_s18', (b.extras->'main_picture_s18') || jsonb_build_object('kind', 'overlay',
                   'note', 'the .PNG photo cannot be served (uppercase extension)', 'at', now())),
       updated_at = now()
 where b.store_code = 'om' and b.listing_id = '5dcd4f91-1418-4a6a-91d2-8100f2d9276e'::uuid;

select public.brain_daily_rerun('om');
