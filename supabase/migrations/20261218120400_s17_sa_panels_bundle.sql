-- Session 17: the marble wall panels (10 packs, 20 panels) came back in 20261218120300; its main photo shows the whole
-- stack of packs, so the bundle picture is approved (store_picture_check counted it as an unapproved bundle).
update public.brain_listings b
   set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('bundle_picture_ok', b.media->0->>'id'), updated_at = now()
 where b.store_code = 'sa' and b.listing_id = 'ebdba075-57e3-4cd5-a517-109be8b68a98' and b.paused is null;
