-- Session 19 (22 Dec 2026), Saudi step 3: the 61 products still hidden for their picture, judged again under
-- fill-week rule 2 (owner, 20 Dec 2026).
--   * 11 pages lead with the photo below; each lead was looked at in session 19. 15305 and 14586 take a Taager photo the
--     page did not hold yet, with an Arabic description.
--   * Stay hidden: photos that carry an unconfirmed warranty (11), 18814 (cameras stay out), 21761 (shows clips the page
--     does not list), 18186, 23082 and 22938 (the title names pieces no usable photo shows), 21488 (too dark to read),
--     and the rest, where no Taager photo passes.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (22436, 'ec260a46-264f-45cd-84ab-5220f94f970e.png', 'overlay', false, null::text),
    (17889, '3841684d-61a4-4992-8fe0-71497c52894c.jpg', 'overlay', true, null::text),
    (4988, 'c0e0fbe7-76dc-43f0-b9c7-65307d7ec11e.png', 'overlay', true, null::text),
    (13433, '78bf15f5-a8b9-4eee-a1b8-79d6d8413219.jpg', 'overlay', false, null::text),
    (15305, 'e3471ab9-615f-4624-a9da-2cf07dcc98c9.jpg', 'overlay', false, 'حوض استحمام للأطفال قابل للطي باللون الوردي مع صورة مقربة لسدادة التصريف'::text),
    (22177, '98c391cc-cde8-4e4e-a14d-b6651d848fa4.jpg', 'overlay', true, null::text),
    (22340, '1538ea0a-ee0a-4367-946c-86d1c42c8a42.png', 'overlay', false, null::text),
    (9869, '0919f933-987f-4a3d-b55c-9d427cfd3b95.jpg', 'clean', false, null::text),
    (22939, 'e240f56b-e7e5-40cf-9a69-399080facd1d.jpg', 'overlay', false, null::text),
    (16746, 'd9c04140-c06c-4d2a-8108-756c91c93013.jpg', 'overlay', false, null::text),
    (14586, '7a2e1da8-da4f-4978-9f20-5dcde054a8dc.jpg', 'overlay', false, 'ماكينة آيس كريم الفواكه مع رأس التشكيل والكتيب على طاولة'::text)
  ) as t(pid, lead, kind, bundle, alt) loop
    update public.brain_listings b
       set media = jsonb_build_array(coalesce(
                     (select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1),
                     jsonb_build_object('id', r.lead, 'alt', r.alt))),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s19', jsonb_build_object('rule', 'fill-week rule 2 (owner, 20 Dec 2026), session 19',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.bundle then jsonb_build_object('bundle_picture_ok', r.lead) else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'sa' and b.taager_product_id = r.pid and coalesce(b.paused->>'kind','') <> 'retired'
       and (r.alt is not null or exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead));
    get diagnostics n = row_count;
    if n = 0 then raise notice 's19 sa: product % not updated', r.pid; end if;
    done := done + n;
  end loop;
  raise notice 's19 sa pictures: % listings', done;
end $$;

select public.brain_daily_rerun('sa');
