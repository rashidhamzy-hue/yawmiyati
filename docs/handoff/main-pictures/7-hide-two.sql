-- The owner's decision of 27 Dec 2026 (docs/handoff/MAIN-PICTURES-2026-12-27.md): hide two Saudi products whose only photo breaks the text rule, until Taager adds a
-- clean photo. NOT a migration yet: on 29 December, after 6-sa-3.sql, copy it into supabase/migrations/ with a new timestamp, merge, apply with Staging SQL.
-- A stock hide is replaced too, so a product that is sold out today does not come back by itself. A product off sale, or whose main picture changed, is left alone.
-- Running it twice changes nothing.
do $$
declare n integer;
begin
  update public.brain_listings b
     set paused = jsonb_build_object('by', 'claude', 'kind', 'main_picture', 'at', now(), 'reason', t.reason,
           'seen', coalesce((select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m), '[]'::jsonb)),
         extras = coalesce(b.extras, '{}'::jsonb) - 'main_picture_ok' - 'bundle_picture_ok', updated_at = now()
    from (values
      ('a1363b1f-dda2-4315-bbd8-d16d2f17df16'::uuid, 14562, 'd85afc5f-80be-4a63-b723-0429be1d33fb.png', 'Owner, 27 Dec 2026: red arrows and the word Chirp over the only photo; hidden until Taager has a clean photo.'),
      ('4b7043ab-32d2-473c-928f-1c76d3f67782'::uuid, 21508, '9afcc761-45be-4e40-a91c-6dda93be5c30.jpg', 'Owner, 27 Dec 2026: the only photo is a poster with icons over both cups; hidden until Taager has a clean photo.')
    ) as t(listing, product, main, reason)
   where b.store_code = 'sa' and b.listing_id = t.listing and b.taager_product_id = t.product and b.media->0->>'id' = t.main
     and coalesce(b.paused->>'kind', '') not in ('retired', 'main_picture');
  get diagnostics n = row_count;
  raise notice 'hidden for their main picture: % of 2', n;
end $$;
