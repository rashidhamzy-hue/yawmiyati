-- Session 21 (24 Dec 2026): the new Iraq flashlight's photos, looked at one by one, and the Egypt set of two vine-leaf
-- rollers (5028), whose "photo shows every piece" mark was lost when it was published again (same photo as before).
do $$
declare n integer;
begin
  update public.brain_listings b
     set media = p.pics,
         extras = coalesce(b.extras, '{}'::jsonb)
                  || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', p.pics->0->>'id',
                       'gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(p.pics) m), 'section_ok', b.category,
                       'main_picture_s21', jsonb_build_object('kind', 'clean', 'was_hidden', b.paused, 'at', now())),
         paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
    from (select '[{"id": "b33c0fcd-d347-448c-bd08-cf3fd350f1b4.png", "alt": "كشاف أسود بشاشة رقمية وخطوط ملونة على خلفية بيضاء"}, {"id": "7e045efd-4e21-4188-ab12-ae18efcfe303.jpg", "alt": "ثلاث جهات لكشاف أسود بخطوط ملونة"}]'::jsonb as pics) p
   where b.store_code = 'iq' and b.taager_product_id = 14979;
  get diagnostics n = row_count;
  raise notice 's21 flashlight: % listing', n;

  update public.brain_listings
     set extras = extras || jsonb_build_object('bundle_picture_ok', extras->>'main_picture_ok'), updated_at = now()
   where store_code = 'eg' and taager_product_id = 5028
     and extras->>'main_picture_ok' = '18af89e6-7782-433d-a45e-a72b95c1fac0.png' and extras->>'bundle_picture_ok' is null;
  get diagnostics n = row_count;
  raise notice 's21 rollers: % listing', n;
end $$;
