-- Session 9 (7 Dec 2026), pictures review of the four newer stores (every product page looked at, 390 px): four
-- products led with advertising artwork instead of the product. The owner's rule (5 Dec): the first picture shows the
-- product itself. Three lead pictures are supplier adverts (headline text, an "order now" badge): dropped, as promo
-- artwork is at publish. One is a "product usage" collage: kept, moved to the end. The new order is pinned
-- (extras.pictures_pinned), so the picture check never re-sorts it. Each row is touched only while its first picture
-- is still the one that was looked at.
do $$
declare r record; n integer;
begin
  for r in select * from (values
      ('eg', 'EG050901FFDD99',  'd07d5ca3-9cb5-489b-bac1-af5692b3f31c.png', 'drop'),   -- fireplace diffuser
      ('eg', 'EG050301WAGN99',  'af0d43c6-3726-4b7f-b66d-4d89e82604db.png', 'drop'),   -- electric water gun
      ('iq', 'IQ040108OOII99',  'a253d08d-3348-49ec-8e9e-6677b888810e.jpg', 'drop'),   -- hand-shaped neck massager
      ('om', 'OM050201PALIS99', '71f5bc7e-d631-4e6f-b616-8a279f4b6c0f.png', 'last')    -- workout board
    ) as t(store, sku, first_id, what)
  loop
    update public.brain_listings b
       set media = case when r.what = 'drop' then b.media - 0 else (b.media - 0) || jsonb_build_array(b.media->0) end,
           extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('pictures_pinned', true),
           updated_at = now()
     where b.store_code = r.store and b.sku = r.sku and b.media->0->>'id' = r.first_id and jsonb_array_length(b.media) >= 3;
    get diagnostics n = row_count;
    raise notice 's9_first_pictures % %: % row(s)', r.store, r.sku, n;
  end loop;
end $$;
