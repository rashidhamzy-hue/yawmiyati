-- Session 18 (20 Dec 2026), Egypt step 2: products hidden for their picture, judged again at full size under the
-- owner's fill-week rule 2 of 20 Dec 2026 (Taager's own photo with sales text, badges or a collage may lead when it shows
-- the product received and makes no medical claim, says no "original", shows no other brand's logo and no price).
-- Eight come back with that photo first. Still hidden: 13497 (brush cut by the frame), 18838 (close crops only),
-- 18219 (bags, hats and umbrellas hung on it), 19278 (a bottle not included), 21374 (toys in the tray), 22273 (no
-- photo shows both pieces of the set), 16302 and 19920 (water guns: no-weapons rule). Then Egypt is rerun.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (515,   'c8ebb906-ff55-41f9-b102-76b0e487dfaf.jpg', 'overlay'),
    (1158,  '74c4ac9b-add1-461b-83c5-72d3ffe8cc7d.jpg', 'overlay'),
    (6479,  '299e3217-214a-49e6-9789-79dbcb747334.png', 'overlay'),
    (8050,  '26652daa-4364-4017-be05-0e2e79d65ed2.png', 'overlay'),
    (10875, 'ed74f35a-bec9-4c96-bab9-31494cfa3c1a.jpg', 'overlay'),
    (11179, '8da1396b-2124-44dc-85f7-8aa764b267a1.png', 'overlay'),
    (15283, '6a53f18c-d202-42d8-aa1a-f7b7a4b3cf10.jpg', 'overlay'),
    (22181, '5b0088ab-da76-427e-b885-83a1fa832cd4.png', 'overlay')
  ) as t(pid, lead, kind) loop
    update public.brain_listings b
       set media = jsonb_build_array((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'owner fill-week rule 2, 20 Dec 2026',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'eg'
       and b.sku = (select t.sku from public.taager_catalog t where t.market = 'eg' and t.product_id = r.pid limit 1)
       and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead);
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 eg step 2: product % not updated', r.pid; end if;
    done := done + n;
  end loop;
  raise notice 's18 eg step 2: % listings', done;
end $$;

select public.brain_daily_rerun('eg');
