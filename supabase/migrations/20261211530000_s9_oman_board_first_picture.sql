-- Session 9 (7 Dec 2026): after 20261211520000 the Oman workout board (OM050201PALIS99) led with a second advert
-- (headline and an "order now" badge). Its lead is now the picture of the board itself with its bands
-- (56fd0020…); the advert is dropped. Touched only while that advert is still first. The order stays pinned.
update public.brain_listings b
   set media = (select jsonb_agg(m order by (m->>'id' = '56fd0020-f246-4f52-bc2e-6c8f38d34c3e.jpg') desc, ord)
                  from jsonb_array_elements(b.media) with ordinality as t(m, ord)
                 where m->>'id' <> '5ce3dcc5-4565-45fb-ad5e-4757becb5ec1.png'),
       extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('pictures_pinned', true),
       updated_at = now()
 where b.store_code = 'om' and b.sku = 'OM050201PALIS99'
   and b.media->0->>'id' = '5ce3dcc5-4565-45fb-ad5e-4757becb5ec1.png'
   and b.media @> '[{"id":"56fd0020-f246-4f52-bc2e-6c8f38d34c3e.jpg"}]'::jsonb;
