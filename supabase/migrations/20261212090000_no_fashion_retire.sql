-- 10 Dec 2026, owner decision: NO FASHION in any store ("fashion returns (wrong size, wrong colour) are too high").
-- Everything worn or carried as fashion, and anything sold by clothing, shoe or ring size, is retired for good with
-- brain_retire_listing (its deals and the sets it is in go with it). Products that only sat in the fashion section
-- but are not fashion move to the section they belong to (in the published row and in the page they were published
-- from, so a republish keeps the section). After this migration no live or hidden product is in "fashion"; the
-- section itself is removed from the code and the database in the next migration (20261212100000).
do $$
declare
  moves text[][] := array[
    ['ae', 'c21c4ec5-276a-4c8e-b955-e9e72b0e9d52', 'wellness'],  -- smart watch with earphones (a device, no size)
    ['eg', 'cecf4dde-8c6f-4ab8-bfe2-22a29aa34e9f', 'home'],      -- electronic tasbih counter (one size)
    ['eg', 'f69fbdee-1eb9-4579-a545-f1ec6bd0beea', 'home'],      -- shoe cleaning kit
    ['eg', 'ca6af29d-1871-442f-b4a0-3cd69563d204', 'home'],      -- fabric colour restorer
    ['eg', 'e495d9cc-bb45-497b-b365-64c4c2592e6f', 'wellness'],  -- magnetic gym bottle pouch
    ['sa', '2509a2a0-61aa-4a1a-8489-a2b24695718e', 'home'],      -- folding umbrella
    ['sa', '427809a8-be17-44e7-bf52-7ef9c356cdeb', 'wellness'],  -- magnetic gym pouch with steel bottle
    ['sa', '41d10ec3-83e6-429f-8f3e-5e9dce236133', 'home']       -- 4-piece luggage set
  ];
  -- Fashion that sits in another section.
  also text[][] := array[
    ['sa', 'a0aaed8e-dd98-4396-b5ab-2fc8738999a9', 'No fashion (owner, 10 Dec 2026): a smart ring sold in several ring sizes.']
  ];
  r record; i int; n int := 0;
begin
  for i in 1 .. array_length(moves, 1) loop
    update public.brain_listings b set category = moves[i][3], updated_at = now()
     where b.store_code = moves[i][1] and b.listing_id = moves[i][2]::uuid and b.category = 'fashion'
    returning b.run_id, b.taager_product_id, b.taager_variant_id into r;
    if found then
      update public.brain_product_analysis a
         set category = moves[i][3],
             content = case when jsonb_typeof(a.content) = 'object' then jsonb_set(a.content, '{category}', to_jsonb(moves[i][3])) else a.content end
       where a.run_id = r.run_id and a.product_id = r.taager_product_id and a.variation_id = r.taager_variant_id;
      raise notice 'moved % % to %', moves[i][1], moves[i][2], moves[i][3];
    end if;
  end loop;
  for i in 1 .. array_length(also, 1) loop
    if exists (select 1 from public.brain_listings where store_code = also[i][1] and listing_id = also[i][2]::uuid and coalesce(paused->>'kind', '') <> 'retired') then
      perform public.brain_retire_listing(also[i][1], array[also[i][2]::uuid], also[i][3]);
      n := n + 1;
    end if;
  end loop;
  -- Everything still in the fashion section, in every store: clothing, abayas, hijabs, gloves, shoes and shoe covers,
  -- handbags, jewellery, sunglasses, shapewear, sized rings.
  for r in select store_code, listing_id, sku from public.brain_listings
            where category = 'fashion' and coalesce(paused->>'kind', '') <> 'retired' order by store_code, sku loop
    perform public.brain_retire_listing(r.store_code, array[r.listing_id], 'No fashion (owner, 10 Dec 2026): fashion returns (wrong size, wrong colour) are too high. Never sold again.');
    n := n + 1;
    raise notice 'retired % %', r.store_code, r.sku;
  end loop;
  -- Pages written but never published keep no claim on the section either.
  update public.brain_product_analysis a
     set category = null,
         content = case when jsonb_typeof(a.content) = 'object' then a.content - 'category' else a.content end
   where a.category = 'fashion' or a.content->>'category' = 'fashion';
  -- Rows retired earlier keep their history but leave the section (the section's check constraint goes next).
  update public.brain_listings set category = null where category = 'fashion';
  raise notice 'no fashion: % retired', n;
end $$;
