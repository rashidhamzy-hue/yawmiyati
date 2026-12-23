-- Session 20 (23 Dec 2026): republishing Egypt 18401 dropped the mark that its main picture shows both pieces of the set. Looked at
-- again on 23 Dec 2026: the press and the leaf roller are both whole in it.
update public.brain_listings b set extras = b.extras || jsonb_build_object('bundle_picture_ok', b.media->0->>'id'), updated_at = now()
 where b.store_code = 'eg' and b.taager_product_id = 18401 and b.media->0->>'id' = 'cd9ca1af-ad29-4a4d-b928-38e32f453177.jpg';
