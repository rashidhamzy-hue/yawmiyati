-- Session 16 (15 Dec 2026): the 3-pack of cordless steam hair brushes (SA04030800HST003) came back with the 177 products
-- of the broken Taager read (20261218108000) and no session had looked at its pictures. Both of Taager's photos show ONE
-- brush (and the second lies on a wooden table): a pack of 3 needs a main picture showing all three (bundle picture rule,
-- 13 Dec). Hidden for its main picture until Taager adds one.
update public.brain_listings
   set paused = jsonb_build_object('by', 'claude', 'kind', 'main_picture', 'at', now(),
         'reason', 'Session 16, looked at full size: a pack of 3 brushes whose photos show one brush (the second on a wooden table); returns when Taager adds a photo of all three.'),
       updated_at = now()
 where store_code = 'sa' and listing_id = '80898d21-2335-46e7-8974-ec913633ef5c' and paused is null;
