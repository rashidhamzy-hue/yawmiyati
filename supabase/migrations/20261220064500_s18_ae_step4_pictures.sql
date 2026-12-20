-- Session 18 (20 Dec 2026), UAE step 4: products from the categories the owner opened on 20 Dec (fill-week rule 3), from
-- build 1c4caad0: 6403 car back-seat air mattress, 7585 car windscreen umbrella sunshade, 15981 4-in-1 car charger, 20912
-- 12 V cooling car seat cushion (section car: never on the home page or curated shelves, PR #615), 7183 foam cleaner for
-- car seats and upholstery, 7367 mirror dash camera. Each shows the photo judged at full size in session 18 first (rule 2;
-- 7367's gallery also held a photo with a charger and cables the data does not list, and one of a different mirror).
-- 23074 (scratch remover) was left out by the build as the same product as one already on the store.
-- It also withdraws the UAE set "وقت الاسترخاء": one of its two pieces (11857, two pillows) is hidden for good (its photos
-- fail the picture rule), so the set cannot be bought as shown (price proof: "set holds a piece that is not shown").
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('0b64c1a8-0047-41e9-b913-e20a23e5bd1c', 'c80330d6-5bdc-4d2e-9a60-c5e6f36e7010.jpg', 'clean'),
    ('5feaccbe-d8b7-46e8-9c36-8f789cf565da', '986a681e-e4f5-4a92-975a-729e065bcb8d.jpg', 'overlay'),
    ('a65f47e3-735e-45d2-a33c-b9c048099abf', '3bf4a067-41f5-4a7b-9d93-ef67bee02c7e.jpg', 'overlay'),
    ('2a43a36c-40b7-4944-8951-da90e74a412a', '78e49a0a-3a36-4b2d-b78f-5ecaa5342bc3.jpg', 'overlay'),
    ('575ef372-b66c-402f-87d9-31c57677c4b8', '34221b20-9dbf-45db-9caf-8b78c7870b69.jpg', 'clean'),
    ('5d5fc524-2dfd-48bf-9852-c635ad6dff79', 'a2971700-f4d1-4eb1-9189-5aab6ac5a323.jpg', 'clean')
  ) as t(listing, lead, kind) loop
    update public.brain_listings b
       set media = jsonb_build_array((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'owner fill-week rules 2 and 3, 20 Dec 2026',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'ae' and b.listing_id = r.listing::uuid
       and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead);
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 ae step 4: listing % not updated', r.listing; end if;
    done := done + n;
  end loop;
  raise notice 's18 ae step 4 pictures: % listings', done;
end $$;

update public.store_offers set status = 'rejected'
 where store_code = 'ae' and id = 'f0e12697-667b-4c78-8149-76b1a0b57113' and kind = 'bundle' and status = 'approved';

select public.brain_daily_rerun('ae');
