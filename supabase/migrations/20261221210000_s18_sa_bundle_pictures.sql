-- Session 18 (21 Dec 2026), Saudi: republishing 21508 and 21586 (page figures, 20261221190000) cleared their
-- bundle-picture approval, as a republish does. Their lead is unchanged and was looked at in step 2: 21508's shows both
-- cups, 21586's all four bottles with the towels. Record it again.
update public.brain_listings b
   set extras = b.extras || jsonb_build_object('bundle_picture_ok', b.extras->>'main_picture_ok'), updated_at = now()
 where b.store_code = 'sa' and b.taager_product_id in (21508, 21586) and b.paused is null
   and b.media->0->>'id' = b.extras->>'main_picture_ok'
   and b.extras->>'main_picture_ok' in ('9afcc761-45be-4e40-a91c-6dda93be5c30.jpg', 'efda7a3f-2b6e-42d8-b96c-e12950c28094.png');
