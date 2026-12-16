-- Session 17: Saudi checks after the picture restores.
-- Three look-alike pairs are different products (compared on Taager's photos); the eye cream 2-pack's main picture shows
-- both tubes (bundle picture approved); the gym package is hidden for its picture.

insert into public.store_duplicate_reviews(store_code, listing_a, listing_b, verdict, reason) values
  ('sa', '85b5652d-2e72-4384-bf99-3d8ee0e2fa72', 'c088af1a-9a5a-4928-a5aa-09d08a82500b', 'different',
   'session 17: different desert coolers (30 L without wheels vs 20 L on wheels with an ice lid), compared on Taager photos'),
  ('sa', '8739ce93-a3d6-4f3f-837d-5731492e6398', 'e4f0cf2a-a3b3-4370-a4e0-b09af97fedbb', 'different',
   'session 17: different automatic curlers (DLC cordless with a display vs a corded four-temperature model of another brand), compared on Taager photos'),
  ('sa', '23c73f10-692d-462c-92bf-ece621e77f91', 'e96538b7-5fad-4ca9-8136-692a73da0888', 'different',
   'session 17: different straightening brushes (red full-size 2-pack vs one small black travel brush), compared on Taager photos')
on conflict do nothing;

update public.brain_listings b
   set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('bundle_picture_ok', b.media->0->>'id'), updated_at = now()
 where b.store_code = 'sa' and b.listing_id = '0623c53d-88fb-4994-809d-3f510d69be26'
   and b.media->0->>'id' = '10876dda-b824-489f-ad8d-85e3649d7869.jpg';

update public.brain_listings b
   set paused = jsonb_build_object('by', 'brain', 'kind', 'main_picture', 'at', now(), 'rejudged', 'session-17',
         'reason', 'Session 17, judged under the owner''s rule of 15 Dec 2026: the main photo shows three bottles and two phones (one bottle and no phone are sold); the other photos miss pieces or carry added text. Returns when Taager adds a photo of the whole package that passes.',
         'seen', coalesce((select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m), '[]'::jsonb)),
       extras = coalesce(b.extras, '{}'::jsonb) - 'main_picture_ok' - 'bundle_picture_ok',
       updated_at = now()
 where b.store_code = 'sa' and b.listing_id = '9cf847e5-1d96-4886-950f-827780c70b31' and b.paused is null;
