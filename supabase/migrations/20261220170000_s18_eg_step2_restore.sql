-- Session 18 (20 Dec 2026), Egypt step 2: products hidden for their picture, judged again at full size under the
-- owner's fill-week rule 2 of 20 Dec 2026 (Taager's own photo with sales text, badges or a collage may lead when it shows
-- the product received and makes no medical claim, says no "original", shows no other brand's logo and no price).
-- Eight come back with that photo first. Still hidden: 13497 (brush cut by the frame), 18838 (close crops only),
-- 18219 (bags, hats and umbrellas hung on it), 19278 (a bottle not included), 21374 (toys in the tray), 22273 (no
-- photo shows both pieces of the set), 16302 and 19920 (water guns: no-weapons rule). The thirteen pages published
-- today with their main picture get their looked-at records. Then Egypt is rerun.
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
    (22181, '5b0088ab-da76-427e-b885-83a1fa832cd4.png', 'overlay'),
    -- Pages published today with their main picture (builds 7a95ca3a and 5685d643): main picture, gallery and section
    -- looked at full size and recorded (the two sets, 18629 and 18649, show every piece).
    (9742,  '38a93f5f-715f-4621-a4e0-d9764e1a8524.jpg', 'clean'),
    (10532, '6da47d8a-54ca-4416-9413-d72bac313dd2.jpg', 'clean'),
    (12461, '297feefe-eed1-4630-a576-ebed08ea6dc1.jpg', 'clean'),
    (12866, '2a9a6922-af45-4ce1-8ed3-d5a843e33e9e.jpg', 'clean'),
    (13672, 'b7d6fc6d-7d27-4f8c-8bf9-2e32adf6172c.jpg', 'clean'),
    (15643, 'bcc622ea-8a64-470e-a81e-095122a711eb.jpeg', 'clean'),
    (16056, '36b9fdec-1622-48a0-8867-e8525715018b.jpg', 'clean'),
    (17214, '0abe8b13-492e-45f1-a899-7ff2d9441d59.jpg', 'clean'),
    (18629, 'f2c2a553-ea6b-49ce-a726-f09aba517d48.png', 'clean'),
    (18649, 'f06806ca-1839-486d-a66a-ca57a5cb6c9d.jpg', 'clean'),
    (19788, '3a1ee7f5-7b8c-4436-9b28-8e3af3e66a24.jpg', 'clean'),
    (20714, '9120e849-2481-4f9c-b66a-7f0604388cea.png', 'clean'),
    (21747, '77b9ef56-71c9-406c-a4c2-adb03047ad74.png', 'clean')
  ) as t(pid, lead, kind) loop
    update public.brain_listings b
       set media = jsonb_build_array((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'owner fill-week rule 2, 20 Dec 2026',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when jsonb_typeof(b.extras->'bundle') = 'array' and jsonb_array_length(b.extras->'bundle') > 0
                            then jsonb_build_object('bundle_picture_ok', r.lead) else '{}'::jsonb end,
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
