-- Session 18 (20 Dec 2026), Iraq step 4: products from the categories the owner opened on 20 Dec 2026 (fill-week rule 3:
-- power tools, car accessories). Build d2849039 published 11; nine lead with the Taager photo judged under fill-week
-- rule 2 and come back on sale. Held: 14011 (its only whole photo shows four retail boxes) and 22029 (no photo shows both
-- pieces of the set). Not published: 12548 and 13859 (teal-and-black tools sold as "Japanese": possible Makita
-- look-alikes), 12030 and 22758 (packs around the car vacuum Iraq already sells; «عرض» badges), 21040 and 22281 (no
-- passing photo), 9182 and 13087 (refused: data and photos disagree).
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (10311, '4a0cf9fa-8e6c-4779-b6c4-0ecdb363df60.jpg', 'clean'),
    (12588, 'b4548210-e7f2-4799-a561-f9a98e585809.jpg', 'overlay'),
    (12957, '215fb75f-9bf4-4b61-b356-c27e2769dffe.jpg', 'overlay'),
    (13340, '0e287376-4ab1-4fa7-95f3-42882c16af2d.png', 'clean'),
    (13622, 'f927297a-7bf0-4720-aa2c-208fe254b0c2.png', 'overlay'),
    (13912, '0545bc4b-3c43-4279-9c1e-d5073263a53b.jpg', 'overlay'),
    (15204, 'a47fe92e-d55e-4783-8a44-9b5453934c0f.png', 'clean'),
    (15574, 'e7cba7df-d71f-4d88-8d73-f984be75eef0.jpg', 'clean'),
    (20860, 'cfb6894f-2f95-4ced-8e39-72706466abd4.png', 'overlay')
  ) as t(pid, lead, kind) loop
    update public.brain_listings b
       set media = jsonb_build_array((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'owner fill-week rule 2, 20 Dec 2026',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'iq'
       and b.sku = (select t.sku from public.taager_catalog t where t.market = 'iq' and t.product_id = r.pid limit 1)
       and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead);
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 iq step 4: product % not updated', r.pid; end if;
    done := done + n;
  end loop;
  raise notice 's18 iq step 4: % listings', done;
end $$;

select public.brain_daily_rerun('iq');
