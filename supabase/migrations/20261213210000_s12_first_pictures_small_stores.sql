-- Session 12, part 3 (11 Dec 2026): main pictures that carry text, four smaller stores. All 21 products whose first
-- picture is a "text" picture were listed; the 7 that also hold a clean photograph were looked at picture by picture.
-- Two have a clean photograph that shows the whole product, and it now leads; the old first picture stays in the
-- gallery. The other five keep their order (the clean photographs are close-ups or show the product small).
-- The order is pinned (extras.pictures_pinned) so the picture check never re-sorts it. A row is touched only while
-- its first picture is still the one that was looked at.
do $$
declare r record; n integer;
begin
  for r in select * from (values
      ('eg', 'EG030402SASA99', '27a4188e-081f-4f0d-b322-0cdd3cbbb1d5.jpg', '85b81663-3f64-4cc6-b283-2d2da8b732e6.jpg'),  -- 5-in-1 kitchen tool: poster with a headline -> the tool with all its heads on white
      ('om', 'OM030401AE0099', '202c6462-f04d-41ab-af73-c20cf4e8c70c.jpg', 'd795f962-9763-4330-8822-0e4a62c52799.jpg')   -- luqaimat maker: size drawing -> the maker beside a plate of luqaimat
    ) as t(store, sku, first_id, lead_id)
  loop
    update public.brain_listings b
       set media = (select jsonb_agg(m order by (m->>'id' = r.lead_id) desc, ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord)),
           extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('pictures_pinned', true),
           updated_at = now()
     where b.store_code = r.store and b.sku = r.sku and b.media->0->>'id' = r.first_id
       and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead_id);
    get diagnostics n = row_count;
    raise notice 's12_first_pictures % %: % row(s)', r.store, r.sku, n;
  end loop;
end $$;
